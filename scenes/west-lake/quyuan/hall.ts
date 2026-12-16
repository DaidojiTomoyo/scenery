import { randomSource } from "@/shared/random";
import * as T from "three";

type Night = { value: number };
type UV = [number, number, number, number];
type Profile = [height: number, radius: number];
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const tau = Math.PI * 2;
const up = v(0, 1, 0);
const lifted = (a: T.Vector3, h: number) => a.clone().addScaledVector(up, h);
const sides = [-1, 1];
const lacquer = 0x883e29,
  red = 0xa34a2b,
  mahogany = 0x592719;
const ink = 0x282827,
  gold = 0xe1ab57,
  jade = 0x39746a,
  blue = 0x244b51;
const tile = 0x535962,
  ash = 0x363b44,
  trim = 0xbeb7a4;
const lamps = sides.flatMap((x) =>
  sides.flatMap((z) => [v(x * 2.32, 2.81, z * 3.6), v(x * 5.47, 2.81, z * 2.55)]),
);

// R: worn lacquer, G: successive overlaps of clay tiles, B: stone, A: a
// pressed lotus rosette for the round ends of the barrel tiles.
function finishes() {
  const n = 256;
  const data = new Uint8ClampedArray(n * n * 4);
  const rand = randomSource(198);
  const veins = Float32Array.from({ length: n }, rand);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (x + y * n) * 4;
      const u = x / n,
        w = y / n;
      const a = tau * u,
        b = tau * w;
      const noise = rand() - 0.5;
      const cloud = Math.sin(3 * a + Math.sin(2 * b)) * Math.sin(3 * b + 0.7 * Math.cos(5 * a));
      const grain = y + 2.8 * Math.sin(a + Math.sin(b * 3)) + 0.63 * Math.cos(4 * a + b * 6);
      const line = veins[(Math.floor(grain) + n) % n];
      const worn = Math.sin((grain * tau) / 16 + 2.3 * line) + cloud;
      const dx = u - 0.5,
        dy = w - 0.5;
      const r = Math.hypot(dx, dy);
      const petal = r + 0.088 * Math.sin(8 * Math.atan2(dy, dx));
      data[i] = 175 + line * 62 + worn * 21 + noise * 38 + (worn > 1.76 ? 57 : 0) - (line < 0.065 ? 42 : 0);
      data[i + 1] = 189 + 28 * cloud + 34 * noise + 38 * w - (w < 0.074 ? 79 : 0) + (w > 0.94 ? 40 : 0);
      data[i + 2] = 207 + noise * 80 + cloud * 19 - (rand() < 0.04 ? 80 : 0);
      data[i + 3] =
        133 + 18 * noise + (Math.abs(petal - 0.22) < 0.043 || r < 0.09 || (r > 0.38 && r < 0.45) ? 116 : 0);
    }
  }
  const map = new T.DataTexture(new Uint8Array(data.buffer), n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

const wood = 0,
  clay = 1,
  stone = 2,
  rosette = 3,
  silk = 4;

// Dimensions in metres. Build indexed triangles directly so rafters, relief,
// lanterns and the roof share a single batch in both views of the water.
class Hall {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private uv: number[] = [];
  private index: number[] = [];
  private color = new T.Color();
  private random = randomSource(198);

  constructor(readonly detailed: boolean) {}

  face(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, color: number, finish = wood, uv?: UV) {
    const first = this.xyz.length / 3;
    const tint = this.color.setHex(color).multiplyScalar(0.93 + 0.14 * this.random());
    const start = this.random();
    const [l, low, r, high] = uv ?? [
      start,
      start,
      start + a.distanceTo(b) * 0.61,
      start + a.distanceTo(d) * 1.72,
    ];
    const triangle = a === d;
    for (const point of triangle ? [a, b, c] : [a, b, c, d]) {
      this.xyz.push(point.x, point.y, point.z);
      const contact = 0.52 + 0.48 * T.MathUtils.smoothstep(point.y, 0, 0.23);
      this.rgb.push(tint.r * contact, tint.g * contact, tint.b * contact, finish);
    }
    this.uv.push(l, low, r, low, r, high);
    this.index.push(first, first + 1, first + 2);
    if (!triangle) {
      this.uv.push(l, high);
      this.index.push(first, first + 2, first + 3);
    }
  }

  // Width runs across the beam. Depth is measured in its vertical plane.
  beam(a: T.Vector3, b: T.Vector3, width: number, depth: number, color: number, finish = wood) {
    const axis = b.clone().sub(a).normalize();
    const cross = axis
      .clone()
      .cross(Math.abs(axis.y) > 0.998 ? v(1, 0, 0) : up)
      .normalize();
    const lift = cross
      .clone()
      .cross(axis)
      .multiplyScalar(depth * 0.5);
    cross.multiplyScalar(width * 0.5);
    const corners = (p: T.Vector3) => [
      p.clone().add(cross).add(lift),
      p.clone().add(cross).sub(lift),
      p.clone().sub(cross).sub(lift),
      p.clone().sub(cross).add(lift),
    ];
    const x = corners(a),
      y = corners(b);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.face(x[i], y[i], y[j], x[j], color, finish);
    }
    this.face(x[0], x[1], x[2], x[3], color, finish);
    this.face(y[3], y[2], y[1], y[0], color, finish);
  }

  turn(center: T.Vector3, segments: number, profile: Profile[], color: number, finish = wood) {
    const point = (i: number, [height, radius]: Profile) => {
      const a = (tau * i) / segments;
      const r = finish === silk && i % 2 ? radius * 0.964 : radius;
      return v(center.x + Math.cos(a) * r, center.y + height, center.z + Math.sin(a) * r);
    };
    for (let i = 0; i < segments; i++) {
      for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1],
          b = profile[j];
        const tint = finish === silk && i % 2 ? 0xaf2213 : color;
        this.face(point(i, a), point(i, b), point(i + 1, b), point(i + 1, a), tint, finish, [
          a[0] * 0.48,
          (i * 2) / segments,
          b[0] * 0.48,
          ((i + 1) * 2) / segments,
        ]);
      }
    }
  }

  roundel(center: T.Vector3, lateral: T.Vector3, radius: number, color: number) {
    const k = this.xyz.length / 3;
    const tint = this.color.setHex(color);
    for (let i = -1; i < 12; i++) {
      const x = i < 0 ? 0 : Math.cos((i * tau) / 12),
        y = i < 0 ? 0 : Math.sin((i * tau) / 12);
      const p = lifted(center, radius * y).addScaledVector(lateral, x * radius);
      this.xyz.push(p.x, p.y, p.z);
      this.rgb.push(tint.r, tint.g, tint.b, rosette);
      this.uv.push(0.5 + x * 0.5, 0.5 + y * 0.5);
      if (i >= 0) this.index.push(k, k + i + 1, k + ((i + 1) % 12) + 1);
    }
  }

  mesh(night: Night, map: T.Texture) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 4));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    const mat = new T.MeshLambertMaterial({ vertexColors: true, map, side: T.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.vertexShader =
        "varying float lanternLight;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
         vec3 p = abs(position) - vec3(2.32, 2.81, 3.60);
         vec3 q = abs(position) - vec3(5.47, 2.81, 2.55);
         lanternLight = 3.55 / (.85 + dot(p,p)) + 3.1 / (.85 + dot(q,q));`,
        );
      shader.fragmentShader =
        "uniform float night; varying float lanternLight;\n" +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          vec4 patina = texture2D(map, vMapUv);
          float kind = vColor.a;
          float grain = kind < .5 ? patina.r : kind < 1.5 ? patina.g :
            kind < 2.5 ? patina.b : kind < 3.5 ? patina.a : .78 + .24 * patina.b;
          diffuseColor.rgb *= grain;`,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `
          float warm = .075 + night * lanternLight;
          totalEmissiveRadiance += diffuseColor.rgb * warm * vec3(1., .5, .19);
          if (kind > 3.5)
            totalEmissiveRadiance += vec3(1., .144, .017) * diffuseColor.r * (.36 + night * 3.75);`,
          );
    };
    const body = new T.Mesh(geometry, mat);
    body.castShadow = body.receiveShadow = true;
    return body;
  }
}

