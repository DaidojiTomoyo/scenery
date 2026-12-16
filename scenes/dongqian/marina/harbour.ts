import * as T from "three";
import { between, Joinery, lift, point } from "@/models/joinery";
import { randomSource } from "@/shared/random";
import { lighthouse } from "../config/harbour";
import type { Point } from "../config/layout";
import { level, offset, segment, ways } from "../config/survey";
import type { ShoreMaterials } from "../shore";
import { yacht } from "./yacht";

// Occupancy and finger width are estimates. The main pontoon outline and
// the centre lines of all 39 fingers come from the mapped marina.
const occupied = [
  295, 296, 298, 301, 303, 305, 307, 309, 311, 314, 317, 318, 320, 323, 325, 326, 329, 330, 331,
];
const halfWidth = 0.56;

// Large split stones slope into the lake outside the retaining wall. Each
// crown is tilted independently; the submerged skirt is deliberately dark.
function revetment(m: Joinery, outline: T.Vector3[], tower: T.Vector3) {
  const rand = randomSource(8361);
  const tones = [0x978f7f, 0x706c66, 0x827e77, 0x777369, 0x9a9183, 0x807363];
  function stone(c: T.Vector3, r: number) {
    const color = tones[Math.floor(rand() * tones.length)];
    const angle = rand() * Math.PI * 2;
    const slope = rand() * 0.3 - 0.15;
    const count = rand() > 0.55 ? 5 : 6;
    const crown = c.clone().add(point(r * slope, r * (0.48 + 0.29 * rand()), 0));
    const ring = Array.from({ length: count }, (_, i) => {
      const a = angle + ((i + 0.24 * rand()) * Math.PI * 2) / count;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      return [
        point(c.x + x * 0.94, -0.38, c.z + z),
        point(c.x + x, c.y + r * (0.18 + rand() * 0.17), c.z + z * 0.98),
        point(c.x + x * (0.48 + rand() * 0.38), crown.y + slope * x - 0.115 * r, c.z + z * 0.64),
      ];
    });
    for (let i = 0; i < count; i++) {
      const a = ring[i],
        b = ring[(i + 1) % count];
      m.face(a[0], b[0], b[1], a[1], 0x544f42, 0, "stone");
      m.face(a[1], b[1], b[2], a[2], color, 0, "stone");
      m.face(a[2], b[2], crown, a[2], color, 0, "stone");
    }
  }

  for (let i = 1; i < outline.length; i++) {
    const a = outline[i - 1],
      b = outline[i];
    const edge = b.clone().sub(a);
    const length = edge.length();
    const outward = point(edge.z, 0, -edge.x).normalize();
    const at = (u: number, d: number, h: number) =>
      a.clone().addScaledVector(edge, u).addScaledVector(outward, d).setY(h);
    m.face(a, b, lift(b, -1.1), lift(a, -1.1), 0x69675d, 0, "stone");
    const courses = Math.ceil(length / 1.73);
    for (let j = 0; j < courses; j++) {
      const t = j / courses,
        n = (j + 0.993) / courses;
      if (at((t + n) * 0.5, 0, level).distanceTo(tower) < 5.6) continue;
      const color = j % 3 === 0 ? 0xb7af9f : 0xaba79b;
      const u = at(t, 0.088, level + 0.059),
        v = at(n, 0.088, level + 0.059);
      m.face(u, v, at(n, -0.213, level + 0.059), at(t, -0.213, level + 0.059), color, 0, "stone");
      m.face(u, v, lift(v, -0.243), lift(u, -0.243), color, 0, "stone");
      m.face(
        at(t, -0.213, level),
        at(n, -0.213, level),
        at(n, -0.213, level + 0.059),
        at(t, -0.213, level + 0.059),
        0x777468,
        0,
        "stone",
      );
    }
    const exposed = i >= 9 && i <= 15;
    for (let d = 0.1; d < length; ) {
      const size = 0.39 + 0.35 * rand();
      const c = at(d / length, 0.29 + 0.21 * rand(), 0.036 + 0.09 * rand());
      if (c.distanceTo(tower) > 4.91) stone(c, size);
      if (exposed) stone(at(d / length, 1.03 + rand() * 0.38, -0.126), size * 0.89);
      d += size * (0.96 + 0.57 * rand());
    }
  }
  for (let i = 0; i < 35; i++) {
    const a = i * 0.18,
      r = 5.17 + 0.36 * rand();
    stone(point(tower.x + Math.cos(a) * r, 0.017, tower.z + Math.sin(a) * r), 0.46 + rand() * 0.29);
  }
}

