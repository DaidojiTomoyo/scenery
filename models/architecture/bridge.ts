import { randomSource } from "@/shared/random";
import * as THREE from "three";

import { bridgeHeight, span } from "./bridge-profile";

// Seamless granite. Each octave wraps its last lattice cell onto its first.
function granite(random: () => number) {
  const size = 256;
  const values = new Float32Array(size * size);
  for (let cells = 4; cells <= size; cells *= 2) {
    const noise = Float32Array.from({ length: cells * cells }, () => random() - 0.5);
    const sample = (i: number, j: number) => noise[(j % cells) * cells + (i % cells)];
    const weight = cells === size ? 55 : cells < 16 ? 38 : 25;
    for (let y = 0; y < size; y++) {
      const fy = (y * cells) / size;
      const j = Math.floor(fy);
      for (let x = 0; x < size; x++) {
        const fx = (x * cells) / size;
        const i = Math.floor(fx);
        const a = THREE.MathUtils.lerp(sample(i, j), sample(i + 1, j), fx - i);
        const b = THREE.MathUtils.lerp(sample(i, j + 1), sample(i + 1, j + 1), fx - i);
        values[y * size + x] += weight * THREE.MathUtils.lerp(a, b, fy - j);
      }
    }
  }
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < values.length; i++) {
    // Dark mineral inclusions and occasional quartz flecks in warm grey stone.
    const grain = random();
    const v = 218 + values[i] + (grain < 0.033 ? -75 : grain > 0.95 ? 37 : 0);
    const stain = THREE.MathUtils.smoothstep(-values[i], 23, 61);
    pixels[i * 4] = THREE.MathUtils.clamp(v - stain * 7, 0, 255);
    pixels[i * 4 + 1] = THREE.MathUtils.clamp(v, 0, 255);
    pixels[i * 4 + 2] = THREE.MathUtils.clamp(v - stain * 24, 0, 255);
    pixels[i * 4 + 3] = 255;
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.userData.bridge = true;
  map.needsUpdate = true;
  return map;
}

type Point = [number, number, number];
type Ring = [Point, Point, Point, Point];

