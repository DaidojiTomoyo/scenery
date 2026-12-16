import type { Vector3 } from "three";
import { Joinery, lift, tau } from "@/models/joinery";
import { randomSource } from "@/shared/random";
import type { Facades } from "./facades";
import { gable } from "./frontage";

// From the arch looking inland, the café is on the left, pine garden on
// the right. The outlines and heights use the street photos as reference.
// https://www.pjd-hz.com/pjd/project/2.html
// https://www.sohu.com/picture/434864917
export type StreetCorner = "cafe" | "pine" | "hotel";
type Local = (u: number, y: number, d?: number) => Vector3;
const oak = 0x593726,
  slate = 0x454441,
  iron = 0x302d27;

export function shopLight(m: Joinery, at: Local, x: number) {
  m.beam(at(x, 2.49), at(x, 2.49, 0.36), 0.058, iron);
  for (const h of [2.1, 2.45]) m.beam(at(x - 0.148, h, 0.31), at(x + 0.148, h, 0.31), 0.07, iron);
  for (const s of [-1, 1]) {
    const edge = x + s * 0.116;
    for (const d of [0.208, 0.412]) m.beam(at(edge, 2.1, d), at(edge, 2.45, d), 0.023, iron);
    m.face(
      at(edge, 2.116, 0.208),
      at(edge, 2.116, 0.412),
      at(edge, 2.43, 0.412),
      at(edge, 2.43, 0.208),
      0xffe0a0,
      2.6,
    );
    m.face(
      at(edge, 2.116, 0.31 + s * 0.102),
      at(x - s * 0.116, 2.116, 0.31 + s * 0.102),
      at(x - s * 0.116, 2.43, 0.31 + s * 0.102),
      at(edge, 2.43, 0.31 + s * 0.102),
      0xffe0a0,
      2.6,
    );
  }
  return at(x, 2.27, 0.34);
}

export function postCards(m: Joinery, walls: Facades, at: Local, x: number) {
  const foot = at(x, 0, 0.62);
  m.turn(foot, 12, iron, [0, 0.26], [0.03, 0.26], [0.065, 0.13]);
  m.pole(foot, lift(foot, 1.86), 0.03, iron);
  // Three postcard faces around a spindle.
  const rim = (i: number) =>
    at(x + 0.35 * Math.cos((i * tau) / 3), 0.38, 0.62 + 0.35 * Math.sin((i * tau) / 3));
  for (let i = 0; i < 3; i++) {
    const a = rim(i),
      b = rim(i + 1);
    walls.panel(b, a, 1.39, 56, 0.27);
    m.beam(a, lift(a, 1.41), 0.027, iron);
    for (let row = 0; row <= 6; row++) m.beam(lift(a, row * 0.23), lift(b, row * 0.23), 0.023, iron);
  }
}

// Flat, uneven whorls of pine foliage, with a dark underside. The same
// irregular stone mesh forms the five pale rocks at the base of the wall.
function garden(m: Joinery, at: Local, w: number) {
  const rand = randomSource(359);
  function mound(x: number, y: number, d: number, r: number, h: number, stone = false) {
    const crown = at(x + 0.19 * r, y + h, d);
    const base = at(x, y - h * 0.66, d);
    const rim = Array.from({ length: 8 }, (_, k) => {
      const t = (k * tau) / 8,
        radius = r * (0.72 + rand() * 0.4);
      return at(x + radius * Math.cos(t), y + rand() * 0.31 * h, d + radius * 0.74 * Math.sin(t));
    });
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i],
        b = rim[(i + 1) % rim.length];
      m.face(crown, b, a, crown, stone ? 0xc8bc9f : rand() > 0.5 ? 0x526b36 : 0x3e582d, 0, "stone");
      m.face(base, a, b, base, stone ? 0x867c66 : 0x223b24, 0, "stone");
    }
  }
  m.beam(at(-w, 0.09, 1.58), at(w, 0.09, 1.58), 0.17, slate);
  m.face(
    at(-w, 0.15, 0.14),
    at(w, 0.15, 0.14),
    at(w, 0.15, 1.59),
    at(-w, 0.15, 1.59),
    0x554a32,
    0,
    "stone",
  );
  for (const s of [-w, w]) m.beam(at(s, 0.09, 0.12), at(s, 0.09, 1.58), 0.17, slate);
  for (let i = 0; i < 32; i++)
    mound((rand() - 0.5) * 8.35, 0.26, 0.49 + rand() * 0.64, 0.26 + rand() * 0.25, 0.19 + rand() * 0.16);
  for (const x of [-3.17, -2.05, -0.38, 2.43, 3.74])
    mound(x, 0.34, 1.07, 0.53 + rand() * 0.21, 0.32 + rand() * 0.26, true);
  const foot = at(1.56, 0.15, 0.83),
    bend = at(1.76, 1.08, 0.9),
    fork = at(1.43, 1.84, 0.75);
  m.pole(foot, bend, 0.133, 0x443321, 7, 0.08);
  m.pole(bend, fork, 0.093, 0x443321, 7, 0.06);
  for (const [x, y] of [
    [-1.38, 1.55],
    [0.4, 1.43],
    [2.81, 1.16],
    [2.13, 2.11],
    [0.72, 1.95],
    [1.38, 2.52],
  ]) {
    const elbow = at(x + (1.53 - x) * 0.2, y - 0.22, 0.86),
      end = at(x, y, 0.84);
    m.pole(y > 1.9 ? fork : bend, elbow, 0.058, oak, 6, 0.032);
    m.pole(elbow, end, 0.034, oak, 5, 0.02);
    for (let k = 0; k < 13; k++) {
      const t = k * 2.4,
        r = Math.sqrt(k / 13);
      mound(
        x + Math.cos(t) * r * 0.75,
        y + 0.19 * (1 - r) + rand() * 0.1,
        0.83 + Math.sin(t) * r * 0.37,
        0.22 + rand() * 0.17,
        0.2 + rand() * 0.12,
      );
    }
  }
}