// Local +Z is the outside of a bay. The same frame is used on the two
// long sides and rotated a quarter turn for the two gabled ends.
function frame(i: number) {
  const x = [0, 1, 0, -1][i],
    z = [1, 0, -1, 0][i];
  return (u: number, y: number, d: number) => v(u * z + d * x, y, d * z - u * x);
}

const half = 6.46,
  deep = 4.37,
  hip = 2.28,
  gable = half - hip,
  breakZ = deep - hip;
const rise = (d: number) => 3.75 + 0.198 * d + 0.083 * d * d;
const sweep = (u: number, span: number) => 0.84 * Math.max(0, (Math.abs(u) - span + hip) / hip) ** 2;

// Both hip surfaces meet along a 45-degree seam. The upper front and back
// continue on the same parabola, leaving a real vertical gable at each end.
function roof(hall: Hall) {
  const fine = hall.detailed;
  for (let i = 0; i < 4; i++) {
    const p = frame(i),
      front = i % 2 === 0;
    const span = front ? half : deep,
      run = front ? deep : half;
    const point = (u: number, d: number, y = 0) => p(u, rise(d) + sweep(u, span) + y, run - d);
    const interval = fine ? 0.19 : 0.57;
    const rows = fine ? 5 : 3;
    function panel(upper: boolean) {
      const extent = upper ? gable : span;
      const count = Math.ceil((2 * extent) / interval - 1e-6);
      const start = upper ? hip : 0;
      const end = (u: number) => (upper ? deep : Math.max(0, Math.min(hip, span - Math.abs(u))));
      for (let k = 0; k < count; k++) {
        const left = extent * ((2 * k) / count - 1);
        const right = extent * ((2 * (k + 1)) / count - 1);
        const mid = (left + right) / 2;
        const profile = fine
          ? [
              [left, 0.006],
              [mid - 0.046, 0.022],
              [mid, 0.076],
              [mid + 0.046, 0.022],
              [right, 0.006],
            ]
          : [
              [left, 0],
              [right, 0],
            ];
        for (let j = 0; j < rows; j++) {
          const at = (u: number, r: number) => start + ((end(u) - start) * r) / rows;
          for (let n = 1; n < profile.length; n++) {
            const [u, dy] = profile[n - 1],
              [w, h] = profile[n];
            const lo = point(u, at(u, j), dy),
              hi = point(w, at(w, j), h);
            const a = point(u, at(u, j + 1), dy),
              b = point(w, at(w, j + 1), h);
            const tex: UV = [(n - 1) / 4, at(mid, j) / 0.245, n / 4, at(mid, j + 1) / 0.245];
            if (end(u) - start < 1e-5) hall.face(lo, hi, b, lo, tile, clay, tex);
            else if (end(w) - start < 1e-5) hall.face(lo, hi, a, lo, tile, clay, tex);
            else hall.face(lo, hi, b, a, n === 1 || n === 4 ? ash : tile, clay, tex);
          }
          if (!fine) continue;
          const x = point(left, at(left, j), -0.115),
            y = point(right, at(right, j), -0.115);
          const a = point(left, at(left, j + 1), -0.115),
            b = point(right, at(right, j + 1), -0.115);
          if (end(left) - start < 1e-5) hall.face(x, y, b, x, mahogany);
          else if (end(right) - start < 1e-5) hall.face(x, y, a, x, mahogany);
          else hall.face(x, y, b, a, mahogany);
          if (k % 2 === 1 && j % 2 === 0)
            hall.beam(
              point(mid, at(mid, j), -0.154),
              point(mid, at(mid, Math.min(rows, j + 2)), -0.154),
              0.084,
              0.105,
              red,
            );
        }
        if (upper) continue;
        const a = point(left, 0, -0.074),
          b = point(right, 0, -0.074);
        hall.beam(a, b, 0.155, 0.19, ash, stone);
        if (fine) {
          const cap = point(mid, -0.091, 0.034);
          hall.roundel(cap, p(1, 0, 0), 0.065, 0x96968a);
          const lip = lifted(cap, -0.105);
          const end = lip.clone().add(p(-0.087, 0, 0));
          hall.face(end, lip.clone().add(p(0.087, 0, 0)), lifted(lip, -0.099), end, tile, stone);
          hall.beam(lifted(a, -0.126), lifted(b, -0.126), 0.112, 0.072, lacquer);
        }
      }
    }
    panel(false);
    if (front) panel(true);

    // Chalk fillet between the grey ridge tiles; extend the corner beyond the
    // gutter, turning the last two courses up to a narrow, swept tip.
    const ridge = (a: T.Vector3, b: T.Vector3, w: number) => {
      hall.beam(a, b, w, w * 0.89, ash, stone);
      if (!fine) return;
      hall.beam(lifted(a, w * 0.15), lifted(b, w * 0.15), w + 0.017, 0.037, trim, stone);
      hall.beam(lifted(a, w * 0.57), lifted(b, w * 0.57), w * 0.68, w * 0.45, tile, stone);
    };
    for (let k = 0; k < 9; k++) {
      const pt = (n: number) => {
        const d = hip - (n * hip) / 8;
        return point(span - d, d, 0.087 + (n > 8 ? 0.14 : 0));
      };
      ridge(pt(k), pt(k + 1), k === 8 ? 0.145 : 0.209);
    }
    if (front) {
      for (const side of sides) {
        for (let k = 0; k < 8; k++) {
          const pt = (n: number) => point(side * gable, hip + (breakZ * n) / 8, 0.083);
          ridge(pt(k), pt(k + 1), 0.215);
          if (fine) hall.beam(lifted(pt(k), -0.226), lifted(pt(k + 1), -0.226), 0.164, 0.27, lacquer);
        }
      }
    } else {
      const x = gable - 0.12;
      const floor = rise(hip) - 0.17;
      for (let j = -8; j < 8; j++) {
        const u = (breakZ * j) / 8,
          w = (breakZ * (j + 1)) / 8;
        hall.face(
          p(u, floor, x),
          p(w, floor, x),
          p(w, rise(deep - Math.abs(w)) - 0.09, x),
          p(u, rise(deep - Math.abs(u)) - 0.09, x),
          0xdbd6c3,
          stone,
        );
      }
      hall.beam(p(-breakZ, floor, x), p(breakZ, floor, x), 0.2, 0.23, lacquer);
      if (fine) {
        hall.roundel(p(0, floor + 0.615, x + 0.018), p(1, 0, 0), 0.344, 0x504c3c);
        for (const side of sides) {
          hall.beam(
            p(side * 1.61, floor, x + 0.04),
            p(side * 0.58, floor + 1.045, x + 0.04),
            0.084,
            0.089,
            red,
          );
          hall.beam(
            p(side * 0.52, floor, x + 0.04),
            p(side * 0.52, floor + 1.207, x + 0.04),
            0.11,
            0.108,
            lacquer,
          );
        }
      }
    }
  }
  for (const side of sides) {
    const crest = (k: number) => v(side * k * 0.449, rise(deep) + 0.142 + 0.21 * (k / 10) ** 5, 0);
    for (let j = 0; j < 10; j++) {
      const a = crest(j),
        b = crest(j + 1);
      hall.beam(a, b, 0.29, 0.33, ash, stone);
      if (!fine) continue;
      hall.beam(lifted(a, 0.175), lifted(b, 0.175), 0.338, 0.092, tile, stone);
      hall.beam(lifted(a, 0.087), lifted(b, 0.087), 0.302, 0.048, trim, stone);
    }
    const p = crest(10);
    hall.beam(lifted(p, 0.045), p.clone().add(v(side * 0.18, 0.474, 0)), 0.24, 0.196, tile, stone);
    hall.beam(
      p.clone().add(v(side * 0.18, 0.45, 0)),
      p.clone().add(v(side * 0.065, 0.681, 0)),
      0.146,
      0.114,
      ash,
      stone,
    );
  }
}

