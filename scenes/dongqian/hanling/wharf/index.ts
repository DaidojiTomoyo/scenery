import * as T from "three";
import { Joinery, between, lift, point, tau } from "@/models/joinery";
import { timber } from "@/models/materials/timber";
import type { Point } from "../../config/layout";
import { level, offset, segment, ways } from "../../config/survey";
import { passengerLaunch, ring } from "./ferry";

const metal = 0x424849,
  rubber = 0x232226,
  lamp = 0xffdc93;

// OSM 974950583 is a centreline. Cut its 2.3 m-wide gangway into the two
// adjoining edges of the pontoon so there is no overlapping deck at the join.
function smallLanding(): Point[] {
  const pier = ways[974950582];
  const [land, join] = ways[974950583];
  const { ux, uz } = segment(join, land);
  const side = (i: number) => {
    const { dx, dz } = segment(join, pier[i]);
    return offset(join, pier[i], 1.15 / Math.abs(ux * dz - uz * dx));
  };
  const end = (sign: number): Point => [land[0] - uz * sign * 1.15, land[1] + ux * sign * 1.15];
  return [pier[0], side(0), end(1), end(-1), side(2), ...pier.slice(2)];
}

function umbrella(m: Joinery, base: T.Vector3) {
  const hub = lift(base, 2.79);
  m.pole(base, hub, 0.04, metal, 8);
  const rim = (i: number, h: number) => {
    const a = (i * tau) / 10;
    return point(hub.x + 1.51 * Math.sin(a), hub.y - h, hub.z + 1.51 * Math.cos(a));
  };
  for (let j = 0; j < 10; j++) {
    const a = rim(j, 0.48),
      b = rim(j + 1, 0.48);
    m.face(hub, a, b, hub, j % 2 ? 0x235aa1 : 0x16417d);
    m.face(a, b, rim(j + 1, 0.582), rim(j, 0.582), 0x173b79);
    m.pole(lift(hub, -0.052), a, 0.014, 0xcbd4c8, 4);
    m.pole(lift(hub, -0.719), between(hub, a, 0.43), 0.015, metal, 4);
  }
  m.pole(hub, lift(hub, 0.106), 0.068, metal, 6);
}

function sign(m: Joinery, base: T.Vector3, tangent: T.Vector3) {
  const p = (u: number, h: number) => lift(base, h).addScaledVector(tangent, u);
  for (const side of [-1, 1]) m.beam(p(side * 1.1, 0), p(side * 1.1, 1.57), 0.08, metal);
  m.beam(p(-1.33, 0.959), p(1.33, 0.959), 0.086, 0x815331);
  m.beam(p(-1.33, 1.594), p(1.33, 1.594), 0.086, 0x815331);
  m.face(p(-1.3, 0.96), p(1.3, 0.96), p(1.3, 1.59), p(-1.3, 1.59), 0x153445);
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#15374a";
  ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = "#bda372";
  ctx.lineWidth = 3;
  ctx.strokeRect(9, 9, 750, 174);
  ctx.fillStyle = "#fdf2d9";
  ctx.font = 'bold 117px "Songti SC", SimSun, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  [..."韩岭码头"].forEach((letter, i) => ctx.fillText(letter, 155 + i * 152, 100));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const label = new T.Mesh(new T.PlaneGeometry(2.6, 0.603), new T.MeshLambertMaterial({ map }));
  const inward = point(tangent.z, 0, -tangent.x);
  label.position.copy(p(0, 1.27)).addScaledVector(inward, 0.049);
  label.rotation.y = Math.atan2(inward.x, inward.z);
  return label;
}

