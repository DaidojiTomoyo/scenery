import { randomSource } from "@/shared/random";
import * as T from "three";

type Point = T.Vector3;
type Finish = "wood" | "clay" | "tile" | "silk";
const p = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const up = (v: Point, h: number) => p(v.x, v.y + h, v.z);
const tau = Math.PI * 2;
const red = 0x994a31,
  walnut = 0x703d29,
  dark = 0x4d3026,
  honey = 0xb47949;
const slate = 0x556064,
  ash = 0x85837a,
  bronze = 0xb0834a;
const postX = 1.048,
  first = 12.15,
  span = 2.74;
const lamps = [p(-0.97, 2.51, 13.48), p(0.97, 2.51, 19), p(-0.97, 2.51, 24.52)];

// One repeating linear sample carries grain, worn lacquer, fired clay and
// the overlapping ends of the pan tiles. The long axis follows each timber.
function patina() {
  const n = 256;
  const pixels = new Uint8ClampedArray(n * n * 4);
  const random = randomSource(1752);
  const pores = Float32Array.from({ length: n }, random);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x * tau) / n,
        v = (y * tau) / n;
      const wave = Math.sin(2 * u + v) + 0.49 * Math.cos(4 * u - 3 * v);
      const fibre = y + 2.4 * wave + Math.sin(u - 2 * v);
      const cut = pores[(Math.floor(fibre) + n) % n];
      const dust = random() - 0.5;
      const blotch = Math.sin(u + v * 6 + wave * 2) * Math.sin(5 * u + 3 * v);
      const lip = x % 32;
      const k = 4 * (x + y * n);
      pixels[k] = 169 + 64 * cut + 22 * Math.sin(fibre * 0.49) + 32 * dust - (cut < 0.073 ? 48 : 0);
      pixels[k + 1] = 107 + 64 * wave + 68 * blotch + 57 * dust;
      pixels[k + 2] = 199 + 25 * blotch + 11 * wave + 66 * dust - (random() < 0.026 ? 58 : 0);
      pixels[k + 3] = 197 + 36 * dust + 20 * blotch + (lip < 3 ? -96 : lip > 28 ? 39 : 0);
    }
  }
  const map = new T.DataTexture(new Uint8Array(pixels.buffer), n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  map.anisotropy = 4;
  return map;
}

