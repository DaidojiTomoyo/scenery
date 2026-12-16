import * as T from "three";
import { Joinery, lift, point } from "@/models/joinery";
import { bayBridge, bridgeLength, bridgeLevel, bridgeWidth } from "../config/harbour";
import { path } from "../config/routes";
import { edges } from "../paving";

// OSM way 1107873414 supplies the curved alignment. Span lengths, the
// section of the concrete beam, the barriers and the luminaires are
// estimates. The road surface itself belongs to the harbour paving.
const underside = 0x676a67,
  concrete = 0xa7a69e,
  pale = 0xc2c1b8;
const steel = 0x7d8889,
  cap = 0xadb5b5,
  dark = 0x414b50;
const reflector = 0xe5af45,
  lamp = 0xffe5ac;
const half = bridgeWidth / 2;
const signs = [-1, 1];
const base = point(bayBridge[0][0], 0, bayBridge[0][1]);

// Retain the paving's exact mitres, including the slightly longer outer
// edge on a bend. The local origin keeps details near the waterline stable.
function stations() {
  const list = edges(path(bayBridge, bridgeWidth, "road")).map(({ left, right, distance }) => {
    const centre = left.clone().lerp(right, 0.5).sub(base);
    centre.y = bridgeLevel(distance);
    const across = left.clone().sub(right).divideScalar(bridgeWidth);
    return { centre, across, distance };
  });
  const at = (distance: number) => {
    const i = list.findIndex((s) => s.distance >= distance);
    if (i <= 0) return i === 0 ? list[0] : list[list.length - 1];
    const a = list[i - 1],
      b = list[i],
      t = (distance - a.distance) / (b.distance - a.distance);
    return {
      centre: a.centre.clone().lerp(b.centre, t),
      across: a.across.clone().lerp(b.across, t),
      distance,
    };
  };
  return { list, at };
}

type Station = ReturnType<typeof stations>["list"][number];
function pos(s: Station, u: number, h: number, t = 0) {
  const { centre: c, across: n } = s;
  return point(c.x + n.x * u - n.z * t, c.y + h, c.z + n.z * u + n.x * t);
}

// Number pairs are lateral and vertical distances from the asphalt centre.
// The last entry gives the colour of the face to the next pair.
type Course = [number, number, number];
const girder: Course[] = [
  [half - 0.407, -0.045, 0x8b8b82],
  [half - 0.407, 0.134, concrete],
  [half - 0.358, 0.184, pale],
  [half - 0.036, 0.184, pale],
  [half, 0.152, concrete],
  [half, -0.075, 0x62655f],
  [half - 0.014, -0.121, concrete],
  [half - 0.014, -0.321, underside],
  [half - 0.183, -0.337, 0x50544f],
  [half - 0.222, -0.31, underside],
  [half - 0.883, -0.368, 0x888b83],
  [half - 1.217, -0.902, 0x777b76],
  [half - 1.278, -0.978, underside],
];
// Folded steel impact rail. The top rail is a separate closed section.
const barrier: Course[] = [
  [half - 0.183, 0.466, dark],
  [half - 0.301, 0.466, steel],
  [half - 0.346, 0.527, cap],
  [half - 0.346, 0.574, steel],
  [half - 0.301, 0.631, steel],
  [half - 0.346, 0.689, cap],
  [half - 0.346, 0.739, steel],
  [half - 0.301, 0.801, cap],
  [half - 0.183, 0.801, steel],
  [half - 0.183, 0.466, dark],
];
const handrail: Course[] = [
  [half - 0.261, 0.978, dark],
  [half - 0.109, 0.978, steel],
  [half - 0.109, 1.058, cap],
  [half - 0.126, 1.075, cap],
  [half - 0.246, 1.075, steel],
  [half - 0.261, 1.058, steel],
  [half - 0.261, 0.978, dark],
];

function span(m: Joinery, a: Station, b: Station) {
  for (const sign of signs) {
    for (const profile of [girder, barrier, handrail]) {
      for (let i = 1; i < profile.length; i++) {
        const [u, h, color] = profile[i - 1],
          [v, y] = profile[i];
        m.face(
          pos(a, sign * u, h),
          pos(b, sign * u, h),
          pos(b, sign * v, y),
          pos(a, sign * v, y),
          color,
          undefined,
          "stone",
        );
      }
    }
  }
  const r = half - 1.278;
  m.face(
    pos(a, r, -0.978),
    pos(b, r, -0.978),
    pos(b, -r, -0.978),
    pos(a, -r, -0.978),
    underside,
    undefined,
    "stone",
  );
}

function abutment(m: Joinery, s: Station) {
  const r = half - 0.036;
  m.face(pos(s, r, 0), pos(s, r, -1.28), pos(s, -r, -1.28), pos(s, -r, 0), concrete, undefined, "stone");
  for (const side of signs) {
    for (const [a, b, y, h, color] of [
      [half - 0.401, half, 0.172, -0.277, concrete],
      [half - 0.346, half - 0.184, 0.797, 0.469, steel],
      [half - 0.26, half - 0.11, 1.07, 0.979, steel],
    ]) {
      m.face(
        pos(s, side * a, h),
        pos(s, side * b, h),
        pos(s, side * b, y),
        pos(s, side * a, y),
        color,
        undefined,
        "stone",
      );
    }
  }
}

