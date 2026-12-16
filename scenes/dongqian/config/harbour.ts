import { type Point } from "./layout";
import { along, distance2, insideRing, level, offset, perimeter, segment, ways } from "./survey";
import { grassyHeight, groveTree, hillLanding, hillLaunch, onHill } from "./riyue";

const pier = ways[974908335];
export const extraDocks = [ways[974908334], ways[974908336]];
const docks = [pier, ...extraDocks].map(perimeter);
const fingers = Array.from({ length: 39 }, (_, i) => {
  const [a, b] = ways[974908295 + i];
  return segment(a, b);
});
export const lighthouse = offset(pier[39], pier[40], 0.5);
export const lighthouseView: Point = [-1655.4, 3206.5];
export const portView = offset(pier[98], pier[111], 0.5);
export const inletView: Point = [-1394, 3455];

// The breakwater and the inner pontoon run roughly northwest to southeast.
// Choose the same side when showing a place name and putting the boat in.
export function marinaRegion(x: number, z: number) {
  if (x < -1600 && z < 3316) return x - z > -4880 ? "beacon" : "port";
  return x > -1446 && z > 3374 ? "inlet" : "sun";
}
export function launchAtMarina(x: number, z: number) {
  switch (marinaRegion(x, z)) {
    case "inlet":
      return { x: -1424, z: 3362, yaw: 0.17 };
    case "port":
      return { x: -1680, z: 3285, yaw: -1.29 };
    case "beacon":
      return { x: -1618, z: 3210, yaw: 2.68 };
    case "sun":
      return { x: hillLaunch[0], z: hillLaunch[1], yaw: 0.87 };
  }
}

export const road = ways[1107871416];
export const cycleway = ways[1107873418];
export const pierLink: Point[] = [cycleway[65], [-1785, 3217]];
const pierEntrance: Point[] = [cycleway[72], [-1824, 3163], [-1819.5, 3164]];
export const slopePath: Point[] = [...road.slice(1), ...cycleway.slice(31, 72), ...pierEntrance];
export const links: Point[][] = [
  pierEntrance,
  pierLink,
  [cycleway[64], [-1779, 3251]],
  [cycleway[18], [-1429.7, 3479]],
  [cycleway[21], [-1459.3, 3466]],
  [cycleway[5], [-1268.1, 3500]],
  [cycleway[0], ways[1107873414][0]],
];

// Interpolate the surveyed bends without cutting corners or moving endpoints.
function smooth(source: Point[]) {
  const out: Point[] = [];
  for (let i = 0; i < source.length - 1; i++) {
    const a = source[i],
      b = source[i + 1],
      p = source[i - 1] ?? a,
      q = source[i + 2] ?? b;
    const n = Math.ceil(segment(a, b).length / 2);
    for (let j = 0; j < n; j++) {
      const t = j / n,
        s = 1 - t;
      const at = (k: number) =>
        a[k] * s * s * (1 + 2 * t) +
        b[k] * t * t * (1 + 2 * s) +
        0.5 * s * t * (s * (b[k] - p[k]) - t * (q[k] - a[k]));
      out.push([at(0), at(1)]);
    }
  }
  out.push(source[source.length - 1]);
  return out;
}
export const bayBridge = smooth(ways[1107873414]);
export const bridgeWidth = 8.2;
export const pathWidth = 3.8;
export const roadWidth = 6.2;
function line(points: Point[]) {
  let end = 0;
  return points.slice(1).map((p, i) => {
    const s = segment(points[i], p);
    const start = end;
    end += s.length;
    return { ...s, start };
  });
}
const bridge = line(bayBridge);
const end = bridge[bridge.length - 1];
export const bridgeLength = end.start + end.length;
export function bridgeLevel(d: number) {
  const t = Math.min(d, bridgeLength - d, 64) / 64;
  return level + 2.45 * t * t * (3 - 2 * t);
}

export const paths = [cycleway, road, bayBridge, ...links];
const trail = [line(cycleway), line(road), bridge, ...links.map(line)].flat();
export function byPath(x: number, z: number, r: number) {
  return trail.some((s) => distance2(s, x, z) < r * r);
}
const roads = line(road);
export function blockedHarbour(x: number, z: number) {
  if (x < -1840 || x > -1200 || z < 3125 || z > 3520) return false;
  return (
    docks.some((ring) => insideRing(ring, x, z, 7)) ||
    fingers.some((s) => distance2(s, x, z) < 7 ** 2) ||
    bridge.some((s) => distance2(s, x, z) < (bridgeWidth / 2 + 7) ** 2)
  );
}
export function onMarina(x: number, z: number) {
  const d = Math.hypot(x - lighthouse[0], z - lighthouse[1]);
  if (d < 4.55) return d > 2.2;
  if (Math.hypot(x - groveTree[0], z - groveTree[1]) < 0.98) return false;
  if (onHill(x, z, 0.53) || byPath(x, z, pathWidth / 2 - 0.33)) return true;
  if (roads.some((s) => distance2(s, x, z) < (roadWidth / 2 - 0.34) ** 2)) return true;
  if (bridge.some((s) => distance2(s, x, z) < (bridgeWidth / 2 - 0.6) ** 2)) return true;
  return docks.some((ring) => insideRing(ring, x, z) && ring.every((s) => distance2(s, x, z) > 0.32 ** 2));
}
export function slopeHeight(x: number, z: number) {
  if (onHill(x, z)) return grassyHeight(x, z);
  if (x < -1453 || x > -1228 || z < 3370 || z > 3480) return level;
  let closest = (bridgeWidth / 2 + 0.2) ** 2,
    height = level;
  for (const s of bridge) {
    const d = distance2(s, x, z);
    if (d < closest) {
      closest = d;
      height = bridgeLevel(s.start + along(s, x, z));
    }
  }
  return height;
}
export const marinaLandings: Point[] = [
  hillLanding,
  lighthouseView,
  [-1676, 3261],
  [-1696, 3243],
  [-1751, 3187],
  ...slopePath,
  ...cycleway.slice(0, 30),
  ...links.map((l) => l[1]),
];
