import { type Joinery, lift, point as p } from "@/models/joinery";

export const ash = 0x737777,
  pale = 0xb2b5b0,
  plaster = 0xf5f2e6,
  granite = 0x929592,
  dark = 0x43484a;
const gold = 0xe3b963,
  timber = 0x6b3729,
  deep = 0x401f18;
const black = 0x303436,
  ridge = 0x656966;
const tileShades = [0x454949, 0x393f40, 0x3b3f3e, 0x515450, 0x454c4b];
const sides = [-1, 1] as const;

export function box(
  m: Joinery,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
) {
  const xy = [
    p(x - w / 2, y - h / 2, z + d / 2),
    p(x + w / 2, y - h / 2, z + d / 2),
    p(x + w / 2, y - h / 2, z - d / 2),
    p(x - w / 2, y - h / 2, z - d / 2),
  ];
  const top = xy.map((v) => lift(v, h));
  const surface = [ash, pale, granite, dark, plaster, 0x928774, 0x8d9392, 0x9ea3a0, ridge].includes(color)
    ? "stone"
    : "wood";
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.face(xy[i], xy[j], top[j], top[i], color, undefined, surface);
  }
  m.face(top[0], top[1], top[2], top[3], color, undefined, surface);
  m.face(xy[3], xy[2], xy[1], xy[0], color, undefined, surface);
}

// A rectangular hipped roof. At t = 0 the two long sides meet at
// the ridge. A separate raised tile course follows each diagonal.
export function roof(
  m: Joinery,
  z: number,
  y: number,
  width: number,
  depth: number,
  rise: number,
  sweep: number,
  cap = false,
  plain = false,
) {
  const w = width / 2,
    d = depth / 2;
  const span = w - d;
  const eave = (s: number, t: number, sign: number, side: boolean, offset = 0) => {
    const corner = s ** 4 * t ** 3;
    const h = y + rise * (1 - t) ** 1.67 + sweep * corner + offset;
    const u = span + d * t;
    if (side) return p(sign * u, h, z + s * d * t);
    return p(u * s, h, z + sign * d * t);
  };
  for (const side of [false, true])
    for (const sign of sides) {
      const at = (u: number, t: number, offset = 0) => eave(u, t, sign, side, offset);
      const rows = cap ? 1 : 4;
      const count = Math.ceil((side ? depth : width) / (cap ? 0.48 : 0.26));
      for (let i = 0; i < count; i++) {
        const a = (2 * i) / count - 1,
          b = (2 * (i + 1)) / count - 1;
        const clay = tileShades[(i * 3 + count) % tileShades.length];
        for (let j = 0; j < rows; j++) {
          const t = j / rows,
            u = (j + 1) / rows;
          const v = at(a, t),
            q = at(a, u),
            r = at(b, u);
          const h = cap ? 0.026 : 0.044;
          // One ridge and one valley per course, tapering towards the hips.
          const k = a + 0.31 * (b - a);
          const f = at(k, t, side ? t * h : h),
            g = at(k, u, side ? u * h : h);
          m.face(v, q, g, side && j === 0 ? v : f, ridge, undefined, "tile");
          m.face(f, g, r, side && j === 0 ? f : at(b, t), clay, undefined, "tile");
          // Follow the camber of the tiles. A straight plane from eave to
          // ridge would cut through the middle of a steeply swept roof.
          const underside = lift(v, -0.18);
          m.face(
            underside,
            lift(q, -0.18),
            lift(r, -0.18),
            side && j === 0 ? underside : at(b, t, -0.18),
            deep,
          );
          if (!cap && j >= rows / 2 && i % 3 === 0) m.beam(lift(v, -0.205), lift(q, -0.205), 0.092, timber);
        }
        const v = at(a, 1),
          q = at(b, 1);
        m.face(v, q, lift(q, -0.163), lift(v, -0.163), black);
        m.face(lift(v, -0.166), lift(q, -0.166), lift(q, -0.212), lift(v, -0.212), ridge);
      }
      if (!side)
        for (const end of sides) {
          const h = cap ? 0.088 : 0.157;
          for (let j = 0; j < rows; j++)
            m.beam(at(end, j / rows, 0.06), at(end, (j + 1) / rows, 0.06), h, ridge);
          if (cap) continue;
          const tip = at(end, 1, 0.06);
          const hook = tip.clone().add(p(0.145 * end, 0.41, 0.145 * sign));
          m.pole(tip, hook, 0.115, ridge, 7, 0.026);
          if (plain) continue;
          m.pole(lift(tip, -0.3), tip, 0.012, gold);
          m.turn(
            lift(tip, -0.535),
            8,
            0xb49148,
            [0, 0.081],
            [0.04, 0.111],
            [0.081, 0.087],
            [0.211, 0.032],
            [0.25, 0.015],
          );
        }
    }
  box(m, 0, y + rise + 0.066, z, span * 2, 0.24, 0.252, ridge);
  if (cap || plain) return;
  box(m, 0, y + rise + 0.227, z, span * 2 + 0.116, 0.122, 0.169, black);
  for (const sign of sides) {
    const x = sign * span;
    const v = p(x, y + rise + 0.019, z),
      tip = p(x + 0.138 * sign, y + rise + 0.66, z);
    m.pole(v, tip, 0.231, ridge, 7, 0.092);
    m.pole(tip, p(x - 0.259 * sign, y + rise + 0.831, z), 0.094, ridge, 7, 0.026);
    m.pole(lift(v, 0.15), p(x - 0.411 * sign, y + rise + 0.293, z), 0.167, ridge, 8, 0.084);
  }
  m.turn(
    p(0, y + rise + 0.22, z),
    12,
    0xb7924a,
    [0, 0.168],
    [0.102, 0.1],
    [0.21, 0.138],
    [0.345, 0.057],
    [0.511, 0.019],
  );
}