function post(m: Joinery, s: Station, side: number, marker: boolean) {
  const u = side * (half - 0.173);
  m.beam(pos(s, u, 0.218, -0.133), pos(s, u, 0.218, 0.133), 0.164, steel);
  // Rotate the square posts with the curve so the reflectors remain flush.
  for (const sign of signs) {
    const v = u + sign * 0.059,
      t = sign * 0.059;
    m.face(
      pos(s, v, 0.248, -0.059),
      pos(s, v, 0.248, 0.059),
      pos(s, v, 1, 0.059),
      pos(s, v, 1, -0.059),
      dark,
    );
    m.face(
      pos(s, u - 0.059, 0.248, t),
      pos(s, u + 0.059, 0.248, t),
      pos(s, u + 0.059, 1, t),
      pos(s, u - 0.059, 1, t),
      steel,
    );
    if (!marker) continue;
    const p = (x: number, h: number) => pos(s, u + x, h, sign * 0.063);
    m.face(p(-0.041, 0.839), p(0.041, 0.839), p(0.041, 0.945), p(-0.041, 0.945), reflector);
  }
}

function support(m: Joinery, s: Station) {
  const columnTop = s.centre.y - 1.681;
  for (const side of signs) {
    const u = side * bridgeWidth * 0.245;
    const axis = pos(s, u, 0).setY(0);
    m.turn(axis, 16, 0x928774, [-0.953, 0.529], [columnTop - 0.179, 0.482], [columnTop, 0.61]);
    if (columnTop > 0.238) {
      m.turn(axis, 16, 0x77786f, [-0.089, 0.534], [0.092, 0.524], [0.215, 0.502]);
    }
    m.beam(pos(s, u, -1.08, -0.32), pos(s, u, -1.08, 0.32), 0.245, dark);
    // A recessed transverse seam runs over each line of bearings.
    const seam = (h: number, t: number) => pos(s, side * (half + 0.005), h, t);
    m.face(seam(-0.319, -0.02), seam(-0.319, 0.02), seam(0.138, 0.02), seam(0.138, -0.02), 0x515653);
    // Narrow drip outlet under the cantilever.
    const pipe = pos(s, side * (half - 0.412), -0.299);
    m.pole(pipe, lift(pipe, -0.362), 0.065, 0x626c6a, 8);
  }
  const r = half - 0.915;
  m.beam(pos(s, -r, -1.514), pos(s, r, -1.514), 0.684, 0x928774);
  for (const side of signs) {
    const lip = (u: number, h: number) => pos(s, u, h, side * 0.348);
    m.face(lip(-r, -1.289), lip(r, -1.289), lip(r, -1.211), lip(-r, -1.211), underside);
  }
}

function streetLight(m: Joinery, s: Station, side: number) {
  const root = side * (half - 0.197);
  const p = (across: number, y: number) => pos(s, root - side * across, y);
  m.turn(p(0, 0.174), 8, dark, [0, 0.173], [0.182, 0.173], [0.279, 0.148], [0.928, 0.135], [1.047, 0.101]);
  m.pole(p(0, 1.157), p(0, 6.724), 0.101, cap, 10, 0.063);
  const bend = (i: number) => {
    const t = (i * Math.PI) / 16;
    return p(0.673 * (1 - Math.cos(t)), 6.721 + 0.661 * Math.sin(t));
  };
  for (let i = 0; i < 8; i++) m.pole(bend(i), bend(i + 1), 0.066, cap, 7);
  m.pole(bend(8), p(1.485, 7.454), 0.066, cap, 7, 0.051);
  m.beam(p(1.382, 7.449), p(2.19, 7.498), 0.191, dark);
  m.beam(p(1.496, 7.346), p(2.126, 7.381), 0.086, lamp);
}

export function createLakeBridge(night: { value: number }): T.Object3D {
  const { list, at } = stations();
  const count = Math.max(1, Math.round(bridgeLength / 30));
  const lights = Array.from({ length: count }, (_, i) => at((bridgeLength * (i + 0.5)) / count));
  // Bake a soft pool of light into the rails, without introducing a light
  // per pole in either the main scene or the reflected view.
  const m = new Joinery(night, (p, color) => {
    if (color === lamp) return 4.82;
    if (color === reflector) return 0.187;
    let glow = 0;
    for (const { centre } of lights) {
      if (p.y < centre.y) continue;
      const d = p.distanceToSquared(centre);
      if (d < 184) glow = Math.max(glow, 0.249 * (1 - d / 184) ** 3);
    }
    return glow;
  });
  for (let i = 1; i < list.length; i++) span(m, list[i - 1], list[i]);
  for (const d of [0, bridgeLength]) abutment(m, at(d));

  const spans = Math.max(1, Math.round(bridgeLength / 20));
  for (let i = 1; i < spans; i++) support(m, at((bridgeLength * i) / spans));
  const bays = Math.max(1, Math.round(bridgeLength / 2.32));
  for (let i = 0; i <= bays; i++) {
    const s = at(0.16 + ((bridgeLength - 0.32) * i) / bays);
    for (const side of signs) post(m, s, side, i % 3 === 0);
  }
  lights.forEach((s, i) => streetLight(m, s, i % 2 ? 1 : -1));
  const bridge = m.mesh(true, (_x, y) => Math.min(1, 0.542 + Math.max(0, y) * 0.612));
  bridge.position.copy(base);
  return bridge;
}
