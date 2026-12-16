import * as T from "three";
import { Joinery, lift, point, between } from "@/models/joinery";
import { compounds, gateCenter, level, segment, ways } from "../config/survey";
import type { Point } from "../config/layout";
import { ash, dark, granite, pale, plaster } from "./roof";

// Split the non-rectangular OSM outlines into roof spans. The first two
// vertices define a baseline, the third gives the depth perpendicular to it.
// In particular the L-shaped cloister alongside the gate must stay hollow.
type Span = [number, number, number];
const wings = new Map<Point[], Span[]>([
  [
    ways[1481178578],
    [
      [1, 0, 9],
      [3, 4, 5],
    ],
  ],
  [
    ways[1481178585],
    [
      [1, 0, 3],
      [12, 11, 7],
      [8, 9, 10],
    ],
  ],
  [ways[1481178586], [[0, 1, 5]]],
  [ways[1481178589], [[6, 5, 4]]],
  [
    ways[1481178591],
    [
      [1, 0, 2],
      [5, 6, 3],
    ],
  ],
  [
    ways[1481178593],
    [
      [3, 2, 1],
      [7, 9, 6],
    ],
  ],
  [ways[1481178597], [[4, 5, 3]]],
]);

const timber = 0x673628,
  vermilion = 0x9c3923,
  gold = 0xc69248;
const glass = 0x463c34,
  paper = 0xb69767;
const tile = 0x424949,
  ridge = 0x656962;
const sides = [-1, 1] as const;

