import { frame, type Point } from "./layout";
import { bearing, offset, pond, ways } from "./survey";

// The pond and the zigzag over-water walk are mapped. Use their surveyed
// orientation for the two halls, courtyard and galleries estimated from views.
export const library = frame(pond[0], bearing(pond[1], pond[0]));
export const moonBridge = ways[1134677594];
export const libraryView = offset(moonBridge[3], moonBridge[4], 0.83);
export const court = { frame: library, u: -2, v: -33, width: 27, depth: 18 };
export const galleries = [
  { u: 7.5, v: -2.18, width: 16.8, turn: 0, openings: [6.65] },
  { u: 16, v: -8.46, width: 12.58, turn: Math.PI / 2, openings: [-5.1, 5.2] },
  { u: 28.68, v: -14.63, width: 25.46, turn: 0, openings: [-11, 11] },
];
export const halls = [
  { u: -2, v: -18, width: 27, depth: 10 },
  { u: -9, v: 6, width: 16, depth: 24 },
];

export function plan({ u, v, width, depth }: (typeof halls)[number]) {
  const w = width / 2,
    d = depth / 2;
  return [
    [u - w, v - d],
    [u + w, v - d],
    [u + w, v + d],
    [u - w, v + d],
  ].map(([x, z]) => library.world(x, z));
}
const line = (...coords: Point[]) => coords.map(([u, v]) => library.world(u, v));
// Fill out the water to the underside of the bridge and gallery, where
// the OSM pond outline stops a few metres short of the modelled parapet.
export const waterline = line(
  [-1.6, -0.5],
  [-1.6, 20.53],
  [25, 20.45],
  [25, 9.45],
  [40.3, 9.43],
  [40.3, -0.38],
  [31, -0.38],
  [31, -4.1],
  [13.6, -4.1],
  [13.6, -0.38],
);
// Keep bench positions and collisions in the same local frame as the posts.
export function galleryBays({ width, openings }: (typeof galleries)[number]) {
  const count = Math.round(width / 3.4);
  const step = width / count;
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = -width / 2 + i * step;
    const junction = (i === 0 || i === count) && openings.some((u) => Math.abs(u - x) < step * 0.65);
    const seat = i !== count && !openings.some((u) => Math.abs(x + step / 2 - u) <= step * 0.62);
    return { x, step, junction, seat };
  });
}
const seating = galleries.map((span) => ({ ...span, bays: galleryBays(span) }));
export function blockedAtYuebo(x: number, z: number) {
  const [a, b] = library.local(x, z);
  if (a < -19 || a > 44 || b < -24 || b > 19) return false;
  if (halls.some(({ u, v, width, depth }) => Math.abs(a - u) < width / 2 && Math.abs(b - v) < depth / 2))
    return true;
  for (const { u, v, turn, bays } of seating) {
    const x = turn ? v - b : a - u,
      z = Math.abs(turn ? a - u : b - v);
    if (z < 0.84 || z > 1.86) continue;
    if (
      bays.some(
        (p) =>
          (!p.junction && Math.abs(x - p.x) < 0.39 && z > 1.08) ||
          (p.seat && x > p.x - 0.18 && x < p.x + p.step + 0.18),
      )
    )
      return true;
  }
  return false;
}
export const approach = line([-2, -53.5], [-2, -23.35]);
export const eastPath = line([7, -36], [16, -36], [16, -14.8], [16, -2.18]);
export const gallery = line([-0.46, -2.18], [16, -2.18]);
export const westPath = [...line([-13, -36], [-21, -36], [-20, 10], [-17.3, 21.3]), moonBridge[5]];
