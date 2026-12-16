// 平湖秋月. The north bank, side bridges and viewing terrace share exactly
// the same footprint for stonework, walking, and picking a place to land.
// Rectangles are [west, east, north, south] in world metres.
export type Bounds = [number, number, number, number];
export const deckY = 0.69;
export const gate = [639, -1184] as const;
export const stele = [655, -1170] as const;
export const library = [639, -1154] as const;
export const westHall = [623, -1170] as const;
export const beds: Bounds[] = [
  [626.5, 631, -1186.5, -1179.5],
  [647.5, 651.5, -1187, -1180],
];
export const decks: Bounds[] = [
  [619.5, 658.5, -1192, -1178],
  [637.2, 640.8, -1178, -1162],
  [619.5, 658.5, -1162, -1142],
];
for (const sign of [-1, 1]) {
  const x = 639 + sign * 16;
  const bend = x - sign * 1.45;
  decks.push(
    [bend - 1.8, bend + 1.8, -1178, -1173.5],
    [x - 3.5, x + 3.5, -1173.5, -1166.5],
    [bend - 1.8, bend + 1.8, -1166.5, -1162],
  );
}

// Extract the free edges of the union. Only these runs get a balustrade.
export const rails: Bounds[] = [];
for (const [l, r, n, s] of decks) {
  for (const x of [l, r]) rails.push([x, x, n === -1192 ? -1189 : n, s]);
  for (const z of [n, s]) {
    if (z === -1192) continue;
    let start = l;
    const joins = decks
      .filter(([a, b, c, d]) => (n === z ? d === z : c === z) && a < r && b > l)
      .sort((a, b) => a[0] - b[0]);
    for (const [a, b] of joins) {
      if (start < a) rails.push([start, a, z, z]);
      start = Math.max(start, b);
    }
    if (start < r) rails.push([start, r, z, z]);
  }
}

function within(x: number, z: number, [l, r, n, s]: Bounds, pad = 0) {
  return x >= l - pad && x <= r + pad && z >= n - pad && z <= s + pad;
}

export function onCourt(x: number, z: number) {
  return x >= 619.5 && x <= 658.5 && z >= -1192 && z <= -1142 && decks.some((bounds) => within(x, z, bounds));
}

export function courtWalk(x: number, z: number) {
  if (rails.some((edge) => within(x, z, edge, 0.35)) || beds.some((bed) => within(x, z, bed, 0.31)))
    return false;
  const dx = Math.abs(x - gate[0]);
  if (Math.abs(z - gate[1]) < 0.57 && dx > 0.82 && dx < 7.36) return false;
  const sx = Math.abs(x - stele[0]),
    sz = Math.abs(z - stele[1]);
  if ((sx < 1.14 && sz < 0.8) || Math.hypot(sx - 2.12, sz - 2.12) < 0.59) return false;
  const wx = Math.abs(x - westHall[0]),
    wz = Math.abs(z - westHall[1]);
  if (wz < 2.65 && wx > 1.77 - 0.41 * wz && wx < 3.08 - 0.5 * wz) return false;
  const lx = Math.abs(x - library[0]),
    lz = Math.abs(z - library[1]);
  return !((lx < 7.06 && lz < 4.85) || (lx < 1.93 && lz < 5.67));
}

export function courtHeight(x: number, z: number) {
  const step = 2.56 - Math.max(Math.abs(x - stele[0]), Math.abs(z - stele[1]));
  if (step > -0.25) return deckY + 0.11 * Math.min(1, 0.5 + step * 2);
  if (Math.abs(x - westHall[0]) < 1.4) {
    const edge = 3 - Math.abs(z - westHall[1]);
    return deckY + 0.14 * Math.min(1, Math.max(0, 0.5 + edge * 2));
  }
  if (Math.abs(x - gate[0]) < 1) return deckY + 0.055 * Math.max(0, 1 - Math.abs(z - gate[1]));
  return deckY;
}