function patio(m: Joinery, at: Local, x: number) {
  const root = at(x, 0.07, 1.04);
  m.turn(root, 12, iron, [0, 0.224], [0.04, 0.2], [0.08, 0.05], [0.69, 0.04]);
  m.turn(root, 16, 0x875332, [0.686, 0.39], [0.746, 0.39]);
  for (const s of [-1, 1]) {
    const mid = x + s * 0.735;
    m.turn(at(mid, 0.07, 1.04), 8, oak, [0.41, 0.25], [0.45, 0.25]);
    for (const dir of [-1, 1]) {
      const d = 1.04 + dir * 0.176;
      for (const side of [-1, 1]) {
        const u = mid + s * side * 0.175;
        m.beam(at(u, 0.07, d), at(u, side > 0 ? 0.96 : 0.48, d), 0.046, iron);
      }
    }
    for (const h of [0.81, 0.925])
      m.beam(at(mid + s * 0.18, h, 0.84), at(mid + s * 0.18, h, 1.24), 0.09, oak);
  }
}

// Light boxes project from the brick above both café entrances.
function roundSign(m: Joinery, at: Local, x: number, y: number, r: number) {
  const center = at(x, y, 0.17);
  const rim = (index: number, scale: number) => {
    const a = (index * tau) / 20;
    return at(x + Math.cos(a) * r * scale, y + Math.sin(a) * r * scale, 0.17);
  };
  m.pole(at(x, y), at(x, y, 0.155), r, 0x2b302a, 20);
  for (let i = 0; i < 20; i++) {
    m.face(center, rim(i, 0.75), rim(i + 1, 0.75), center, 0x007250, 1.27);
    m.face(rim(i, 0.75), rim(i + 1, 0.75), rim(i + 1, 0.89), rim(i, 0.89), 0xe3f1df, 2.72);
  }
}