function hall(m: Joinery, a: Point, b: Point, c: Point, main: boolean) {
  const axis = segment(a, b);
  const depth = (c[1] - a[1]) * axis.ux - (c[0] - a[0]) * axis.uz;
  const x = (a[0] + b[0] - depth * axis.uz) / 2;
  const z = (a[1] + b[1] + depth * axis.ux) / 2;
  const turn = axis.length < Math.abs(depth);
  const ux = turn ? -axis.uz : axis.ux,
    uz = turn ? axis.ux : axis.uz;
  const front = (gateCenter[1] - z) * ux - (gateCenter[0] - x) * uz > 0 ? 1 : -1;
  const p = (u: number, h: number, v: number) =>
    point(x + front * (u * ux - v * uz), level + h, z + front * (u * uz + v * ux));
  const w = Math.max(axis.length, Math.abs(depth)) / 2;
  const d = Math.min(axis.length, Math.abs(depth)) / 2;
  const gallery = d < 2.9;
  const eave = main ? 6.6 : gallery ? 3.38 : 3.51 + d * 0.403;

  function band(u: number, v: number, lo: number, hi: number, color: number) {
    for (const s of sides) {
      m.face(p(-u, lo, s * v), p(u, lo, s * v), p(u, hi, s * v), p(-u, hi, s * v), color, undefined, "stone");
      m.face(p(s * u, lo, -v), p(s * u, lo, v), p(s * u, hi, v), p(s * u, hi, -v), color, undefined, "stone");
    }
    m.face(p(-u, hi, -v), p(u, hi, -v), p(u, hi, v), p(-u, hi, v), color, undefined, "stone");
  }

  // A few curved courses are enough at the distances seen across the water.
  function canopy(u: number, v: number, h: number, rise: number, sweep: number) {
    const tip = u - v * 0.79;
    const r = p(tip, h + rise, 0),
      l = p(-tip, h + rise, 0);
    m.beam(l, r, 0.24, ridge);
    const soffit = p(0, h - 0.19 - 1.5 * sweep, 0);
    for (const s of sides) {
      const edge = (k: number, t: number) =>
        p(k * (tip + (u - tip) * t), h + rise * (1 - t) ** 1.68 + sweep * k ** 4 * t ** 3, s * v * t);
      for (let i = -6; i < 6; i++) {
        const k = i / 6,
          j = (i + 1) / 6;
        for (let row = 0; row < 3; row++) {
          const t = row / 3,
            next = (row + 1) / 3;
          m.face(edge(k, t), edge(k, next), edge(j, next), edge(j, t), tile, undefined, "tile");
        }
        const left = edge(k, 1),
          right = edge(j, 1);
        m.face(left, right, lift(right, -0.19), lift(left, -0.19), dark);
        const under = lift(left, -0.19);
        m.face(under, lift(right, -0.19), soffit, under, timber);
      }
      for (const side of sides) {
        for (let row = 0; row < 3; row++) {
          const a = edge(side, row / 3),
            b = edge(side, (row + 1) / 3);
          const mid = p(side * (tip + ((u - tip) * row) / 3), h + rise * (1 - row / 3) ** 1.68, 0);
          const outer = p(
            side * (tip + ((u - tip) * (row + 1)) / 3),
            h + rise * (1 - (row + 1) / 3) ** 1.68,
            0,
          );
          m.face(a, b, outer, row ? mid : a, tile, undefined, "tile");
          m.beam(a, b, 0.144, ridge);
        }
        const corner = edge(side, 1),
          mid = p(side * u, h, 0);
        m.face(mid, corner, lift(corner, -0.19), lift(mid, -0.19), dark);
        const under = lift(mid, -0.19);
        m.face(under, lift(corner, -0.19), soffit, under, timber);
        if (main) m.pole(corner, lift(corner, 0.48), 0.14, gold, 6, 0.026);
      }
    }
  }

  const inset = main ? 2.62 : gallery ? 0.57 : 1.16;
  const wall = w - inset,
    face = d - inset;
  const plinth = d - (main ? 1.09 : 0.39);
  band(w - 0.39, plinth, -0.08, 0.32, ash);
  band(w - 0.45, plinth - 0.06, 0.32, 0.44, pale);
  band(wall, face, 0.44, eave - 0.34, main ? timber : gallery ? 0xd6a350 : plaster);
  band(w - 0.63, d - 0.63, eave - 0.42, eave - 0.094, timber);
  const bays = main ? 7 : Math.max(2, Math.round(w * 0.523));
  for (const s of sides) {
    const lights = Math.floor(face / 1.61);
    for (let j = 0; j < lights; j++) {
      const v = ((2 * j + 1) / lights - 1) * face;
      const inset = (t: number) => p(s * (wall + 0.031), eave - 2.37, v + t);
      const a = inset(-0.776),
        b = inset(0.776);
      m.face(a, b, lift(b, 1.474), lift(a, 1.474), main ? paper : glass);
      for (const t of [-0.752, -0.376, 0, 0.376, 0.752])
        m.beam(inset(t), lift(inset(t), 1.474), 0.068, timber);
      m.beam(a, b, 0.084, timber);
    }
    const jamb = (i: number, h: number, offset: number) =>
      p(((2 * i) / bays - 1) * wall, h, (face + offset) * s);
    for (let i = 0; i <= bays; i++) {
      const column = jamb(i, 0.414, main ? 1.432 : 0.078);
      m.pole(column, lift(column, eave - 0.738), main ? 0.288 : 0.133, vermilion, main ? 10 : 4);
      if (main) m.pole(column, lift(column, 0.435), 0.363, granite);
      if (i === bays) continue;
      const door = main || i === Math.floor(bays / 2);
      const lo = door ? 0.465 : 1.34,
        hi = eave - 0.789;
      const a = jamb(i + 0.114, lo, 0.021),
        b = jamb(i + 0.886, lo, 0.021);
      m.face(a, b, lift(b, hi - lo), lift(a, hi - lo), door ? vermilion : glass);
      const left = jamb(i + 0.143, hi - 0.928, 0.039),
        right = jamb(i + 0.857, hi - 0.928, 0.039);
      m.face(left, right, lift(right, 0.87), lift(left, 0.87), i % 3 !== 1 || main ? paper : glass);
      for (let j = 1; j < (main ? 8 : 4); j++) {
        const start = between(left, right, j / (main ? 8 : 4));
        m.beam(start, lift(start, 0.877), 0.054, timber);
      }
      if (main) {
        const middle = between(a, b, 0.5);
        m.beam(middle, lift(middle, hi - lo), 0.097, gold);
        m.beam(left, right, 0.148, timber);
      }
    }
  }
  canopy(w, d, eave, main ? 2.86 : d * 0.478, main ? 1.096 : Math.min(0.78, d * 0.134));
  if (main) {
    band(w * 0.64, d * 0.61, eave + 0.54, eave + 4.61, vermilion);
    band(w * 0.696, d * 0.668, eave + 4.28, eave + 4.656, gold);
    canopy(w * 0.797, d * 0.764, eave + 4.678, 3.641, 1.22);
    for (let j = 0; j < 3; j++) band(4.495, d - 0.159 - j * 0.496, 0, 0.146 * (j + 1), granite);
  }
}

// Building positions and scale come from OSM. Roof profiles, colours and
// heights are approximate. Batch the entire courtyard in one draw call.
export function createCompounds(night: { value: number }): T.Group {
  const m = new Joinery(night, (_p, color) => (color === paper ? 0.837 : 0));
  for (const outline of compounds) {
    const spans = wings.get(outline) ?? [[0, 1, 2]];
    for (const [a, b, c] of spans) hall(m, outline[a], outline[b], outline[c], outline === ways[1481178595]);
  }
  return new T.Group().add(m.mesh(true, (_x, h) => Math.min(1, 0.616 + Math.max(0, h - level) * 0.203)));
}
