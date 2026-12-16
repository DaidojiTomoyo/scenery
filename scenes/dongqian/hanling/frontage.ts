import type { Vector3 } from "three";
import { Joinery, lift } from "@/models/joinery";
import type { Facades } from "./facades";

// The architects' photographs show a mixture of closed courtyards,
// restored shopfronts and modern glazing. The plot order is approximate.
// https://www.archiposition.com/items/5ca42b0543
export type Front = "court" | "lime" | "books" | "wood";
type Local = (u: number, y: number, d?: number) => Vector3;
const timber = 0x623e2a,
  basalt = 0x646460,
  trim = 0xafa897,
  tile = 0x393938;

// Run the ridge perpendicular to the water. A pale mortar fillet follows
// the curved rake below the tile caps of the raised gable.
export function gable(
  m: Joinery,
  local: Local,
  half: number,
  depth: number,
  eaves: number,
  peak: number,
  ridge: boolean,
  grey: boolean,
) {
  const tip = local(0, peak, 0.03);
  for (const side of [-1, 1]) {
    const at = (t: number, d: number) =>
      local(side * t * half, eaves + (peak - eaves) * (1 - t) + 0.23 * t ** 5, d);
    for (let j = 0; j < 5; j++) {
      const u = j / 5,
        v = (j + 1) / 5;
      const a = at(u, 0.035),
        b = at(v, 0.035);
      m.face(
        a,
        b,
        local(v * side * half, eaves, 0.035),
        local(u * side * half, eaves, 0.035),
        grey ? 0x74736c : 0xe3ded2,
        grey ? 0.085 : 0.23,
        "stone",
      );
      m.beam(a, b, 0.216, grey ? 0xada99c : 0xdcd7cb);
      m.beam(lift(a, 0.126), lift(b, 0.126), 0.148, tile);
      if (ridge) m.face(at(u, 0), at(v, 0), at(v, -depth), at(u, -depth), tile, 0, "tile");
    }
    m.beam(local(side * half, eaves - 0.56, 0.044), at(1, 0.04), 0.217, trim);
  }
  if (ridge) m.beam(lift(tip, 0.12), local(0, peak + 0.12, -depth), 0.24, basalt);
}