export function createBridge() {
  const random = randomSource(209);
  const xyz: number[] = [],
    uv: number[] = [],
    rgb: number[] = [],
    joints: number[] = [],
    indices: number[] = [];
  const shade = (color: number) => new THREE.Color(color).multiplyScalar(0.84 + random() * 0.29);

  // Batch the stonework into one mesh. Project the grain at a constant world scale.
  const normal = new THREE.Vector3(),
    edge = new THREE.Vector3();
  function quad(a: Point, b: Point, c: Point, d: Point, color: THREE.Color, cut = false) {
    normal.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    edge.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    // Distances to the four edges in millimetres. Only dressed faces have joints.
    if (cut) {
      const u = Math.round(normal.length() * 1000),
        v = Math.round(edge.length() * 1000);
      joints.push(0, u, 0, v, u, 0, 0, v, u, 0, v, 0, 0, u, v, 0);
    } else {
      for (let i = 0; i < 4; i++) joints.push(255, 255, 255, 255);
    }
    normal.cross(edge);
    const top = Math.abs(normal.y) > Math.max(Math.abs(normal.x), Math.abs(normal.z));
    const side = Math.abs(normal.x) > Math.abs(normal.z);
    const n = xyz.length / 3;
    for (const [x, y, z] of [a, b, c, d]) {
      xyz.push(x, y, z);
      uv.push((!top && side ? z : x) * 0.68, (top ? z : y) * 0.68);
      const dry = THREE.MathUtils.smoothstep(y, -0.04, 0.61);
      const h = y - bridgeHeight(z);
      const occlusion =
        h < -0.27
          ? 0.56 + 0.44 * THREE.MathUtils.smoothstep(Math.abs(x), 0.6, 2.52)
          : 1 -
            THREE.MathUtils.smoothstep(Math.abs(x), 2.18, 2.6) *
              (1 - THREE.MathUtils.smoothstep(h, 0.02, 0.36)) *
              0.45;
      rgb.push(
        color.r * (0.29 + 0.71 * dry) * occlusion,
        color.g * (0.38 + 0.62 * dry) * occlusion,
        color.b * (0.27 + 0.73 * dry) * occlusion,
      );
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }

  function join(lo: Point[], hi: Point[], color: THREE.Color, soffit = false) {
    for (let i = 0; i < lo.length; i++) {
      const j = (i + 1) % lo.length;
      quad(lo[i], lo[j], hi[j], hi[i], color, soffit && i === 2);
    }
  }

  // A wedge extruded from one façade to the other. Each pair is [z, height].
  function wedge(width: number, profile: [number, number][], color: number, backing = false) {
    const section = (x: number) => profile.map(([z, y]) => [x, y, z]) as Ring;
    const lo = section(-width),
      hi = section(width),
      stone = shade(color);
    quad(lo[3], lo[2], lo[1], lo[0], stone, !backing);
    quad(...hi, stone, !backing);
    // The mortar backing is entirely enclosed by the arch, deck and visible courses.
    if (!backing) join(lo, hi, stone);
  }

  // Barrel vault and its projecting ring of radial voussoirs.
  const count = 35;
  const arch = (angle: number, depth: number): [number, number] => [
    -(5.65 + depth) * Math.cos(angle),
    (2.6 + depth) * Math.sin(angle) - 0.23,
  ];
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * i) / count,
      b = (Math.PI * (i + 1)) / count;
    const key = i === (count - 1) / 2;
    wedge(2.55, [arch(a, 0.46), arch(b, 0.46), arch(b, 0.025), arch(a, 0.025)], 0x53534b);
    const l = a + 0.0013,
      r = b - 0.0013;
    const rim = key ? 0.6 : 0.492 + random() * 0.031;
    const width = key ? 2.69 : 2.615 + random() * 0.029;
    // Stagger transverse joints so the vault reads as masonry from a boat.
    // The exposed voussoirs have a slightly projecting, chamfered face.
    const cuts =
      i % 2 ? [-width, -1.92, -0.62, 0.61, 1.95, width] : [-width, -1.58, -0.98, 0.02, 1.05, 1.69, width];
    for (let j = 1; j < cuts.length; j++) {
      const depth = random() * 0.006;
      const stone = shade(key ? 0xddd3bb : 0xc1bbae);
      const section = (x: number, trim = 0): Ring => {
        const p = (angle: number, d: number): Point => {
          const [z, y] = arch(angle, d);
          return [x, y, z];
        };
        const left = l + trim / 4,
          right = r - trim / 4;
        return [p(left, rim - trim), p(right, rim - trim), p(right, depth + trim), p(left, depth + trim)];
      };
      const lo = section(cuts[j - 1] + 0.005),
        hi = section(cuts[j] - 0.005);
      join(lo, hi, stone, true);
      if (j === 1) {
        const face = section(-width - 0.014, 0.021);
        join(face, lo, stone);
        quad(face[3], face[2], face[1], face[0], stone, true);
      } else quad(lo[3], lo[2], lo[1], lo[0], stone);
      if (j === cuts.length - 1) {
        const face = section(width + 0.014, 0.021);
        join(hi, face, stone);
        quad(...face, stone, true);
      } else quad(...hi, stone);
    }
  }

  // Clip masonry courses against the vault and the curved upper surface.
  const soffit = (z: number) => 2.85 * Math.sqrt(Math.max(0, 1 - (z / 5.9) ** 2)) - 0.23;
  const underDeck = (z: number) => bridgeHeight(z) - 0.09;
  for (let z = -span; z < span; z += 0.25) {
    const end = z + 0.25;
    wedge(
      2.46,
      [
        [z, underDeck(z)],
        [end, underDeck(end)],
        [end, soffit(end)],
        [z, soffit(z)],
      ],
      0x6f7067,
      true,
    );
  }
  for (let y = -0.19; y < 3.2; y += 0.34) {
    // Intersect each course with the ellipse before cutting it into blocks.
    const inner = 5.9 * Math.sqrt(Math.max(0, 1 - ((y + 0.327 + 0.23) / 2.85) ** 2));
    const outer = ((2 * span) / Math.PI) * Math.acos(Math.sqrt(Math.max(0, (y + 0.09 - 0.65) / 2.65)));
    const bottom = (z: number) => Math.max(y, soffit(z));
    const height = (z: number) => Math.min(y + 0.327, underDeck(z));
    for (const sign of [-1, 1]) {
      let start = inner;
      while (start < outer) {
        const end = Math.min(outer, start + 0.58 + random() * 0.67);
        const a = (sign < 0 ? -end : start) + 0.007;
        const b = (sign < 0 ? -start : end) - 0.007;
        start = end;
        if (a >= b) continue;
        wedge(
          2.5 + random() * 0.016,
          [
            [a, height(a)],
            [b, height(b)],
            [b, bottom(b)],
            [a, bottom(a)],
          ],
          0xaaa99e,
        );
      }
    }
  }

  // Follow the walking surface, except for posts which stay vertical and level.
  function ring(x: number, width: number, a: number, b: number, h: number): Ring {
    const ya = h + bridgeHeight(a),
      yb = h + bridgeHeight(b);
    const l = x - width / 2,
      r = x + width / 2;
    return [
      [l, ya, a],
      [l, yb, b],
      [r, yb, b],
      [r, ya, a],
    ];
  }

  function slab(
    x: number,
    w: number,
    a: number,
    b: number,
    base: number,
    h: number,
    tint: number,
    bevel = 0,
  ) {
    const lo = ring(x, w, a, b, base);
    const hi = ring(x, w, a, b, h - bevel);
    const color = shade(tint);
    if (!bevel) {
      quad(lo[3], lo[2], lo[1], lo[0], color);
      join(lo, hi, color);
      return quad(...hi, color);
    }
    const face = ring(x, w - bevel * 2, a + bevel, b - bevel, h);
    if (base > 0) quad(lo[3], lo[2], lo[1], lo[0], color);
    join(lo, hi, color.clone().multiplyScalar(h === 0 ? 0.45 : 0.88));
    join(hi, face, color.clone().multiplyScalar(h === 0 ? 0.58 : 1.04));
    quad(...face, color, true);
  }

  let z = -span;
  for (let i = 0; i < 60; i++) {
    const end = -span + (i + 1) / 2 + (i === 59 ? 0 : (random() - 0.5) * 0.113);
    slab(0, 5.19, z, end, -0.24, -0.029, 0x57564c);
    let left = -2.7;
    for (const right of [i % 2 ? -1.6 : -0.95, i % 2 ? -0.3 : 0.36, i % 2 ? 1.1 : 1.72, 2.7]) {
      const edge = right === 2.7 ? right : right + (random() - 0.5) * 0.28;
      const tint = random() > 0.7 ? 0xb9b6a8 : 0xb3b4b0;
      slab(
        (left + edge) / 2,
        edge - left - 0.008,
        z + 0.004,
        end - 0.004,
        -0.185,
        0,
        tint,
        0.005 + random() * 0.007,
      );
      left = edge;
    }
    z = end;
  }

  function post(x: number, z: number) {
    const y = bridgeHeight(z);
    const color = shade(0xcdc8ba);
    // Clipped corners on the post, shadow lines beneath the mouldings.
    const profile = [
      [-0.07, 0.363, 0.65],
      [0.154, 0.363, 0.86],
      [0.207, 0.273, 1.02],
      [0.229, 0.273, 0.79],
      [0.248, 0.235, 0.96],
      [0.743, 0.235, 0.88],
      [0.765, 0.26, 0.63],
      [0.786, 0.303, 0.91],
      [0.842, 0.303, 1],
      [0.899, 0.187, 1.02],
    ];
    let last: Point[] = [];
    for (const [h, width, tint] of profile) {
      const r = width / 2,
        c = r * 0.78;
      const next: Point[] = [
        [-r, -c],
        [-r, c],
        [-c, r],
        [c, r],
        [r, c],
        [r, -c],
        [c, -r],
        [-c, -r],
      ].map(([u, v]) => [x + u, y + h, z + v]);
      if (last.length) join(last, next, color.clone().multiplyScalar(tint));
      last = next;
    }
    // Fluted lotus bud. Opposite folds meet at different heights to round the silhouette.
    for (const [h, r, fold, tint] of [
      [0.898, 0.084, 0.86, 0.88],
      [0.925, 0.074, 0.87, 0.72],
      [0.979, 0.109, 0.81, 1],
      [1.027, 0.089, 0.77, 0.97],
      [1.077, 0.034, 0.76, 1.06],
      [1.107, 0.001, 1, 1],
    ]) {
      const next = Array.from({ length: 12 }, (_, k): Point => {
        const angle = (k * Math.PI) / 6;
        const radius = k % 2 ? r * fold : r;
        const lift = k % 2 ? Math.max(0, 0.019 - Math.abs(h - 1.02) * 0.24) : 0;
        return [x + radius * Math.cos(angle), y + h + lift, z - radius * Math.sin(angle)];
      });
      if (last.length === 8) {
        // A square shoulder under the lotus, with four small chamfers.
        for (let k = 1; k < 7; k += 2) quad(last[0], last[k], last[k + 1], last[k + 2], color);
      } else join(last, next, color.clone().multiplyScalar(tint));
      last = next;
    }
  }

  // A pierced roundel between the paired balusters. Follow the grade of the bridge,
  // so the top and foot stay seated against the rails even on the steeper flanks.
  function roundel(x: number, z: number) {
    const stone = shade(0xcfc8b8);
    const left = bridgeHeight(z - 0.965),
      right = bridgeHeight(z + 0.965);
    const rim = (dx: number, radius: number) =>
      Array.from({ length: 12 }, (_, i): Point => {
        const angle = (i * Math.PI) / 6;
        const v = z + radius * Math.sin(angle);
        const y = THREE.MathUtils.lerp(left, right, 0.5 + (v - z) / 1.93);
        return [x + dx, y + 0.403 + radius * Math.cos(angle), v];
      });
    const a = rim(-0.058, 0.208),
      b = rim(0.058, 0.208);
    const c = rim(0.058, 0.126),
      d = rim(-0.058, 0.126);
    join(a, b, stone);
    join(b, c, stone);
    join(c, d, stone.clone().multiplyScalar(0.68));
    join(d, a, stone);
  }

  function baluster(x: number, z: number) {
    const color = shade(0xc6c3b7);
    let prev = ring(x, 0.139, z - 0.084, z + 0.084, 0.179);
    for (const [h, half, tint] of [
      [0.246, 0.084, 0.85],
      [0.283, 0.058, 1],
      [0.451, 0.043, 0.89],
      [0.526, 0.079, 0.99],
      [0.619, 0.079, 0.8],
    ]) {
      const next = ring(x, half + 0.055, z - half, z + half, h);
      join(prev, next, color.clone().multiplyScalar(tint));
      prev = next;
    }
  }

  for (const x of [-2.5, 2.5]) {
    for (let i = 0; i <= 14; i++) {
      const center = (i - 7) * 2.1;
      post(x, center);
      if (i === 14) break;
      const a = center + 0.085,
        b = center + 2.015;
      slab(x, 0.28, a, b, -0.05, 0.122, 0xb3afa2, 0.018);
      slab(x, 0.152, a, b, 0.115, 0.215, 0xbebbad, 0.015);
      slab(x, 0.135, a, b, 0.584, 0.653, 0xbab6a9);
      slab(x, 0.191, a, b, 0.646, 0.757, 0xd5cebe, 0.028);
      roundel(x, center + 1.05);
      for (const at of [0.38, 0.711, 1.389, 1.72]) baluster(x, center + at);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("joints", new THREE.Uint16BufferAttribute(joints, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const map = granite(random);
  const material = new THREE.MeshLambertMaterial({ map, bumpMap: map, bumpScale: 0.78, vertexColors: true });
  // Keep map_fragment intact for the shared rain finish. Use the same stone grain
  // to break up the mortar lines without another sampler or a separate decal pass.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute vec4 joints; varying vec4 jointDistance;\n" +
      shader.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\n jointDistance = joints;");
    shader.fragmentShader =
      "varying vec4 jointDistance;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        vec2 jointPair = min(jointDistance.xy, jointDistance.zw);
        float joint = min(jointPair.x, jointPair.y);
        float speck = sampledDiffuseColor.r - .84;
        float lip = joint + 44. * speck;
        float ground = 1. - smoothstep(-4., 6., lip);
        float age = 1. - smoothstep(0., 36., lip);
        diffuseColor.rgb *= 1. - .38 * ground - .21 * age;
        diffuseColor.rgb *= mix(vec3(1.), vec3(.68,.78,.45), age * smoothstep(.11,.28,-speck));
      `,
      );
  };
  const bridge = new THREE.Mesh(geometry, material);
  bridge.castShadow = bridge.receiveShadow = true;
  return new THREE.Group().add(bridge);
}