export function createWharf(night: { value: number }, planks?: T.Material): T.Object3D {
  const root = new T.Group();
  root.name = "韩岭码头";
  const m = new Joinery(night, (_p, hex) => (hex === lamp ? 2.6 : 0));
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const main = ways[974951057];
  const launch = passengerLaunch(night);
  launch.updateMatrix();
  const fenders: T.Matrix4[] = [];
  const centre = point(-430, 0, 3130);
  // Keep all three shore entrances open. Bollards, lights and parasol shafts
  // stay in a narrow strip beyond the pedestrian clearance on the rim.
  function platform(points: Point[], large: boolean) {
    const contour = points.map(([x, z]) => new T.Vector2(x, z));
    const k = vertices.length / 3;
    const axis = segment(points[large ? 16 : 1], points[large ? 17 : 2]);
    for (const [x, z] of points) {
      vertices.push(x, level, z);
      const a = x - points[0][0],
        b = z - points[0][1];
      uv.push((a * axis.ux + b * axis.uz) / 3.65, (b * axis.ux - a * axis.uz) / 1.79);
    }
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(contour, [])) indices.push(k + a, k + c, k + b);
    points.forEach((pt, i) => {
      const s = segment(pt, points[(i + 1) % points.length]);
      const tangent = point(s.ux, 0, s.uz);
      const out = point(-s.uz, 0, s.ux);
      const edge = (t: number, h = 0, d = 0) =>
        point(pt[0], level + h, pt[1])
          .addScaledVector(tangent, s.length * t)
          .addScaledVector(out, d);
      const open = large ? [10, 43, 57].includes(i) : i === 2;
      if (open) return;
      m.face(edge(0), edge(1), edge(1, -0.54), edge(0, -0.54), 0x705039);
      for (const h of [-0.076, -0.37])
        m.beam(edge(0, h), edge(1, h), h < -0.2 ? 0.17 : 0.142, h < -0.2 ? rubber : 0x5f4332);
      const berth = large ? i >= 16 && i <= 32 : i >= 7 && i <= 14;
      if (berth) {
        const n = Math.max(1, Math.round(s.length / 1.62));
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n;
          const matrix = new T.Matrix4().makeRotationY(Math.atan2(-s.uz, s.ux));
          fenders.push(matrix.setPosition(edge(t, -0.31, 0.185).sub(centre)));
        }
        if (s.length > 5) {
          for (const t of [0.16, 0.84]) {
            const q = edge(t, 0, -0.15);
            m.turn(
              q,
              8,
              metal,
              [0, 0.139],
              [0.05, 0.139],
              [0.064, 0.073],
              [0.213, 0.073],
              [0.219, 0.108],
              [0.262, 0.108],
            );
            // The two facing edges run in opposite directions. Tie off at
            // the actual bollards, keeping the lines below the handrail.
            if (large && (i === 21 || i === 23)) {
              const side = i === 21 ? 1 : -1;
              const distance = (0.5 - t) * side > 0 ? 6.42 : -6.85;
              const hull = point(distance, 0.98, side * 2.54).applyMatrix4(launch.matrix);
              const mooring = lift(q, 0.135);
              const slack = lift(between(hull, mooring, 0.51), -0.185);
              m.pole(hull, slack, 0.021, 0xb79666, 5);
              m.pole(slack, mooring, 0.021, 0xb79666, 5);
            }
          }
        }
      } else {
        const n = Math.max(1, Math.ceil(s.length / 2.25));
        for (let j = 0; j <= n; j++) {
          const base = edge(j / n, -0.07, -0.072);
          m.pole(base, lift(base, 1.02), 0.042, metal, 6);
        }
        for (const h of [0.29, 0.6, 0.926])
          m.beam(edge(0, h, -0.072), edge(1, h, -0.072), h > 0.9 ? 0.078 : 0.031, h > 0.9 ? 0x946546 : metal);
      }
      const piles = Math.max(1, Math.round(s.length / 4.4));
      for (let j = 0; j < piles; j++) {
        const base = edge(j / piles, -1.52, -0.18);
        m.pole(base, lift(base, 1.22), 0.143, 0x47433b, 7);
      }
      if (large && [14, 18, 21, 25, 32, 42, 50].includes(i)) {
        const base = edge(0.5, 0, -0.115);
        m.pole(base, lift(base, 1.31), 0.062, metal, 8);
        m.turn(lift(base, 1.29), 8, lamp, [0, 0.088], [0.209, 0.088]);
        m.turn(lift(base, 1.487), 8, metal, [0, 0.12], [0.038, 0.12], [0.085, 0.034]);
      }
      if (large && i === 16) {
        for (const t of [0.24, 0.56, 0.86]) umbrella(m, edge(t, 0, -0.16));
      }
      if (large && i === 15) {
        const label = sign(m, edge(0.164, 0, -0.117), tangent);
        if (label) root.add(label);
      }
      if (large && [11, 34, 37].includes(i)) ring(m, edge(0.5, 0.53, -0.174), tangent, true);
    });
  }
  platform(main, true);
  platform(smallLanding(), false);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material =
    planks ?? new T.MeshLambertMaterial({ map: typeof document === "undefined" ? null : timber(true) });
  const surface = new T.Mesh(geometry, material);
  surface.receiveShadow = true;
  const tyre = new Joinery();
  ring(tyre, point(0, 0, 0), point(1, 0, 0));
  for (const side of [-1, 1])
    tyre.pole(point(0.179 * side, 0.16, -0.027), point(0, 0.27, -0.185), 0.016, metal, 4);
  const mesh = tyre.mesh(false);
  const bumpers = new T.InstancedMesh(mesh.geometry, mesh.material, fenders.length);
  fenders.forEach((matrix, i) => bumpers.setMatrixAt(i, matrix));
  bumpers.receiveShadow = true;
  const lod = new T.LOD().addLevel(bumpers, 0).addLevel(new T.Group(), 285, 0.08);
  lod.position.copy(centre);
  root.add(surface, m.mesh(), launch, lod);
  return root;
}