export function corner(
  m: Joinery,
  detail: Joinery,
  walls: Facades,
  at: Local,
  w: number,
  eaves: number,
  peak: number,
  kind: StreetCorner,
) {
  const brick = kind !== "pine";
  const end: Local = (u, y, d = 0) => at(u, y, d + 0.224);
  gable(m, end, w, 0, eaves, peak, false, brick);
  m.beam(end(-w, 0.21), end(w, 0.21), 0.42, slate);
  for (const s of [-1, 1]) {
    m.beam(end(s * w, 0), end(s * w, eaves), 0.25, brick ? 0x87847c : 0xdcd7cb);
    // A short return hides the reveal behind the parapet.
    m.face(
      at(s * w, 0),
      end(s * w, 0),
      end(s * w, eaves),
      at(s * w, eaves),
      brick ? 0x817f70 : 0xdedace,
      0,
      "stone",
    );
  }
  if (kind === "pine") {
    walls.panel(end(-w, 0), end(w, 0), eaves, 52, -1);
    garden(detail, at, w);
    return;
  }
  walls.wall(end(-w, 0), end(w, 0), eaves, true);
  if (kind === "hotel") {
    walls.panel(end(-1.05, eaves - 0.42, 0.12), end(1.05, eaves - 0.42, 0.12), 1.01, 59, 1.22);
    for (const s of [-1, 1]) {
      const edge = s * (w - 0.46);
      m.beam(at(edge, 0, 0.56), at(edge, 3.24, 0.56), 0.49, 0xbab6a9);
      const x = s * 2.04;
      walls.window(end(x - 0.76, 3.98, 0.07), end(x + 0.76, 3.98, 0.07), 1.24, 1);
      m.beam(end(x - 0.83, 3.92, 0.08), end(x + 0.83, 3.92, 0.08), 0.13, slate);
    }
    for (let i = -2; i <= 2; i++) {
      const x = 1.18 * i;
      walls.panel(end(x - 0.571, 0.18, 0.06), end(x + 0.571, 0.18, 0.06), 2.73, 9, 0.38);
      m.beam(end(x - 0.59, 0.11, 0.092), end(x - 0.59, 2.93, 0.092), 0.092, oak);
    }
    m.beam(end(2.95, 0.11, 0.092), end(2.95, 2.93, 0.092), 0.092, oak);
    m.face(at(-w, 3.53), at(-w, 3.14, 1.13), at(w, 3.14, 1.13), at(w, 3.53), slate, 0, "tile");
    m.beam(at(-w, 3.12, 1.12), at(w, 3.12, 1.12), 0.174, slate);
    m.beam(at(-w, 2.97, 0.92), at(w, 2.97, 0.92), 0.137, 0xdcd7cb);
    return;
  }
  roundSign(m, end, 0, eaves + 0.34, 0.495);
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.22;
    walls.panel(end(x - 0.59, 0.12, 0.046), end(x + 0.59, 0.12, 0.046), 2.58, i === 0 ? 9 : 54, 1.35);
    m.beam(end(x - 0.61, 0.1, 0.096), end(x - 0.61, 2.82, 0.096), 0.098, oak);
    detail.beam(end(x, 2.24, 0.11), end(x, 2.67, 0.11), 0.054, oak);
  }
  m.beam(end(4.27, 0.1, 0.096), end(4.27, 2.82, 0.096), 0.098, oak);
  m.beam(end(-w, 2.23, 0.116), end(w, 2.23, 0.116), 0.072, oak);
  m.face(at(-w, 0.072), at(w, 0.072), at(w, 0.072, 1.69), at(-w, 0.072, 1.69), 0x77776e, 0, "stone");
  for (const x of [-4.31, -1.16, 1.16, 4.31]) {
    m.beam(at(x, 0, 1.54), at(x, 3.06, 1.54), 0.15, oak);
    m.beam(at(x, 2.41, 1.54), at(x, 2.99, 0.64), 0.122, oak);
  }
  m.face(at(-w, 3.54), at(-w, 3.01, 1.94), at(w, 3.01, 1.94), at(w, 3.54), slate, 0, "tile");
  for (let x = -w + 0.11; x < w; x += 0.23) detail.beam(at(x, 2.91, 1.52), at(x, 2.99, 1.94), 0.071, oak);
  m.beam(at(-w, 2.87, 1.55), at(w, 2.87, 1.55), 0.229, oak);
  m.beam(at(-w, 3.02, 1.94), at(w, 3.02, 1.94), 0.091, slate);
  walls.panel(at(-1.67, 2.58, 1.69), at(1.67, 2.58, 1.69), 0.37, 53, 2.42);
  for (const x of [-2.71, 2.71]) patio(detail, at, x);
  for (const x of [0.51, 1.06]) {
    detail.beam(at(x, 0.08, 1.52), at(x, 1.15, 1.52), 0.046, oak);
    detail.beam(at(x, 0.08, 0.96), at(x, 1.15, 1.52), 0.046, oak);
  }
  walls.panel(at(0.51, 0.29, 1.536), at(1.06, 0.29, 1.536), 0.87, 57, 0.33);
}

// Lane side of the corner café, with its separate green takeout canopy.
export function cafeWindow(
  m: Joinery,
  detail: Joinery,
  walls: Facades,
  at: Local,
  width: number,
  eaves: number,
) {
  const half = width * 0.5;
  walls.wall(at(-half, 0), at(half, 0), eaves, true);
  m.beam(at(-half, 0.25), at(half, 0.25), 0.49, 0x8e8a7d);
  for (const [a, b, h] of [
    [-half, 0.46, eaves + 0.11],
    [0.46, 2.42, eaves + 0.82],
    [2.42, half, eaves + 0.11],
  ]) {
    m.face(
      at(a, eaves - 0.1, 0.035),
      at(b, eaves - 0.1, 0.035),
      at(b, h, 0.035),
      at(a, h, 0.035),
      0x75736a,
      0.08,
      "stone",
    );
    m.beam(at(a, h), at(b, h), 0.19, slate);
    m.beam(at(a, h - 0.16), at(b, h - 0.16), 0.12, 0xdcd7cb);
  }
  walls.window(at(0.86, 2.13, 0.07), at(2.03, 2.13, 0.07), 2.17, 1);
  const a = -half + 0.45,
    b = -0.13;
  walls.panel(at(a, 0.75, 0.043), at(b, 0.75, 0.043), 1.67, 54, 1.65);
  m.beam(at(a, 0.83, 0.22), at(b, 0.83, 0.22), 0.45, 0xc8c1a9);
  for (const u of [a, b]) {
    m.beam(at(u, 0.85, 0.11), at(u, 2.65, 0.11), 0.094, oak);
    detail.beam(at(u, 1.96, 0.11), at(u, 2.42, 0.86), 0.044, iron);
  }
  m.face(at(a, 2.84), at(a, 2.42, 0.92), at(b, 2.42, 0.92), at(b, 2.84), 0x006451, 0.09);
  walls.panel(at(a, 2.205, 0.92), at(b, 2.205, 0.92), 0.215, 58, 0.65);
  for (let i = 0; i < 4; i++)
    detail.turn(
      at(a + 0.28 + i * 0.131, 1.06, 0.26),
      8,
      0xebe2d2,
      [0, 0.039],
      [0.123, 0.051],
      [0.14, 0.052],
    );
  roundSign(m, at, (a + b) * 0.5, 3.38, 0.388);
  return shopLight(m, at, -half + 0.14);
}