// Coordinates below are relative to the gallery axis in x. The bridge
// provides the walking surface at y=.65 and all supports below that level.
export function createLotusGallery(night: { value: number }): T.Group {
  const xyz: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const random = randomSource(249);
  const color = new T.Color();

  function vertex(a: Point, tint: number, shade: number, u: number, v: number, finish: Finish) {
    xyz.push(22 + a.x, a.y, a.z);
    const foot = 0.59 + 0.41 * T.MathUtils.smoothstep(a.y, 0.65, 1.02);
    const shadow =
      1 - 0.19 * T.MathUtils.smoothstep(a.y, 2.67, 3.33) * (1 - T.MathUtils.smoothstep(a.y, 3.61, 3.97));
    color.setHex(tint).multiplyScalar(foot * shadow * shade);
    let glow = 0;
    if (a.y < 3.86) {
      for (const lamp of lamps) {
        const d = lamp.distanceToSquared(a);
        glow += (1.26 * Math.max(0, 1 - d / 7.5) ** 2) / (0.56 + d);
      }
    }
    colors.push(color.r, color.g, color.b, glow);
    uv.push(
      u - (finish === "clay" || finish === "silk" ? 64 : 0),
      v - (finish === "tile" || finish === "silk" ? 64 : 0),
    );
  }

  function quad(i: number, j: number, k: number, l: number) {
    indices.push(i, j, k, i, k, l);
  }

  function face(a: Point, b: Point, c: Point, d: Point, tint: number, shade = 1, finish: Finish = "wood") {
    const start = xyz.length / 3;
    const s = random(),
      t = random(),
      w = a.distanceTo(b) * 0.64,
      h = a.distanceTo(d) * 1.72;
    vertex(a, tint, shade, s, t, finish);
    vertex(b, tint, shade, s + w, t, finish);
    vertex(c, tint, shade, s + w, t + h, finish);
    vertex(d, tint, shade, s, t + h, finish);
    quad(start, start + 1, start + 2, start + 3);
  }

  // Square members have crisp edges. Their width runs across the grain
  // and their depth follows the local vertical, including on the rafters.
  function beam(a: Point, b: Point, width: number, tint: number, depth = width, ends = false) {
    const axis = b.clone().sub(a).normalize();
    const cross = Math.abs(axis.y) > 0.98 ? p(1, 0, 0) : p(0, 1, 0);
    const u = new T.Vector3().crossVectors(axis, cross).setLength(width / 2);
    const v = new T.Vector3().crossVectors(u, axis).setLength(depth / 2);
    const corners = (point: Point) => [
      point.clone().sub(u).sub(v),
      point.clone().add(u).sub(v),
      point.clone().add(u).add(v),
      point.clone().sub(u).add(v),
    ];
    const base = corners(a),
      top = corners(b);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(base[i], top[i], top[j], base[j], tint, i === 0 ? 0.68 : i === 2 ? 1.1 : 0.96);
    }
    if (ends) {
      face(base[0], base[1], base[2], base[3], tint, 0.73);
      face(top[3], top[2], top[1], top[0], tint, 0.73);
    }
  }

  // Turned stone, wood and silk profiles, with a continuous grain around
  // the circumference and a slightly worn band at changes in diameter.
  function lathe(
    x: number,
    z: number,
    sides: number,
    tint: number,
    finish: Finish,
    profile: [height: number, radius: number, shade?: number][],
  ) {
    const base = xyz.length / 3;
    const s = random(),
      t = random();
    const circumference = tau * Math.max(...profile.map((r) => r[1]));
    for (let i = 0; i < profile.length; i++) {
      const [height, radius, shade = 1] = profile[i];
      for (let j = 0; j <= sides; j++) {
        const a = (tau * j) / sides;
        const point = p(x + radius * Math.cos(a), height, z + radius * Math.sin(a));
        const light = finish === "silk" && j % 2 ? 0.69 : 1;
        vertex(point, tint, light * shade, s + height * 0.54, t + (j * circumference) / sides, finish);
        if (i && j) {
          const k = base + i * (sides + 1) + j;
          quad(k - sides - 2, k - 1, k, k - sides - 1);
        }
      }
    }
    const end = base + (profile.length - 1) * (sides + 1);
    for (let j = 1; j < sides - 1; j++) {
      indices.push(base, base + j, base + j + 1, end, end + j + 1, end + j);
    }
  }

  function column(side: number, z: number) {
    const x = side * postX;
    lathe(x, z, 12, 0xb9afa0, "clay", [
      [0.65, 0.149],
      [0.686, 0.149],
      [0.702, 0.131, 0.6],
      [0.746, 0.144],
      [0.786, 0.138, 1.11],
      [0.805, 0.117],
      [0.823, 0.124, 0.74],
    ]);
    lathe(x, z, 16, random() < 0.5 ? red : 0x90402c, "wood", [
      [0.816, 0.107, 0.54],
      [0.89, 0.106, 0.77],
      [1.18, 0.105],
      [2.06, 0.101, 1.1],
      [2.82, 0.098],
      [3.37, 0.096, 0.71],
    ]);
    for (const h of [0.851, 3.041]) {
      lathe(x, z, 16, bronze, "clay", [
        [h, 0.109, 0.64],
        [h + 0.018, 0.109],
        [h + 0.026, 0.104],
      ]);
    }
    beam(p(x, 3.18, z - 0.151), p(x, 3.18, z + 0.151), 0.261, walnut, 0.165, true);
    beam(p(x, 3.285, z - 0.22), p(x, 3.285, z + 0.22), 0.298, red, 0.076, true);
    beam(p(side * 0.93, 3.06, z), roofPoint(side, 0.864, z, -0.215), 0.096, walnut, 0.11);
    const block = roofPoint(side, 0.607, z, -0.216);
    beam(p(block.x, 3.312, z), block, 0.172, walnut);
    beam(
      p(block.x, block.y - 0.093, z - 0.129),
      p(block.x, block.y - 0.093, z + 0.129),
      0.19,
      red,
      0.064,
      true,
    );
  }

  // A three-board seat and a sinuous open back. Each rib is one bent
  // section, so a close view from the water shows continuous end grain.
  function seat(side: number, start: number, end: number) {
    const at = (x: number, y: number, z: number) => p(side * x, y, z);
    for (let i = 0; i < 3; i++) {
      const x = 0.855 + 0.098 * i;
      beam(at(x, 1.072, start), at(x, 1.072, end), 0.094, i === 0 ? 0xad6943 : 0x995736, 0.061, true);
    }
    for (const z of [start + 0.29, end - 0.29]) {
      beam(at(0.969, 0.65, z), at(0.969, 1.035, z), 0.082, walnut);
      beam(at(0.827, 1.004, z), at(1.115, 1.004, z), 0.084, red, 0.094, true);
    }
    beam(at(0.876, 1.008, start), at(0.876, 1.008, end), 0.064, walnut, 0.097, true);
    beam(at(1.126, 1.566, start), at(1.126, 1.566, end), 0.118, 0xa45533, 0.076, true);
    beam(at(1.126, 1.51, start), at(1.126, 1.51, end), 0.078, dark, 0.035);
    const profile = [
      [1.06, 1.092],
      [1.055, 1.18],
      [1.122, 1.31],
      [1.158, 1.415],
      [1.127, 1.515],
    ];
    for (let k = 1; k <= 11; k++) {
      const z = start + ((end - start) * k) / 12;
      const base = xyz.length / 3;
      profile.forEach(([x, y], row) => {
        for (let j = 0; j < 4; j++) {
          const a = at(x + (j > 1 ? 0.021 : -0.021), y, z + (j % 3 ? 0.026 : -0.026));
          vertex(a, red, row === 0 ? 0.62 : 1, y, z + j * 0.073, "wood");
          if (row) {
            const m = base + row * 4;
            const next = (j + 1) % 4;
            quad(m - 4 + j, m + j, m + next, m - 4 + next);
          }
        }
      });
    }
  }

  function tracery(side: number, bay: number, start: number, end: number) {
    const x = side * 1.045;
    const mid = (start + end) / 2;
    const along = (height: number, width: number, tint: number, depth = width) =>
      beam(p(x, height, start), p(x, height, end), width, tint, depth);
    along(3.162, 0.159, walnut, 0.179);
    along(3.074, 0.171, 0xb47542, 0.03);
    along(3.01, 0.084, red);
    along(2.787, 0.065, walnut, 0.052);
    along(2.753, 0.079, honey, 0.023);
    const gap = (end - start - 0.2) / 8;
    for (let k = 0; k < 8; k++) {
      const z = start + 0.1 + gap * (k + 0.5);
      const r = gap * 0.5;
      const a = p(x, 2.895, z - r),
        b = p(x, 2.788, z);
      const c = p(x, 2.895, z + r),
        d = p(x, 3.005, z);
      beam(a, b, 0.033, red);
      beam(b, c, 0.033, red);
      beam(c, d, 0.033, red);
      beam(d, a, 0.033, red);
      if (k % 2) {
        beam(p(x, 2.788, z), p(x, 3.005, z), 0.024, walnut);
        beam(p(x, 2.869, z), p(x, 2.925, z), 0.063, honey, 0.069, true);
      }
    }

    for (const dir of [-1, 1]) {
      const z = mid + dir * span * 0.5;
      const v = (distance: number, y: number) => p(x, y, z - dir * distance);
      // Openwork brackets descend in steps, leaving the middle of the
      // western bays unobstructed between the backrest and hanging frieze.
      const border = [
        v(0, 2.331),
        v(0.175, 2.331),
        v(0.175, 2.455),
        v(0.292, 2.455),
        v(0.292, 2.598),
        v(0.447, 2.598),
        v(0.447, 2.765),
      ];
      for (let i = 1; i < border.length; i++) beam(border[i - 1], border[i], 0.05, walnut, 0.053, true);
      beam(v(0.082, 2.416), v(0.385, 2.747), 0.035, honey, 0.046);
      beam(v(0.082, 2.638), v(0.194, 2.757), 0.04, red);
      if (side === 1 && (bay === 1 || bay === 3)) {
        beam(v(0.32, 1.59), v(0.32, 2.608), 0.053, walnut);
        for (let k = 0; k < 4; k++) {
          const y = 1.59 + k * 0.25;
          beam(v(0.091, y), v(0.32, y + 0.25), 0.029, red);
          beam(v(0.32, y), v(0.091, y + 0.25), 0.029, red);
        }
      }
    }
  }

  // The ridge and the drip edge lift at the ends. The sweep increases
  // towards the corners, while the middle bays retain a shallow curve.
  function roofPoint(side: number, t: number, z: number, lift = 0) {
    const curl = T.MathUtils.smoothstep(Math.abs(z - 19), 5.65, 7.6) ** 2;
    return p(side * t * 1.789, 3.528 + 0.783 * (1 - t) ** 1.62 + (0.124 + 0.235 * t ** 2) * curl + lift, z);
  }

  function roof(side: number) {
    const rows = 88;
    const pitch = 15 / rows;
    const base = xyz.length / 3;
    // The overlapping roof rolls are shared vertices. Their variation in
    // section catches the light without thousands of separate cylinders.
    for (let row = 0; row <= rows * 4; row++) {
      const z = 11.5 + (pitch * row) / 4;
      const height = [0, 0.013, 0.049, 0.013][row % 4];
      const shade = [0.61, 0.85, 1.13, 0.92][row % 4] * (0.9 + random() * 0.21);
      for (let i = 0; i <= 7; i++) {
        const t = i / 7;
        vertex(roofPoint(side, t, z, height), slate, shade, t * 1.23, z * 1.12, "tile");
        if (row && i) {
          const k = base + row * 8 + i;
          quad(k - 9, k - 8, k, k - 1);
        }
      }
    }
    for (let row = 0; row < rows; row++) {
      const z = 11.5 + (row + 0.5) * pitch;
      const rim = roofPoint(side, 1, z);
      const tile = (h: number, dz: number, out: number) => p(rim.x + side * out, rim.y + h, z + dz);
      const disk = xyz.length / 3;
      vertex(tile(0, 0, 0.045), 0xa6a69b, 1, 0.3, 0.3, "clay");
      for (let k = 0; k < 10; k++) {
        const angle = (k * tau) / 10;
        const y = Math.sin(angle),
          dz = Math.cos(angle);
        vertex(tile(0.056 * y, 0.056 * dz, 0.032), slate, 1.16, 0.4 + y * 0.08, 0.4 + dz * 0.08, "clay");
        vertex(tile(0.056 * y, 0.056 * dz, -0.034), slate, 0.72, 0.6 + y * 0.08, 0.6 + dz * 0.08, "clay");
        const a = disk + 1 + k * 2,
          b = disk + 1 + ((k + 1) % 10) * 2;
        indices.push(disk, a, b);
        quad(a, b, b + 1, a + 1);
      }
      const lip = tile(-0.113, 0, 0.017);
      face(
        tile(-0.017, -0.082, 0),
        tile(-0.017, 0.082, 0),
        tile(-0.077, 0.051, 0.013),
        lip,
        0x697173,
        1,
        "clay",
      );
      const k = xyz.length / 3;
      vertex(tile(-0.077, -0.051, 0.013), 0x697173, 1, 0.2, 0.7, "clay");
      indices.push(k - 4, k - 1, k);
    }

    // Lined soffits and exposed rafters are visible when walking beneath.
    for (let j = 0; j < 44; j++) {
      const z = 11.5 + j * 2 * pitch;
      const next = z + 2 * pitch;
      const board = random() < 0.5 ? 0x77452f : 0x83513b;
      for (let i = 0; i < 4; i++) {
        const t = i / 4,
          s = t + 0.25;
        const a = roofPoint(side, t, z, -0.068),
          b = roofPoint(side, s, z, -0.068);
        face(a, b, roofPoint(side, s, next, -0.068), roofPoint(side, t, next, -0.068), board);
        beam(up(a, -0.038), up(b, -0.038), 0.064, walnut, 0.092, i === 3);
      }
      const a = roofPoint(side, 1, z, -0.066),
        b = roofPoint(side, 1, next, -0.066);
      beam(a, b, 0.098, dark, 0.154, true);
      beam(up(a, -0.119), up(b, -0.119), 0.092, red, 0.084);
      beam(up(a, -0.167), up(b, -0.167), 0.096, honey, 0.023);
    }
    for (const z of [11.5, 26.5]) {
      for (let i = 0; i < 7; i++) {
        const a = roofPoint(side, i / 7, z),
          b = roofPoint(side, (i + 1) / 7, z);
        beam(up(a, 0.061), up(b, 0.061), 0.142, slate, 0.132, true);
        beam(up(a, -0.078), up(b, -0.078), 0.126, walnut, 0.177, true);
        beam(up(a, -0.167), up(b, -0.167), 0.129, honey, 0.025, true);
      }
    }
  }

  for (const side of [-1, 1]) {
    roof(side);
    for (let bay = 0; bay <= 5; bay++) {
      const z = first + span * bay;
      column(side, z);
      if (bay === 5) break;
      seat(side, z + 0.043, z + span - 0.043);
      tracery(side, bay, z, z + span);
    }
    for (const t of [0.32, 0.607, 0.864]) {
      const y = t > 0.6 ? -0.216 : -0.223;
      const joints = [11.72, 12.15, 12.8, 13.5, 24.5, 25.2, 25.85, 26.28];
      for (let i = 1; i < joints.length; i++) {
        beam(roofPoint(side, t, joints[i - 1], y), roofPoint(side, t, joints[i], y), 0.114, dark, 0.139);
      }
    }
  }
  for (let k = 0; k <= 5; k++) {
    const z = first + span * k;
    beam(p(-1.307, 3.254, z), p(1.307, 3.254, z), 0.156, red, 0.172, true);
    beam(p(-1.168, 3.155, z), p(1.168, 3.155, z), 0.168, honey, 0.028, true);
    beam(p(0, 3.33, z), p(0, 4.133, z), 0.149, walnut);
    beam(p(-0.622, 3.804, z), p(0.622, 3.804, z), 0.119, red, 0.096, true);
    for (const side of [-1, 1]) {
      beam(p(side * 0.91, 3.303, z), p(side * 0.122, 3.812, z), 0.106, walnut);
      beam(p(side * 1.02, 2.856, z), p(side * 0.645, 3.175, z), 0.093, walnut);
      beam(p(side * 0.58, 3.35, z), p(side * 0.58, 3.73, z), 0.075, red);
    }
  }
  beam(p(0, 4.058, 11.66), p(0, 4.058, 26.34), 0.176, walnut, 0.146, true);
  for (let i = 0; i < 20; i++) {
    const a = roofPoint(1, 0, 11.53 + 0.747 * i, 0.075);
    const b = roofPoint(1, 0, 11.53 + 0.747 * (i + 1), 0.075);
    beam(a, b, 0.207, slate, 0.193, true);
    beam(up(a, 0.11), up(b, 0.11), 0.254, ash, 0.055, true);
  }

  for (const { x, y, z } of lamps) {
    lathe(x, z, 24, 0xfba756, "silk", [
      [y - 0.187, 0.067, 0.51],
      [y - 0.15, 0.109, 0.76],
      [y - 0.095, 0.135],
      [y, 0.151, 1.12],
      [y + 0.095, 0.135],
      [y + 0.15, 0.109, 0.76],
      [y + 0.187, 0.067, 0.51],
    ]);
    for (const dir of [-1, 1]) {
      const h = y + dir * 0.191;
      lathe(x, z, 12, bronze, "clay", [
        [h - 0.02, 0.078],
        [h + 0.02, 0.078],
      ]);
    }
    lathe(x, z, 6, dark, "wood", [
      [y + 0.21, 0.007],
      [3.251, 0.007],
    ]);
    lathe(x, z, 8, 0xa63821, "wood", [
      [y - 0.41, 0.023],
      [y - 0.25, 0.009],
      [y - 0.211, 0.018],
    ]);
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new T.MeshLambertMaterial({ map: patina(), vertexColors: true, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
        vec4 wear = texture2D(map, vMapUv);
        vec2 kind = step(vMapUv, vec2(-32.));
        float timber = (1. - kind.x) * (1. - kind.y);
        float silk = kind.x * kind.y;
        vec2 grain = mix(wear.ra, vec2(wear.b, .77 + .23 * wear.b), kind.x);
        diffuseColor.rgb *= mix(grain.x, grain.y, kind.y);
      `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          /* glsl */ `
        #include <emissivemap_fragment>
        float worn = timber * smoothstep(.73, .995, wear.g);
        diffuseColor.rgb += worn * vec3(.072, .044, .021);
        totalEmissiveRadiance += diffuseColor.rgb * night * vColor.a * vec3(1., .53, .215);
        totalEmissiveRadiance += night * silk * diffuseColor.r * vec3(1.63, .405, .067);
      `,
        );
  };
  const gallery = new T.Mesh(geometry, material);
  gallery.castShadow = gallery.receiveShadow = true;
  gallery.name = "观荷长廊";
  return new T.Group().add(gallery);
}
