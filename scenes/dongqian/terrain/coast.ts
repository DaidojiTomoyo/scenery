import outline from "./shoreline.json";
import type { Point } from "../config/layout";

// Clockwise in map coordinates (+X east, +Z south), island holes run the
// other way. The map, rendered shore and boat share every vertex.
export const coast = outline.coast as Point[];
export const islets = outline.islets as Point[][];
export const developed = new Set(outline.developed);

// Bin edges into horizontal strips at load time. A collision query considers
// the local shoreline and both banks of any islands in the same strip.
const strip = (z: number) => Math.floor(z / 64);
const padding = 16;
type Edge = [number, number, number, number];
const strips = new Map<number, Edge[]>();
const all: Edge[] = [];
for (const ring of [coast, ...islets]) {
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1],
      [c, d] = ring[i];
    const edge: Edge = [a, b, c, d];
    all.push(edge);
    const last = strip(Math.max(b, d) + padding);
    for (let j = strip(Math.min(b, d) - padding); j <= last; j++) {
      if (!strips.has(j)) strips.set(j, []);
      strips.get(j)!.push(edge);
    }
  }
}

// The central causeway, Xiayu and the docks have separate navigation rules.
export function isWater(x: number, z: number, margin = 0) {
  const edges = margin <= padding ? strips.get(strip(z)) : all;
  if (!edges) return false;
  let inside = false;
  for (const [a, b, c, d] of edges) {
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) inside = !inside;
    if (margin <= 0 || z < Math.min(b, d) - margin || z > Math.max(b, d) + margin) continue;
    if (x < Math.min(a, c) - margin || x > Math.max(a, c) + margin) continue;
    const u = c - a,
      v = d - b;
    const t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
    if ((x - a - t * u) ** 2 + (z - b - t * v) ** 2 < margin ** 2) return false;
  }
  return inside;
}