// Utility pedestals sit on the short fingers, clear of the promenade.
// The installer documents water, electricity and fire equipment at this
// marina (https://www.china-yaoli.com/h-nd-201.html), not individual locations.
function pedestal(m: Joinery, at: (d: number, x: number, h: number) => T.Vector3, fire: boolean) {
  const paint = fire ? 0xb33527 : 0xe7e7da;
  const band = (bottom: number, top: number, r: number, color: number) => {
    const rim = (y: number) => [at(-r, -r, y), at(r, -r, y), at(r, r, y), at(-r, r, y)];
    const lo = rim(bottom),
      hi = rim(top);
    for (let i = 0; i < 4; i++) m.face(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i], color);
    m.face(hi[0], hi[1], hi[2], hi[3], color);
  };
  band(0, 0.11, 0.19, 0x43484b);
  band(0.11, 0.87, 0.151, paint);
  band(0.87, 0.936, 0.169, fire ? 0x862820 : 0x2b5f8a);
  for (const s of [-1, 1]) {
    if (fire) {
      m.beam(at(-0.108, s * 0.162, 0.16), at(-0.108, s * 0.162, 0.79), 0.022, 0x751f18);
      m.beam(at(0.085, s * 0.177, 0.43), at(0.085, s * 0.177, 0.54), 0.042, 0xc8c4b6);
    } else {
      m.pole(at(0, s * 0.14, 0.677), at(0, s * 0.206, 0.677), 0.077, 0x30537a, 8);
      m.beam(at(0, s * 0.14, 0.37), at(0, s * 0.25, 0.37), 0.051, 0x979c98);
      m.beam(at(0, s * 0.25, 0.37), at(0, s * 0.25, 0.293), 0.052, 0xa5a299);
    }
  }
}

