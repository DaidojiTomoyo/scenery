// Coordinates in the same metre frame as the DEM. scripts/dongqian_paths.py
// retains the OSM IDs to make it possible to audit or replace a single way.
import survey from "@/public/dongqian/paths.json";
import { frame, type Point } from "./layout";

export const ways = survey.ways as unknown as Record<number, Point[]>;
export const statue = survey.nodes[10577991163] as Point;
export const pine = survey.nodes[13585331975] as Point;
export const temple = ways[1481178584];
export const compounds = survey.buildings.filter((id) => id !== 1481178584).map((id) => ways[id]);

export function offset([x, z]: Point, [u, v]: Point, t: number): Point {
  return [x + (u - x) * t, z + (v - z) * t];
}
export function bearing([x, z]: Point, [u, v]: Point) {
  return Math.atan2(x - u, z - v);
}
export function segment(a: Point, b: Point) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    length = Math.hypot(dx, dz);
  return { a, b, dx, dz, length, ux: dx / length, uz: dz / length };
}
export type Segment = ReturnType<typeof segment>;
export function along(s: Segment, x: number, z: number) {
  return Math.max(0, Math.min(s.length, (x - s.a[0]) * s.ux + (z - s.a[1]) * s.uz));
}
export function distance2(s: Segment, x: number, z: number) {
  const d = along(s, x, z);
  return (x - s.a[0] - d * s.ux) ** 2 + (z - s.a[1] - d * s.uz) ** 2;
}

const gateFront = offset(temple[0], temple[1], 0.5);
export const gateCenter = offset(temple[0], temple[3], 0.5);
export const gate = frame(gateCenter, bearing(gateFront, gateCenter));
const landing = ways[974890571];
export const pool = frame(statue, bearing(landing[0], landing[1]));
export const pavilion = pool.world(-2.2, -31);
export const westPier = offset(landing[0], landing[3], 0.5);
export const westPierEnd = offset(landing[1], landing[2], 0.5);
export const steps = { u: 7, v: 29.8, half: 3.4, tread: 1.04, riser: 0.13, count: 3 };
export const level = 0.65;
export const stepPoint = pool.world(steps.u + 2.45, steps.v + 0.85);
export const roadIds = survey.roads;
export const causewayLine = roadIds.flatMap((id, i) => ways[id].slice(i ? 1 : 0));

function crossing(id: number, name: string, rise: number, openings: number[], width: number, center: number) {
  const [a, b] = ways[id];
  return { ...segment(a, b), id, name, rise, openings, width, center };
}
// The OSM spans include the approach grades. The openings are the shorter
// visible waterways. Profiles and waterway spans are estimated from site photographs.
export const bridges = [
  crossing(974890575, "影月桥", 4.25, [6.3, 8.5, 12.4, 8.5, 6.3], 7.2, 26),
  crossing(974890573, "锁岚桥", 1.25, [8.4], 6.5, 20.5),
  crossing(974886695, "二灵桥", 3.35, [8.9], 6.55, 54),
];
export type Crossing = (typeof bridges)[number];
export function deckHeight(bridge: Crossing, metres: number) {
  const t =
    metres <= bridge.center
      ? metres / bridge.center
      : (bridge.length - metres) / (bridge.length - bridge.center);
  return level + bridge.rise * Math.sin(Math.PI * 0.5 * t) ** 2;
}

function westernBank(): Point[] {
  // The two mapped lakeside walks bound the fill west of Yingyue.
  const axis = segment(ways[974890576][0], ways[974890575][0]);
  const project = (p: Point) => {
    const t = along(axis, ...p);
    return [t, (p[1] - axis.a[1]) * axis.ux - (p[0] - axis.a[0]) * axis.uz] as Point;
  };
  const banks = [...ways[1195613300], ...ways[1195613302]].map(project);
  const side = (sign: number) => {
    const edge: Point[] = [];
    for (let i = 0; i <= 38; i++) {
      const t = (axis.length * i) / 38;
      const r = Math.max(
        i < 6 ? 11 : 16,
        ...banks.filter(([d]) => Math.abs(d - t) < 21).map(([, v]) => sign * v + 3.1),
      );
      const width = sign * (i >= 37 ? (i === 38 ? 6 : 14) : r);
      edge.push([axis.a[0] + axis.ux * t - axis.uz * width, axis.a[1] + axis.uz * t + axis.ux * width]);
    }
    return edge;
  };
  return side(1).concat(side(-1).reverse());
}

export const islands: Point[][] = [
  westernBank(),
  ways[974935543],
  ways[974895610],
  [
    [209, 142],
    [222, 125],
    [261, 149],
    [265, 178],
    [246, 180],
  ],
];
export function perimeter(points: Point[]) {
  return points.map((p, i) => segment(p, points[(i + 1) % points.length]));
}
export const islandsEdges = islands.map(perimeter);
export const pond = ways[1481178599];
export const docks = [ways[974891859], ways[974890572]].map(perimeter);

export function onDock(x: number, z: number, clearance: number) {
  return docks.some(
    (ring) => insideRing(ring, x, z) && ring.every((s) => distance2(s, x, z) >= clearance ** 2),
  );
}
export function insideRing(edges: Segment[], x: number, z: number, margin = 0) {
  let inside = false;
  for (const edge of edges) {
    if (margin && distance2(edge, x, z) < margin * margin) return true;
    const { a, b, dx, dz } = edge;
    if (a[1] > z !== b[1] > z && x < a[0] + (dx * (z - a[1])) / dz) inside = !inside;
  }
  return inside;
}