type Bay = ReturnType<typeof frame>;

// A row of interlocking lozenges with a narrow rail at either edge. All
// openings really are open when viewed from the seats or across the water.
function fret(
  h: Hall,
  p: Bay,
  left: number,
  right: number,
  y: number,
  z: number,
  height: number,
  count: number,
) {
  const step = (right - left) / count;
  for (const sign of sides)
    h.beam(p(left, y + (height * sign) / 2, z), p(right, y + (height * sign) / 2, z), 0.074, 0.057, red);
  for (let k = 0; k < count; k++) {
    const x = left + k * step;
    for (const sign of sides) {
      const a = p(x + step * 0.5, y + (height * sign) / 2, z);
      h.beam(p(x, y, z), a, 0.038, 0.036, lacquer);
      h.beam(a, p(x + step, y, z), 0.038, 0.036, lacquer);
    }
    if (k % 2 === 0) h.roundel(p(x + step, y, z + 0.021), p(1, 0, 0), 0.041, gold);
  }
}

function porch(h: Hall, p: Bay, side: number) {
  const post = 2.5 * side;
  // Two cypress slats and a curved, inclined back on the waterside benches.
  for (const z of [2.736, 2.95]) h.beam(p(post, 0.46, z), p(2 * post, 0.46, z), 0.201, 0.09, red);
  for (const x of [2.83, 4.67]) {
    h.beam(p(side * x, 0, 2.81), p(side * x, 0.44, 2.81), 0.115, 0.135, mahogany);
    h.beam(p(side * x, 0.389, 2.625), p(side * x, 0.389, 3.025), 0.135, 0.092, mahogany);
  }
  h.beam(p(post, 0.271, 2.82), p(2 * post, 0.271, 2.82), 0.11, 0.077, lacquer);
  h.beam(p(post, 1.025, 3.165), p(2 * post, 1.025, 3.165), 0.121, 0.102, red);
  for (let j = 1; j <= 9; j++) {
    const x = side * (2.55 + j * 0.24);
    h.beam(p(x, 0.48, 3.008), p(x, 0.75, 3.036), 0.055, 0.057, lacquer);
    h.beam(p(x, 0.75, 3.036), p(x, 1.021, 3.17), 0.055, 0.057, red);
  }
  h.beam(p(post, 0.774, 3.058), p(2 * post, 0.774, 3.058), 0.09, 0.057, red);
}