export function createHarbour(mat: ShoreMaterials): T.Group {
  const pier = ways[974908335];
  // Keep the vertex positions and UVs local, especially at the angled joints.
  const [cx, cz] = offset(pier[0], pier[48], 0.5);
  const frame = new Joinery(),
    distant = new Joinery();
  const docks = new T.Group();
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const top = ([x, z]: Point) => point(x - cx, level, z - cz);
  const tower = top(lighthouse);

  // Each surface material stays on a single mesh so the rain pass can
  // treat the two finishes separately and reuse the other paths' textures.
  function deck(material: T.Material) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = true;
    docks.add(mesh);
    positions.length = uv.length = indices.length = 0;
  }

  function surface(ring: Point[], ux: number, uz: number, kind: "pier" | "finger" | "breakwater") {
    const base = positions.length / 3;
    const tile = kind === "breakwater" ? 4.1 : 3.3;
    const contour = ring.map((p, i) => {
      const a = top(p),
        b = top(ring[(i + 1) % ring.length]);
      // Avoid coplanar triangles where the last stones meet the beacon base.
      const beneathTower = kind === "breakwater" && a.distanceTo(tower) < 5;
      positions.push(a.x, beneathTower ? a.y - 0.006 : a.y, a.z);
      uv.push(
        (a.x * ux + a.z * uz) / tile,
        (a.z * ux - a.x * uz) / (kind === "breakwater" ? tile * 2 : tile * 0.5),
      );
      const node = new T.Vector2(a.x, a.z);
      if (kind === "finger" && i === ring.length - 1) return node;
      distant.face(a, b, lift(b, -0.89), lift(a, -0.89), kind === "breakwater" ? 0x746e65 : 0x37536b);
      if (kind === "breakwater") return node;
      // Blue float modules sit below the metal edging and rubber rail.
      frame.face(a, b, lift(b, -0.094), lift(a, -0.094), 0xb0b2ab);
      frame.face(lift(a, -0.094), lift(b, -0.094), lift(b, -0.21), lift(a, -0.21), 0x272e34);
      frame.face(lift(a, -0.21), lift(b, -0.21), lift(b, -0.87), lift(a, -0.87), 0x152c40);
      const count = Math.ceil(a.distanceTo(b) / 1.43);
      const normal = point(b.z - a.z, 0, a.x - b.x)
        .normalize()
        .multiplyScalar(0.024);
      for (let k = 0; k < count; k++) {
        const left = between(a, b, (k + 0.016) / count).add(normal);
        const right = between(a, b, (k + 0.984) / count).add(normal);
        frame.face(
          lift(left, -0.215),
          lift(right, -0.215),
          lift(right, -0.677),
          lift(left, -0.677),
          0x255e8c,
        );
      }
      return node;
    });
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(contour, []))
      indices.push(base + a, base + c, base + b);
  }

  // The survey traces a single outline. Split at the walkway joining the
  // floating pontoons to the fixed breakwater, preserving its entire footprint.
  const breakwater = pier.slice(24, 42);
  surface(breakwater, Math.SQRT1_2, Math.SQRT1_2, "breakwater");
  deck(mat.stone);
  revetment(frame, breakwater.map(top), tower);
  surface([...pier.slice(0, 25), ...pier.slice(41)], Math.SQRT1_2, -Math.SQRT1_2, "pier");
  const transforms: T.Matrix4[][] = [[], []];
  for (let id = 974908295; id <= 974908333; id++) {
    const [a, b] = ways[id];
    const { ux, uz, length } = segment(a, b);
    const p = (along: number, across: number): Point => [
      a[0] + ux * along - uz * across,
      a[1] + uz * along + ux * across,
    ];
    // Each finger starts at a vertex on the pier. Intersect its long edges
    // with the two adjacent sides so even oblique roots meet the deck flush.
    const i = pier.findIndex(([x, z]) => x === a[0] && z === a[1]);
    const root = (side: number, width = halfWidth) => {
      const next = pier[(i + side + pier.length) % pier.length];
      const { dx, dz } = segment(a, next);
      return offset(a, next, (side * width) / (ux * dz - uz * dx));
    };
    surface([root(-1), p(length, -halfWidth), p(length, halfWidth), root(1)], -uz, ux, "finger");
    if (id % 3 === 1) pedestal(frame, (d, x, h) => lift(top(p(1.49 + d, x)), h), id % 12 === 1);
    const cleat = (d: number) => lift(top(p(d, 0)), 0.092);
    for (const d of [0.84, length - 0.38]) {
      const c = cleat(d);
      frame.beam(lift(c, -0.1), c, 0.083, 0x888f91);
      frame.beam(cleat(d - 0.15), cleat(d + 0.15), 0.058, 0xc8c8be);
    }
    const slot = occupied.indexOf(id - 974908000);
    if (slot < 0) continue;
    const side = id < 974908309 || (id >= 974908315 && id % 2 === 1) ? 1 : -1;
    const scale = Math.min(1.04, (length - 0.22) / 8.03);
    // Measure from the actual deck edge below the bow, including the bend
    // at the west end where fingers are oblique to the main pontoon.
    const bow = top(root(side, halfWidth + 0.26 + 1.24 * scale));
    const centre = bow.addScaledVector(point(ux, 0, uz), 4.6 * scale).setY(0);
    // The yacht's bow is +X. Tie the bow towards the spine, sails furled.
    const matrix = new T.Matrix4().makeRotationY(Math.atan2(uz, -ux));
    matrix.scale(point(scale, scale, scale)).setPosition(centre);
    transforms[slot % 2].push(matrix);
    frame.pole(cleat(0.84), point(4.08, 0.92, 0).applyMatrix4(matrix), 0.019, 0xd2c3a2, 4);
    frame.pole(
      cleat(length - 0.38),
      point(-3.66, 0.76, side * 0.8).applyMatrix4(matrix),
      0.019,
      0xd2c3a2,
      4,
    );
  }

  deck(mat.planks);
  const details = frame.mesh(true, (_x, y) => 0.5 + 0.5 * T.MathUtils.smoothstep(y, 0.03, 0.44));
  docks.add(new T.LOD().addLevel(details, 0).addLevel(distant.mesh(false), 440, 0.08));
  const boats = new T.Group();
  for (const [i, matrices] of transforms.entries()) {
    const model = yacht(i ? 0xb64a37 : 0x244f79, true, i === 1);
    const fleet = new T.InstancedMesh(model.geometry, model.material, matrices.length);
    matrices.forEach((matrix, j) => fleet.setMatrixAt(j, matrix));
    fleet.castShadow = fleet.receiveShadow = true;
    boats.add(fleet);
  }
  const harbour = new T.Group();
  harbour.position.set(cx, 0, cz);
  harbour.add(docks, new T.LOD().addLevel(boats, 0).addLevel(new T.Group(), 780, 0.08));
  return harbour;
}
