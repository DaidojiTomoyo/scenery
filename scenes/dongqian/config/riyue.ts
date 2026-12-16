import { slope, type Point } from "./layout";
import { insideRing, perimeter, ways, distance2 } from "./survey";

// The lawn is on the existing peninsula. Its northern edge follows way
// 163383197, the south meets the local road at the foot of the hill.
export const shore = ways[163383197].slice(54, 69);
export const hill: Point[] = [...shore, ...ways[1107871416].slice(0, 5).reverse()];
const border = perimeter(hill);
export const groveTree: Point = [-1473, 3349];
export const hillLanding: Point = [shore[6][0], shore[6][1] + 2];
export const hillLaunch: Point = [shore[6][0], shore[6][1] - 15];

export function onHill(x: number, z: number, inset = 0) {
  return (
    Math.abs(x - slope[0]) < 64 &&
    Math.abs(z - slope[1]) < 50 &&
    insideRing(border, x, z) &&
    (!inset || border.every((s) => distance2(s, x, z) > inset ** 2))
  );
}

// The crown, not the bottom of the lawn, carries the four-stemmed tree.
// A low rounded shoulder flattens out before the stone edging and road.
export function grassyHeight(x: number, z: number) {
  const u = x - groveTree[0],
    v = z - groveTree[1];
  const d = Math.hypot(u / (u < 0 ? 34 : 31), v / (v < 0 ? 35 : 24));
  const t = Math.max(0, 1 - d * d);
  return 0.631 + 3.48 * t * t;
}