function endScreen(h: Hall, p: Bay, sign: number) {
  const a = sign * 1.62,
    b = sign * 3,
    mid = (a + b) * 0.5;
  const z = 4.994;
  h.beam(p(a, 0, z), p(a, 3.31, z), 0.12, 0.128, lacquer);
  h.beam(p(a, 0.24, z), p(b, 0.24, z), 0.115, 0.12, mahogany);
  h.beam(p(a, 0.977, z), p(b, 0.977, z), 0.142, 0.12, red);
  for (let j = 1; j < 6; j++) {
    const x = a + ((b - a) * j) / 6;
    h.beam(p(x, 0.26, z), p(x, 0.95, z), 0.054, 0.059, lacquer);
  }
  // Octagonal open light framed by pierced spandrels, at seated eye height.
  const y = 1.89;
  const ring = (angle: number, r: number) => p(mid + Math.cos(angle) * r, y + Math.sin(angle) * r, z);
  for (let j = 0; j < 8; j++) {
    const a = (tau * (j + 0.5)) / 8,
      b = a + tau / 8;
    h.beam(ring(a, 0.537), ring(b, 0.537), 0.075, 0.066, red);
    h.beam(ring(a, 0.49), ring(b, 0.49), 0.059, 0.022, gold);
    const x = mid + 0.615 * Math.sign(Math.cos(a));
    const top = y + Math.sign(Math.sin(a)) * 0.66;
    h.beam(ring(a, 0.54), p(x, top, z), 0.042, 0.04, lacquer);
  }
  for (const side of sides) {
    fret(h, p, a, b, y + side * 0.72, z, 0.23, 4);
    const x = mid + side * 0.5;
    h.beam(p(x, y - 0.61, z), p(x, y + 0.61, z), 0.045, 0.047, lacquer);
  }
}

