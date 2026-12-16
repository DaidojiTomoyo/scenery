import * as yuebo from "./yuebo";
import type { Point } from "./layout";
import {
  bridges,
  roadIds,
  deckHeight,
  distance2,
  gate,
  level,
  pine,
  pool,
  segment,
  steps,
  ways,
  westPier,
  westPierEnd,
} from "./survey";

type Surface = "road" | "walk" | "pier" | "hall";
export function path(points: Point[], width: number, surface: Surface = "walk", id?: number) {
  const bridge = bridges.find((b) => b.id === id);
  return { points, width: bridge?.width ?? width, bridge, surface, id };
}

export const mainRoute = roadIds.map((id) => path(ways[id], 5.8, "road", id));
const pier = (points: Point[]) =>
  path(
    points.map(([u, v]) => pool.world(u, v)),
    3.3,
    "pier",
  );
export const westWing = [
  westPierEnd,
  pool.world(-19.7, -26),
  pool.world(-14, -26),
  pool.world(-14, -31),
  pool.world(-7.4, -31),
];
export const eastWing = [
  [3, -31],
  [11, -31],
  [11, -20],
  [17, -20],
] as Point[];
export const westDeck = path([westPier, westPierEnd], 6.6, "pier");
export const gardenPaths = [
  path(ways[1195613300], 2.65),
  path(ways[1195613301], 2.65),
  path(ways[1195613302], 2.65),
  path(ways[1195613303], 2.5),
  path(ways[1195613304], 2.65),
  path(ways[1134677595], 2.3),
  path(ways[1134677593], 2.7),
  path(ways[1134677594], 2.45, "pier"),
  path(ways[1481178577], 2.4),
  path(ways[1481178576], 2.35),
  path(yuebo.approach, 4.5),
  path(yuebo.eastPath, 3.5),
  path(yuebo.westPath, 2.7),
  path(yuebo.gallery, 2.17),
  path([ways[1195613303][26], pine], 2.9),
  path([ways[1134677595][2], [-117.9, -61.6]], 2.45, "pier"),
  path([ways[1481178577][2], [96, -14.6]], 3.5),
  path(
    [
      [-58, -25],
      [-35, -57],
    ],
    3.4,
  ),
  path([gate.world(0, 11), [-58, -25], [-54, -32]], 4.1),
  path([gate.world(0, 10), gate.world(0, -8)], 3.05, "hall"),
  path([gate.world(0, -8), gate.world(0, -23.4)], 4.25),
  path([pool.world(-19.7, 43), westPier], 6.6),
  path(
    [
      pool.world(30, 49),
      pool.world(31, 32),
      pool.world(30, 20),
      pool.world(25, 2),
      pool.world(21, -14),
      pool.world(17, -20),
    ],
    3,
  ),
  path([pool.world(25, 2), [61, -52], [86, -37]], 2.65),
  path([pool.world(30, 36), pool.world(12, 36)], 3.5),
  path([pool.world(-26, 41), pool.world(13, 41), pool.world(22, 45)], 3.6),
  westDeck,
  path(westWing, 3.3, "pier"),
  pier(eastWing),
  path([pool.world(-7.4, -31), pool.world(3, -31)], 3.13, "hall"),
];
export const routes = [...mainRoute, ...gardenPaths];
export type Route = (typeof routes)[number];
export function routeSections(list: Route[]) {
  return list.flatMap((route) =>
    route.points.slice(1).map((p, i) => ({
      ...segment(route.points[i], p),
      route,
    })),
  );
}
export const sections = routeSections(routes);
export type Section = (typeof sections)[number];
export const bridgeSections = sections.filter((s) => s.route.bridge);
export function nearestPath(x: number, z: number, candidates = sections) {
  let best = Infinity;
  let closest: Section | undefined;
  for (const section of candidates) {
    const d = distance2(section, x, z);
    if (d < best && d < (section.route.width / 2) ** 2) {
      closest = section;
      best = d;
    }
  }
  return closest;
}
export function onRoute(x: number, z: number, margin: number, candidates = sections) {
  return candidates.some((s) => distance2(s, x, z) < (s.route.width / 2 + margin) ** 2);
}
export function roadLevel(s: Section, d: number) {
  return s.route.bridge ? deckHeight(s.route.bridge, d) : level;
}

export const deckBed = { frame: pool, u: -21.63, v: -11, width: 1.92, depth: 15.6 };
export const prayerTree = { frame: gate, u: 4.25, v: -15, width: 3.4, depth: 3.6 };
export const courts = [
  yuebo.court,
  { frame: gate, u: 0, v: 16, width: 24, depth: 14 },
  { frame: gate, u: 0, v: -16, width: 24, depth: 16 },
  { frame: pool, u: -2.8, v: 41.5, width: 44, depth: 12 },
  { frame: pool, u: steps.u, v: 33, width: 12, depth: 6.5 },
  { frame: pool, u: 0, v: 35.5, width: 9, depth: 4.5 },
];
export function within(p: (typeof courts)[number], x: number, z: number, margin = 0) {
  const [u, v] = p.frame.local(x, z);
  return Math.abs(u - p.u) < p.width / 2 + margin && Math.abs(v - p.v) < p.depth / 2 + margin;
}
export function onCourt(x: number, z: number, margin = 0) {
  return courts.some((p) => within(p, x, z, margin));
}