export function frontage(
  m: Joinery,
  detail: Joinery,
  walls: Facades,
  at: Local,
  width: number,
  h: number,
  kind: Front,
  light: Vector3[],
) {
  const w = width / 2;
  const beam = (a: number, b: number, y: number, d: number, size: number, color: number) =>
    m.beam(at(a, y, d), at(b, y, d), size, color);
  const post = (x: number, a: number, b: number, d: number, size: number, color: number) =>
    m.beam(at(x, a, d), at(x, b, d), size, color);
  const porch = (a: number, b: number, y: number, depth: number) => {
    const edge = (x: number) => at(x, y - 0.32, depth);
    m.face(at(a, y), at(b, y), edge(b), edge(a), tile, 0, "tile");
    m.beam(edge(a), edge(b), 0.12, tile);
    beam(a, b, y - 0.425, depth - 0.13, 0.105, timber);
    // Rounded ends of the grey cover tiles and exposed timber rafters.
    const count = Math.round((b - a) / 0.178);
    for (let j = 0; j < count; j++) {
      const x = a + ((j + 0.5) * (b - a)) / count;
      const s = at(x, y + 0.025, 0.014),
        t = at(x, y - 0.28, depth + 0.071);
      const l = edge(x - 0.071),
        r = edge(x + 0.071);
      detail.face(l, t, s, l, 0x62605a, 0, "tile");
      detail.face(s, t, r, s, 0x484843, 0, "tile");
      detail.face(l, r, t, l, 0x312f2e, 0, "tile");
      if (j % 2 === 0) detail.beam(at(x, y - 0.185), at(x, y - 0.412, depth - 0.04), 0.085, timber);
    }
  };
  const lamp = (x: number, y: number) => {
    light.push(at(x, y, 0.44));
    beam(x - 0.12, x + 0.12, y, 0.285, 0.224, 0xf2dfb0);
    for (const dy of [-0.151, 0.151]) beam(x - 0.124, x + 0.124, y + dy, 0.285, 0.082, basalt);
    post(x, y - 0.24, y + 0.24, 0.08, 0.155, basalt);
  };
  walls.wall(at(-w, 0), at(w, 0), h, kind === "court");
  beam(-w, w, 0.23, 0, 0.45, 0x858072);
  if (kind === "court" || kind === "lime") {
    const x = kind === "court" ? w * 0.38 : -w * 0.36;
    const color = kind === "court" ? trim : basalt;
    const door = (dx: number, y: number, d: number) => at(x + dx, y, d);
    walls.door(door(-0.91, 0.14, 0.082), door(0.91, 0.14, 0.082), 2.42);
    for (const s of [-1, 1]) {
      post(x + s * 1.02, 0.12, 2.83, 0.132, 0.214, color);
      post(x + s * 0.051, 0.16, 2.55, 0.118, 0.079, timber);
      detail.turn(door(s * 0.161, 1.09, 0.179), 7, 0xb79656, [0, 0.057], [0.074, 0.053]);
      if (kind === "court") {
        post(s * (w - 0.121), 0.18, h - 0.04, 0.077, 0.208, basalt);
        for (let i = 0; i < 8; i++) beam(s * (w - 0.42), s * w, 0.6 + i * 0.37, 0.074, 0.168, 0x898678);
      }
    }
    beam(x - 1.26, x + 1.26, 0.11, 0.2, 0.215, trim);
    beam(x - 1.19, x + 1.19, 2.66, 0.134, 0.259, color);
    beam(x - 1.38, x + 1.38, 2.87, 0.166, 0.12, basalt);
    porch(x - 1.56, x + 1.56, 3.36, 0.79);
    lamp(x + Math.sign(-x) * 1.59, 2.33);
    const u = -x * 1.19;
    walls.window(at(u - 0.73, 1.32, 0.059), at(u + 0.73, 1.32, 0.059), 0.95, 4);
    for (const y of [1.26, 2.32]) beam(u - 0.86, u + 0.86, y, 0.094, 0.116, color);
    for (let i = -3; i <= 3; i++) post(u + i * 0.22, 1.28, 2.28, 0.142, 0.049, 0x56493b);
    if (h > 5)
      for (const i of [-1, 1]) {
        const t = i * w * 0.47;
        walls.window(at(t - 0.44, 3.96, 0.037), at(t + 0.44, 3.96, 0.037), 1.04, 1);
        beam(t - 0.53, t + 0.53, 3.93, 0.056, 0.108, trim);
      }
    return;
  }
  const book = kind === "books";
  const count = book ? 4 : 6;
  const a = w - 0.31;
  const wood = book ? 0x4a4c47 : timber;
  for (let i = 0; i < count; i++) {
    const x = a * ((i * 2) / count - 1),
      b = x + (2 * a) / count;
    if (book) walls.panel(at(x, 0.125, 0.07), at(b, 0.125, 0.07), 2.76, i === 1 ? 9 : 48 + (i % 2), 1.28);
    else {
      walls.door(at(x, 0.1, 0.07), at(b, 0.1, 0.07), 2.53);
      walls.window(at(x + 0.092, 0.86, 0.093), at(b - 0.092, 0.86, 0.093), 1.6, i + 1);
      walls.window(at(x + 0.09, 2.65, 0.092), at(b - 0.09, 2.65, 0.092), 0.33, 3);
    }
    post(x, 0.06, 3.01, 0.12, book ? 0.071 : 0.127, wood);
    if (i === count - 1) post(b, 0.06, 3.01, 0.12, 0.12, wood);
    if (!book && h > 5) {
      walls.window(at(x, 3.86, 0.04), at(b, 3.86, 0.04), h - 4.24, i);
      post(x, 3.43, h - 0.05, 0.1, 0.122, timber);
    }
  }
  beam(-a, a, 2.96, 0.119, 0.154, wood);
  beam(-a, a, 0.143, 0.112, 0.168, trim);
  porch(-w, w, 3.61, 1.08);
  if (book) {
    walls.panel(at(-1.02, 3.72, 0.089), at(1.02, 3.72, 0.089), 0.88, 50, 0.99);
    // Table and two chairs in the recess outside the bookshop.
    const u = a * 0.53;
    for (const dx of [-0.67, 0.67]) {
      const s = Math.sign(dx);
      for (const x of [-0.19, 0.19])
        for (const d of [0.49, 0.93])
          detail.beam(
            at(u + dx + x, 0, d),
            at(u + dx + x, Math.sign(x) === s ? 0.87 : 0.46, d),
            0.043,
            timber,
          );
      for (const d of [0.52, 0.68, 0.84])
        detail.beam(at(u + dx - 0.23, 0.45, d), at(u + dx + 0.23, 0.45, d), 0.143, timber);
      detail.beam(at(u + dx + s * 0.19, 0.807, 0.46), at(u + dx + s * 0.19, 0.807, 0.98), 0.109, timber);
    }
    detail.turn(at(u, 0, 0.711), 12, 0x534d44, [0, 0.23], [0.08, 0.23], [0.1, 0.048], [0.76, 0.048]);
    detail.turn(at(u, 0.75, 0.711), 16, 0x9e7551, [0, 0.416], [0.064, 0.416]);
  } else {
    for (const x of [-a, a]) {
      post(x, 0.09, 3.088, 0.887, 0.148, timber);
      beam(x - 0.14, x + 0.14, 0.146, 0.887, 0.268, basalt);
    }
    lamp(a - 0.34, 2.79);
  }
}
