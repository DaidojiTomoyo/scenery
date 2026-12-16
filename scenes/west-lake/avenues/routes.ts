import * as T from "three";
import { bridgeHeight } from "@/models/architecture/bridge-profile";
import { timber } from "@/models/materials/timber";
import { randomSource } from "@/shared/random";
import { paving } from "@/models/materials/paving";
import { turf } from "@/models/materials/ground";
import { startZ, type Trail } from "../config/geography";

type Row = { x: number; z: number; nx: number; nz: number; s: number; junction: boolean };
export type Span = {
  a: Row;
  b: Row;
  half: number;
  path: number;
  kind: Trail["kind"];
  yaw: number;
  length: number;
  left: boolean;
  right: boolean;
};

// Share the bisector at every corner, including the first/last point of a loop.
// Distances are accumulated in metres so texture courses continue across cells.
function sections(points: Trail["points"]) {
  const last = points.length - 1;
  const loop = points[0][0] === points[last][0] && points[0][1] === points[last][1];
  const directions = points
    .slice(1)
    .map(([x, z], i) => new T.Vector2(z - points[i][1], points[i][0] - x).normalize());
  const joins = points.map(([x, z], i) => {
    const prev = directions[i - 1] ?? directions[loop ? last - 1 : 0];
    const next = directions[i] ?? directions[loop ? 0 : last - 1];
    const m = prev
      .clone()
      .add(next)
      .multiplyScalar(1 / Math.max(0.4, 1 + prev.dot(next)));
    return { x, z, nx: m.x, nz: m.y };
  });
  const rows: Row[] = [];
  let s = 0;
  for (let i = 0; i < last; i++) {
    const a = joins[i],
      b = joins[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(len / 3);
    for (let j = 0; j < n; j++) {
      const t = j / n;
      rows.push({
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        nx: a.nx + (b.nx - a.nx) * t,
        nz: a.nz + (b.nz - a.nz) * t,
        s: s + len * t,
        junction: j === 0,
      });
    }
    s += len;
  }
  rows.push({ ...joins[last], s, junction: true });
  return rows;
}

class Surface {
  positions: number[] = [];
  colors: number[] = [];
  uv: number[] = [];
  indices: number[] = [];

  strip(a: Row, b: Row, profile: number[][], repeat: number, end = profile) {
    const start = this.positions.length / 3;
    for (const row of [a, b]) {
      for (const [offset, height, u, shade] of row === a ? profile : end) {
        this.positions.push(row.x + row.nx * offset, height, row.z + row.nz * offset);
        this.colors.push(shade, shade, shade);
        this.uv.push(u, row.s / repeat);
      }
    }
    for (let i = 0; i < profile.length - 1; i++) {
      const k = start + i,
        n = k + profile.length;
      this.indices.push(k, n, k + 1, n, n + 1, k + 1);
    }
  }

  mesh(material: T.Material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}

export function buildRoutes(trails: Trail[], group: T.Group) {
  const stoneMap = paving();
  const wood = timber(true);
  const road = new T.MeshLambertMaterial({
    map: stoneMap,
    bumpMap: stoneMap,
    bumpScale: 0.009,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pier = new T.MeshLambertMaterial({
    map: wood,
    bumpMap: wood,
    bumpScale: 0.007,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const soil = turf();
  const cells = new Map<string, Map<T.Material, Surface>>();
  const spans: Span[] = [];
  function surface(p: Row, mat: T.Material) {
    const cell = Math.floor(p.x / 680) + "," + Math.floor(p.z / 680);
    if (!cells.has(cell)) cells.set(cell, new Map());
    const layers = cells.get(cell)!;
    if (!layers.has(mat)) layers.set(mat, new Surface());
    return layers.get(mat)!;
  }
  trails.forEach(({ points, kind, width }, path) => {
    if (points.length < 2) return;
    const rows = sections(points);
    const half = width * 0.5;
    const deck = kind === "pier";
    // Sub-millimetre separation at junctions, in addition to polygon offset.
    const y = 0.65 + path * 0.00012;
    let anchor = rows[0];
    for (let i = 1; i < rows.length; i++) {
      const prev = rows[i - 1],
        b = rows[i];
      const span = {
        a: prev,
        b,
        half,
        kind,
        path,
        length: b.s - prev.s,
        yaw: Math.atan2(b.x - prev.x, b.z - prev.z),
        left: true,
        right: true,
      };
      spans.push(span);
      // Furniture needs short spans. The continuous deck only needs a new row
      // at a corner or every thirty metres on straight runs.
      if (!b.junction && b.s - anchor.s < 28) continue;
      const a = anchor;
      anchor = b;
      const pavement = surface(a, deck ? pier : road);
      if (deck) {
        pavement.strip(
          a,
          b,
          [
            [-half, 0.41, 0, 0.45],
            [-half, y, 0.04, 0.42],
            [0.87 * -half, y, 0.1, 0.93],
            [0, y, 0.5, 1.07],
            [0.87 * half, y, 0.9, 0.93],
            [half, y, 0.96, 0.42],
            [half, 0.41, 1, 0.45],
          ],
          2.4,
        );
      } else {
        pavement.strip(
          a,
          b,
          [
            [-half, 0.55, 0, 0.48],
            [-half, y, 0.01, 1],
            [half, y, 0.99, 1],
            [half, 0.55, 1, 0.48],
          ],
          10,
        );
        const land = surface(a, soil);
        for (const side of [-1, 1]) {
          const cross = [
            [half * side, 0.615, 0, 0.46],
            [(half + 0.6) * side, 0.614, 0.36, 0.89],
            [(half + 1.38) * side, 0.48, 0.8, 0.62],
            [(half + 1.96) * side, -0.18, 1, 0.31],
          ];
          land.strip(a, b, side > 0 ? cross : cross.reverse(), 3);
        }
      }
    }
  });
  for (const layers of cells.values()) {
    for (const [material, geometry] of layers) group.add(geometry.mesh(material));
  }
  // Test junctions once against the original line segments. A side opening is
  // wider than its path to keep roots, rail ends and benches clear of turns.
  const lines = trails.flatMap(({ points, width }, path) =>
    points.slice(1).map(([x, z], i) => {
      const [ax, az] = points[i];
      const dx = x - ax,
        dz = z - az;
      return { ax, az, dx, dz, lengthSq: dx * dx + dz * dz || 1, path, clear: (width / 2 + 2.2) ** 2 };
    }),
  );
  for (const span of spans) {
    const { a, b, half, path } = span;
    for (const sign of [-1, 1]) {
      const x = (a.x + b.x + (a.nx + b.nx) * sign * (half + 0.5)) * 0.5;
      const z = (a.z + b.z + (a.nz + b.nz) * sign * (half + 0.5)) * 0.5;
      const clear = !lines.some((line) => {
        if (line.path === path) return false;
        const px = x - line.ax,
          pz = z - line.az;
        const t = T.MathUtils.clamp((px * line.dx + pz * line.dz) / line.lengthSq, 0, 1);
        return (px - t * line.dx) ** 2 + (pz - t * line.dz) ** 2 < line.clear;
      });
      if (sign < 0) span.left = clear;
      else span.right = clear;
    }
  }
  return spans;
}

// A distant silhouette fills the gap between the two long sections of Su
// Causeway when the original garden, bridge and pavilion are culled.
export function distantCauseway(leaves: T.Material) {
  const group = new T.Group();
  const bank = new Surface();
  const stone = new Surface();
  const row = (z: number): Row => ({ x: 0, z: startZ + z, s: z, nx: 1, nz: 0, junction: true });
  const rng = randomSource(800);
  const trees = new T.InstancedMesh(new T.PlaneGeometry(10, 9).translate(0, 4.5, 0), leaves, 60);
  trees.count = 0;
  const obj = new T.Object3D();
  const halfWidth = (z: number) => Math.max(3.9, Math.sqrt(Math.max(0, 169 - (z + 60) ** 2)));
  function outline(i: number, bridge: boolean) {
    const width = bridge ? 2.68 : halfWidth(i);
    const deck = bridgeHeight(i - 29) + (bridge ? 0.68 : 0);
    const under = bridge ? 2.6 * Math.sqrt(Math.max(0, 1 - ((i - 29) / 5.65) ** 2)) - 0.23 : -0.24;
    return [
      [-width, under, 0, 0.46],
      [-width, deck, 0.1, 1],
      [width, deck, 0.9, 1],
      [width, under, 1, 0.46],
    ];
  }
  for (let i = -73; i < 84; i++) {
    const bridge = i >= 14 && i < 44;
    const shell = bridge ? stone : bank;
    shell.strip(row(i), row(i + 1), outline(i, bridge), 1, outline(i + 1, bridge));
    if (bridge || i % 5 !== 0) continue;
    obj.position.set((i % 10 === 0 ? 1 : -1) * (halfWidth(i) - 0.64), 0.6, startZ + i);
    obj.scale.setScalar(0.81 + rng() * 0.27);
    obj.rotation.y = rng() * Math.PI;
    for (let j = 0; j < 2; j++) {
      obj.rotation.y += Math.PI / 2;
      obj.updateMatrix();
      trees.setMatrixAt(trees.count++, obj.matrix);
    }
  }
  group.add(
    bank.mesh(new T.MeshLambertMaterial({ color: 0x6b8055, vertexColors: true })),
    stone.mesh(new T.MeshLambertMaterial({ color: 0xc4bba8, vertexColors: true })),
    trees,
  );
  return group;
}
