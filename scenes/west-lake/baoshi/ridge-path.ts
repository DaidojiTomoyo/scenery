import { randomSource } from "@/shared/random";
import * as T from "three";
import { summitY as summit } from "./ridge";

type Point = [x: number, y: number, z: number];
type Plan = [x: number, z: number];
type Face = [Point, Point, Point, Point];
const run = 9 / 16,
  rise = 64 / (22 * 16);
const half = 1.8,
  shoulder = 2.04;
const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

// Tileable stone dust and mineral inclusions. The fourth channel keeps a softer
// distribution of lichen separate from the high-frequency relief in the red.
function quarry(random: () => number) {
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  const grain = new Float32Array(n * n),
    growth = new Float32Array(n * n);
  for (let size = 4; size <= n; size *= 2) {
    const grid = Float32Array.from({ length: size ** 2 }, () => random() - 0.5);
    const sample = (x: number, y: number) => grid[(y % size) * size + (x % size)];
    for (let y = 0; y < n; y++) {
      const sy = (y * size) / n,
        v = Math.floor(sy);
      for (let x = 0; x < n; x++) {
        const sx = (x * size) / n,
          u = Math.floor(sx);
        const a = T.MathUtils.lerp(sample(u, v), sample(u + 1, v), sx - u);
        const b = T.MathUtils.lerp(sample(u, v + 1), sample(u + 1, v + 1), sx - u);
        const value = T.MathUtils.lerp(a, b, sy - v);
        grain[y * n + x] += value * (size === n ? 67 : 28);
        growth[y * n + x] += value * (size <= 16 ? 119 : 32);
      }
    }
  }
  for (let i = 0; i < grain.length; i++) {
    const fleck = random();
    const v = 211 + grain[i] + (fleck < 0.04 ? -71 : fleck > 0.97 ? 50 : 0);
    const stain = T.MathUtils.smoothstep(growth[i], 8, 68);
    data[i * 4] = T.MathUtils.clamp(v - 9 * stain, 0, 255);
    data[i * 4 + 1] = T.MathUtils.clamp(v, 0, 255);
    data[i * 4 + 2] = T.MathUtils.clamp(v - 24 * stain, 0, 255);
    data[i * 4 + 3] = T.MathUtils.clamp(120 + growth[i], 0, 255);
  }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.userData.rock = true;
  map.needsUpdate = true;

  const material = new T.MeshLambertMaterial({ map, bumpMap: map, bumpScale: 0.84, vertexColors: true });
  // Interpolated distances in millimetres keep the joints aligned to every
  // irregular block. Preserve map_fragment for the scene's common rain finish.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute vec4 joint; varying vec4 seam;\n" +
      shader.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\nseam = joint;");
    shader.fragmentShader =
      "varying vec4 seam;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 ds = min(seam.xy, seam.zw);
      float grit = sampledDiffuseColor.r - .81;
      float d = min(ds.x, ds.y) + 35. * grit;
      float line = 1. - smoothstep(2., 7., d);
      float damp = 1. - smoothstep(1., 51., d);
      float moss = smoothstep(.52, .8, sampledDiffuseColor.a - grit * .7) * damp;
      diffuseColor.a = 1.;
      diffuseColor.rgb *= 1. - line * .6 - damp * .17;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.068,.084,.027) * (1. + grit * 2.), moss);
      `,
      );
  };
  return material;
}

export function createRidgePath(): T.Group {
  const random = randomSource(84703);
  const group = new T.Group();
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const joints: number[] = [],
    indices: number[] = [];
  const shade = (rgb: number, scale = 1) => new T.Color(rgb).multiplyScalar(scale * (0.8 + random() * 0.38));
  const palette = [0x8d918b, 0x919189, 0x888c86, 0x97978b, 0x818783, 0x8e928e];
  const stone = () => shade(palette[Math.floor(random() * palette.length)]);
  const at = ([x, z]: Plan, y: number): Point => [x, y, z];

  // A face's first edge gives the direction of its grain. Stretch it only on
  // timber, so the same atlas also provides fine fibres along the handrails.
  function face([a, b, c, d]: Face, tint: T.Color, cut = true, timber = false) {
    const first = positions.length / 3;
    const w = length(a, b),
      h = length(a, d);
    const offset = random(),
      offsetY = random();
    const u = w * (timber ? 0.08 : 0.74),
      v = h * (timber ? 2.6 : 0.74);
    uv.push(offset, offsetY, offset + u, offsetY, offset + u, offsetY + v, offset, offsetY + v);
    if (cut) {
      const p = Math.round(w * 1000),
        q = Math.round(h * 1000);
      joints.push(0, p, 0, q, p, 0, 0, q, p, 0, q, 0, 0, p, q, 0);
    } else {
      for (let j = 0; j < 4; j++) joints.push(255, 255, 255, 255);
    }
    for (const [x, y, z] of [a, b, c, d]) {
      positions.push(x, y, z);
      colors.push(tint.r, tint.g, tint.b);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  function wall(a: Plan, b: Plan, y: number, depth: number) {
    face([at(a, y), at(b, y), at(b, y - depth), at(a, y - depth)], shade(0x595e52), false);
  }

  function strip(x0: number, x1: number, back: number, front: number, y: number): Face {
    return [
      [x0, y, front],
      [x1, y, front],
      [x1, y, back],
      [x0, y, back],
    ];
  }

  function plaza(x0: number, x1: number, back: number, front: number, y = summit) {
    const rows = Math.round((front - back) / 0.61);
    let near = front;
    for (let row = 1; row <= rows; row++) {
      const far = row === rows ? back : front - (row * (front - back)) / rows + (random() - 0.5) * 0.14;
      let x = x0;
      while (x < x1) {
        const dx = x === x0 && row % 2 ? 0.49 + random() * 0.55 : 1.18 + random() * 0.71;
        const end = x + dx > x1 - 0.48 ? x1 : x + dx;
        face(strip(x, end, far, near, y), stone());
        x = end;
      }
      near = far;
    }
  }

  // The posts are chamfered at the head. Their bases sink into the sloping kerb.
  function post(x: number, z: number, ground: number, height: number) {
    const r = 0.115,
      y = ground + height;
    const tint = shade(0x8e9085);
    const base = strip(x - r, x + r, z - r, z + r, ground - 0.11);
    const collar = strip(x - r, x + r, z - r, z + r, y - 0.04);
    const top = strip(x - 0.085, x + 0.085, z - 0.085, z + 0.085, y);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face([base[i], base[j], collar[j], collar[i]], tint);
      face([collar[i], collar[j], top[j], top[i]], tint, false);
    }
    face(top, tint);
  }

  function rail(a: Plan, b: Plan, start: number, end: number, timber = true, capEnd = false) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const r = timber ? 0.049 : 0.12,
      l = Math.hypot(dx, dz);
    const sideX = (-dz * r) / l,
      sideZ = (dx * r) / l;
    const tint = timber ? shade(0x734c34) : shade(0x7d8478);
    const section = ([x, z]: Plan, y: number): Face => {
      const lo = y - (timber ? 0.087 : 1.78);
      return [
        [x - sideX, lo, z - sideZ],
        [x - sideX, y, z - sideZ],
        [x + sideX, y, z + sideZ],
        [x + sideX, lo, z + sideZ],
      ];
    };
    const lo = section(a, start),
      hi = section(b, end);
    for (let k = 0; k < (timber ? 4 : 3); k++) {
      const j = (k + 1) % 4;
      face([lo[j], hi[j], hi[k], lo[k]], tint, !timber, timber);
    }
    if (!timber) face([lo[3], lo[2], lo[1], lo[0]], tint);
    if (capEnd) face(hi, tint);
  }

  // Each flight starts with a vertical riser at the listed z. The final 3 m
  // landing belongs to the terrace, keeping both surfaces exactly flush.
  for (let f = 0; f < 22; f++) {
    const start = -1573 - 12 * f,
      base = 0.65 + 16 * f * rise;
    const end = start - 9,
      top = base + 16 * rise;
    for (let i = 0; i < 16; i++) {
      const front = start - i * run,
        y = base + (i + 1) * rise;
      const cuts = [940 - half, 939.4 + (random() - 0.5) * 0.67, 940.6 + (random() - 0.5) * 0.67, 940 + half];
      for (let j = 1; j < cuts.length; j++) {
        const a = cuts[j - 1],
          b = cuts[j],
          bevel = 0.012 + random() * 0.014;
        const tint = stone().multiplyScalar(j === 2 ? 1.04 : 0.9);
        face(strip(a, b, front - run, front - bevel, y), tint);
        face(
          [
            [a, y - bevel, front],
            [b, y - bevel, front],
            [b, y, front - bevel],
            [a, y, front - bevel],
          ],
          tint,
          false,
        );
        face(
          [
            [a, y - rise, front],
            [b, y - rise, front],
            [b, y - bevel, front],
            [a, y - bevel, front],
          ],
          tint.clone().multiplyScalar(0.73),
        );
      }
    }
    if (f < 21) plaza(940 - half, 940 + half, end - 3, end, top);
    for (const sign of [-1, 1]) {
      const x = 940 + (sign * (half + shoulder)) / 2;
      const s = 0.23;
      for (let j = 0; j < 6; j++) {
        const h = base + (j * 16 * rise) / 6;
        rail(
          [x, start - 1.5 * j],
          [x, start - 1.5 * (j + 1)],
          h + s,
          h + s + (16 * rise) / 6,
          false,
          f === 21 && j === 5,
        );
      }
      if (f < 21) rail([x, end], [x, end - 3], top + s, top + s, false);
      // Leave gaps between short stretches of handrail to open views through the trees.
      const handrail = (f + (sign > 0 ? 2 : 0)) % 5 < 2;
      if (handrail) {
        for (let j = 0; j <= 3; j++) post(x, start - j * 3, base + (j * 16 * rise) / 3, 0.88);
        rail([x, start], [x, end], base + 0.78, top + 0.78);
      } else if (f % 2 === 0) post(x, start - 0.22, base, 0.64);
    }
  }

  // The mouth of the stair cuts into the southern three metres of the terrace.
  plaza(888, 946, -1849, -1834);
  plaza(888, 940 - shoulder, -1834, -1831);
  plaza(940 + shoulder, 946, -1834, -1831);
  plaza(989, 1001, -1876, -1864);

  // Clip the angled path at the two vertical edges of the plazas. Its centreline
  // runs from (940, -1840) to (995, -1870), with two metres on either side.
  const len = Math.hypot(55, 30);
  const path = (x: number, offset: number): Plan => [x, -1840 - ((x - 940) * 30) / 55 + (offset * len) / 55];
  for (let i = 0; i < 6; i++) {
    const near = 2 - (i * 4) / 6,
      far = near - 4 / 6;
    const point = (x: number, d: number) =>
      at(path(x === 946 || x === 989 ? x : x + (d * 30) / len, d), summit);
    let x = 946;
    while (x < 989) {
      const next = x < 988 ? x + 1.04 + random() * 0.54 : 989;
      const end = next >= 987.32 ? 989 : x === 946 ? 947.67 + random() * 0.47 : next;
      face([point(x, near), point(end, near), point(end, far), point(x, far)], stone());
      x = end;
    }
  }

  // Retaining faces share the exact outer boundary of the paving. No hidden
  // horizontal slab underneath, so adjoining pieces cannot fight for depth.
  const posts: Plan[] = [];
  function edge(a: Plan, b: Plan, height: number) {
    wall(a, b, summit, 1.8);
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const count = Math.ceil(len / 3.1);
    const inset = (t: number): Plan => [a[0] + t * dx - (0.16 * dz) / len, a[1] + t * dz + (0.16 * dx) / len];
    if (height <= 0) return;
    for (let j = 0; j <= count; j++) {
      const p = inset((0.16 + ((len - 0.32) * j) / count) / len);
      if (posts.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 0.32)) continue;
      posts.push(p);
      post(...p, summit, height);
    }
    rail(inset(0.16 / len), inset(1 - 0.16 / len), summit + height - 0.103, summit + height - 0.103);
  }
  edge([888, -1849], [946, -1849], 0.78);
  edge([946, -1849], path(946, -2), 0.78);
  edge(path(946, 2), [946, -1831], 0.78);
  edge([946, -1831], [940 + shoulder, -1831], 0.78);
  edge([940 - shoulder, -1831], [888, -1831], 0.78);
  edge([888, -1831], [888, -1849], 0.78);
  edge(path(946, -2), path(989, -2), 0);
  edge(path(989, 2), path(946, 2), 0.62);
  edge([989, -1876], [1001, -1876], 0.79);
  edge([1001, -1876], [1001, -1864], 0.79);
  edge([1001, -1864], [989, -1864], 0.68);
  wall([989, -1864], path(989, 2), summit, 1.8);
  edge(path(989, -2), [989, -1876], 0.68);

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("joint", new T.Uint16BufferAttribute(joints, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, quarry(random));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