function structure(h: Hall) {
  const fine = h.detailed;
  for (const x of [-5, -2.5, 2.5, 5]) {
    for (const z of [-3, 3]) {
      const p = v(x, 0, z);
      if (fine) {
        h.turn(
          p,
          16,
          [
            [0, 0.249],
            [0.055, 0.249],
            [0.087, 0.216],
            [0.119, 0.234],
            [0.178, 0.224],
            [0.212, 0.179],
            [0.247, 0.185],
            [0.258, 0.166],
          ],
          0xc4bcac,
          stone,
        );
        h.turn(
          p,
          20,
          [
            [0.253, 0.174],
            [0.284, 0.185],
            [0.318, 0.172],
            [0.387, 0.167],
            [0.4, 0.164],
          ],
          ink,
        );
        h.turn(
          p,
          20,
          [
            [0.383, 0.17],
            [0.404, 0.17],
          ],
          0xb4823e,
        );
      }
      h.turn(
        p,
        fine ? 20 : 8,
        [
          [fine ? 0.4 : 0, 0.166],
          [1.85, 0.158],
          [3.51, 0.146],
        ],
        lacquer,
      );
      if (fine) {
        h.turn(
          p,
          16,
          [
            [3.035, 0.157],
            [3.059, 0.163],
            [3.092, 0.157],
          ],
          gold,
        );
        h.beam(v(x - 0.192, 3.483, z), v(x + 0.192, 3.483, z), 0.382, 0.178, red);
        h.beam(v(x - 0.465, 3.57, z), v(x + 0.465, 3.57, z), 0.198, 0.121, jade);
        h.beam(v(x, 3.697, z - 0.493), v(x, 3.697, z + 0.493), 0.216, 0.129, red);
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const p = frame(i),
      front = i % 2 === 0;
    const span = front ? 5 : 3,
      z = front ? 3 : 5;
    h.beam(p(-span - 0.19, 3.337, z), p(span + 0.19, 3.337, z), 0.259, 0.317, red);
    h.beam(p(-span - 0.34, 3.896, z), p(span + 0.34, 3.896, z), 0.228, 0.207, mahogany);
    if (!fine) continue;
    // Painted beam faces, edged with fine gold stringing on both sides.
    for (const side of sides) {
      const u = z + 0.138 * side;
      h.beam(p(-span, 3.333, u), p(span, 3.333, u), 0.023, 0.224, blue);
      for (const y of [3.232, 3.434])
        h.beam(p(-span, y, u + side * 0.016), p(span, y, u + side * 0.016), 0.021, 0.018, gold);
      const pitch = front ? 1.25 : 1;
      for (let x = -span + pitch / 2; x < span; x += pitch) {
        h.roundel(p(x, 3.33, u + side * 0.027), p(1, 0, 0), 0.083, gold);
        for (const s of sides) {
          const a = p(x + s * 0.104, 3.33, u + side * 0.018);
          const b = p(x + s * 0.32, 3.39, u + side * 0.018);
          h.beam(a, b, 0.013, 0.028, 0x75a58c);
          h.beam(b, p(x + s * 0.48, 3.33, u + side * 0.018), 0.013, 0.028, 0x75a58c);
        }
      }
      if (front) porch(h, p, side);
      else endScreen(h, p, side);
    }
    for (const x of front ? [-5, -2.5, 2.5, 5] : [-3, 3]) {
      for (const s of sides) {
        if (Math.abs(x + s * 0.2) > span) continue;
        const scroll = (t: number) => p(x + s * (0.096 + 0.826 * t), 2.524 + 0.625 * (1 - (1 - t) ** 2), z);
        for (let j = 0; j < 5; j++) h.beam(scroll(j / 5), scroll((j + 1) / 5), 0.108, 0.086, red);
        h.beam(p(x + s * 0.18, 2.64, z), p(x + s * 0.18, 3.16, z), 0.092, 0.098, mahogany);
        h.beam(p(x + s * 0.355, 2.85, z), p(x + s * 0.355, 3.16, z), 0.083, 0.056, red);
        h.roundel(p(x + s * 0.26, 3.01, z + 0.044), p(1, 0, 0), 0.072, gold);
      }
    }
    if (front) {
      fret(h, p, -4.92, -2.57, 2.984, z, 0.341, 6);
      fret(h, p, 2.57, 4.92, 2.984, z, 0.341, 6);
    } else fret(h, p, -2.96, 2.96, 3.008, z, 0.302, 14);
  }
  if (!fine) return;
  // Open timber roof frame: tie beams, king posts, sloping braces and purlins.
  for (const x of [-2.5, 2.5]) {
    h.beam(v(x, 3.715, -3.51), v(x, 3.715, 3.51), 0.238, 0.253, lacquer);
    h.beam(v(x, 4.56, -1.95), v(x, 4.56, 1.95), 0.186, 0.21, red);
    h.beam(v(x, 4.6, 0), v(x, 5.994, 0), 0.218, 0.199, red);
    for (const s of sides) {
      h.beam(v(x, 3.76, s * 1.77), v(x, 4.72, s * 1.77), 0.162, 0.154, red);
      h.beam(v(x, 3.76, s * 2.83), v(x, 4.56, s * 1.73), 0.133, 0.174, red);
      h.beam(v(x, 4.57, s * 1.7), v(x, 5.79, 0), 0.159, 0.15, lacquer);
    }
  }
  for (const z of [-2.06, -1.14, 0, 1.14, 2.06]) {
    const height = rise(deep - Math.abs(z)) - 0.276;
    h.beam(v(-4.13, height, z), v(4.13, height, z), 0.165, 0.167, lacquer);
  }
}

function lanterns(h: Hall) {
  for (const p of lamps) {
    const n = h.detailed ? 28 : 12;
    const profile: Profile[] = h.detailed
      ? [
          [-0.281, 0.102],
          [-0.247, 0.15],
          [-0.167, 0.213],
          [-0.091, 0.235],
          [0, 0.244],
          [0.091, 0.235],
          [0.167, 0.213],
          [0.247, 0.15],
          [0.281, 0.102],
        ]
      : [
          [-0.278, 0.12],
          [0, 0.248],
          [0.278, 0.12],
        ];
    h.turn(p, n, profile, 0xf34517, silk);
    if (!h.detailed) continue;
    h.turn(
      p,
      10,
      [
        [0.312, 0.018],
        [1.169, 0.015],
      ],
      mahogany,
    );
    h.turn(
      p,
      12,
      [
        [-0.575, 0.034],
        [-0.438, 0.012],
        [-0.399, 0.037],
        [-0.356, 0.023],
      ],
      red,
    );
    h.turn(
      p,
      12,
      [
        [-0.408, 0.017],
        [-0.374, 0.042],
        [-0.347, 0.036],
        [-0.33, 0.071],
      ],
      gold,
    );
    for (const s of sides) {
      h.turn(
        p,
        16,
        [
          [s * 0.264, 0.129],
          [s * 0.286, 0.13],
          [s * 0.302, 0.109],
          [s * 0.333, 0.103],
          [s * 0.346, 0.013],
        ],
        0xbd8434,
      );
      h.turn(
        p,
        16,
        [
          [s * 0.307, 0.11],
          [s * 0.326, 0.108],
        ],
        mahogany,
      );
      h.turn(
        p,
        28,
        [
          [s * 0.186, 0.203],
          [s * 0.205, 0.189],
        ],
        gold,
      );
    }
  }
}

function plaqueFrame(h: Hall) {
  const y = 2.969;
  h.beam(v(-1.364, y, 3.253), v(1.364, y, 3.253), 0.157, 0.929, ink);
  for (const s of sides) {
    h.beam(v(-1.387, y + 0.463 * s, 3.278), v(1.387, y + 0.463 * s, 3.278), 0.164, 0.059, mahogany);
    h.beam(v(1.37 * s, y - 0.466, 3.278), v(1.37 * s, y + 0.466, 3.278), 0.164, 0.057, mahogany);
    h.beam(v(1.125 * s, y + 0.281, 3.02), v(1.125 * s, y + 0.281, 3.29), 0.088, 0.097, ink);
  }
}

function plaque(night: Night) {
  const canvas = document.createElement("canvas");
  canvas.width = 1152;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  const lacquer = ctx.createLinearGradient(0, 0, 0, 384);
  lacquer.addColorStop(0, "#282621");
  lacquer.addColorStop(0.63, "#121714");
  lacquer.addColorStop(1, "#22211c");
  ctx.fillStyle = lacquer;
  ctx.fillRect(0, 0, 1152, 384);
  const leaf = ctx.createLinearGradient(0, 57, 0, 333);
  leaf.addColorStop(0, "#da9b3d");
  leaf.addColorStop(0.27, "#fff2ad");
  leaf.addColorStop(0.54, "#fbce69");
  leaf.addColorStop(1, "#da943c");
  ctx.strokeStyle = leaf;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 1140, 372);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(19, 19, 1114, 346);
  for (const x of sides)
    for (const z of sides) {
      ctx.save();
      ctx.translate(x < 0 ? 1152 : 0, z < 0 ? 384 : 0);
      ctx.scale(x, z);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(144, 20);
      for (const [u, w] of [
        [144, 41],
        [64, 41],
        [64, 88],
        [92, 88],
        [92, 65],
        [41, 65],
        [41, 124],
        [19, 124],
      ])
        ctx.lineTo(u, w);
      ctx.stroke();
      ctx.restore();
    }
  ctx.font = 'bold 263px "Kaiti SC","STKaiti","KaiTi","Noto Serif CJK SC","Songti SC",serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "black";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = leaf;
  ["听", "荷", "轩"].forEach((char, i) => ctx.fillText(char, 267 + 309 * i, 198));
  const rand = randomSource(198);
  const image = ctx.getImageData(0, 0, 1152, 384);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = (rand() - 0.5) * 19 + (rand() < 0.018 ? -48 : 0);
    for (let k = 0; k < 3; k++) image.data[i + k] += value;
  }
  ctx.putImageData(image, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new T.MeshLambertMaterial({ map });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .85, .52) * (.44 + 1.26 * night);",
      );
  };
  const sign = new T.Mesh(new T.PlaneGeometry(2.674, 0.875), mat);
  sign.position.set(0, 2.969, 3.344);
  sign.receiveShadow = true;
  return sign;
}

export function createLotusHall(night: Night): T.Group {
  const map = finishes();
  const lod = new T.LOD();
  for (const fine of [true, false]) {
    const h = new Hall(fine);
    roof(h);
    structure(h);
    lanterns(h);
    plaqueFrame(h);
    const level = h.mesh(night, map);
    level.visible = fine;
    lod.addLevel(level, fine ? 0 : 117, 0.12);
  }
  return new T.Group().add(lod, plaque(night));
}
