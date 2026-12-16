#!/usr/bin/env node
/**
 * Generate museum-grade, UV-mapped, vertex-AO-baked binary glTF 2.0 (.glb) landmark models
 * for Beijing's Summer Palace (颐和园).
 *
 * All full-colour photographic PBR textures live in Cloudflare R2 (`summer-palace/textures/*.webp`),
 * so textured buckets emit neutral-white + baked ambient occlusion & subtle mineral variation
 * in COLOR_0 (preventing double-darkening), while exact 0..1 bay UVs map photographic lattice
 * doors (`palace-lattice.webp`) and Marble Boat stained-glass bays (`marble-window.webp`).
 *
 * Run:
 *   pnpm exec tsx scripts/summer-palace/build-models.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import * as T from "three";

const ROOT = resolve(import.meta.dirname, "../..");
const OUT_DIR = resolve(ROOT, "public/summer-palace/models");
mkdirSync(OUT_DIR, { recursive: true });

const TAU = Math.PI * 2;
const UP = new T.Vector3(0, 1, 0);
const pt = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const radial = (a: number, r: number, y: number) => pt(r * Math.cos(a), y, r * Math.sin(a));
const lift = (p: T.Vector3, h: number) => pt(p.x, p.y + h, p.z);

// Neutral-calibrated tints for photographic PBR maps + pigmented tints for timber & bronze
const PAL = {
  // Neutral micro-variations for photographic roof tile textures (never double-darken!)
  goldTile: [0xffffff, 0xf7f1e6, 0xfffaf0, 0xf0e9dc],
  greenTile: [0xffffff, 0xf2faf4, 0xf8fff9, 0xe8f3ec],
  greyTile: [0xffffff, 0xf2f4f5, 0xebeeef, 0xf7f8f8],
  // Pigmented colours for greyscale timber & metal buckets
  vermilion: 0x9e2920,
  crimson: 0x872118,
  deepRed: 0x5c1813,
  beamGreen: 0x265e49,
  goldTrim: 0xf4dc94,
  // Neutral AO-modulated bases for photographic stone/marble/wall/window maps
  marble: 0xfcfaf6,
  marbleShade: 0xe6e1d7,
  marbleDark: 0xcbc6bc,
  granite: 0xf5f4f0,
  graniteDark: 0xd6d4ce,
  palaceWall: 0xfaf5f2,
  plinthRed: 0xeedcd6,
  windowWhite: 0xffffff,
  brass: 0xe4b850,
  bronze: 0x9c7b48,
};

type MatKind =
  | "marble"
  | "stone"
  | "timber"
  | "wall"
  | "paint"
  | "glazedGold"
  | "glazedGreen"
  | "glazedGrey"
  | "metal"
  | "glow";

let seed = 17509;
function jitter() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return 0.96 + (seed / 4294967296) * 0.08;
}

class Bucket {
  positions: number[] = [];
  uvs: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  private c = new T.Color();

  /**
   * Add a quad (or triangle if a === d) with optional bottom-to-top vertical AO gradient
   * (aoBottom darkens ground contact; aoTop darkens under-eave overhangs).
   */
  face(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    d: T.Vector3,
    hex: number,
    shade = 1,
    uvScaleU = 0.28,
    uvScaleV = 0.28,
    explicitUv?: [number, number, number, number, number, number, number, number],
    aoBottom = 1,
    aoTop = 1,
  ) {
    const start = this.positions.length / 3;
    const col = this.c.setHex(hex);
    const tri = a === d;
    const pts = tri ? [a, b, c] : [a, b, c, d];
    const aos = tri ? [aoBottom, aoBottom, aoTop] : [aoBottom, aoBottom, aoTop, aoTop];
    const j = jitter();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const s = shade * aos[i] * j;
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(Math.min(1, col.r * s), Math.min(1, col.g * s), Math.min(1, col.b * s));
    }
    if (explicitUv) {
      this.uvs.push(explicitUv[0], explicitUv[1], explicitUv[2], explicitUv[3], explicitUv[4], explicitUv[5]);
      if (!tri) this.uvs.push(explicitUv[6], explicitUv[7]);
    } else {
      const w = a.distanceTo(b) * uvScaleU;
      const h = (tri ? b.distanceTo(c) : a.distanceTo(d)) * uvScaleV;
      this.uvs.push(0, 0, w, 0, w, h);
      if (!tri) this.uvs.push(0, h);
    }
    this.indices.push(start, start + 1, start + 2);
    if (!tri) this.indices.push(start, start + 2, start + 3);
  }

  box(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    hex: number,
    shade = 1,
    uvScale = 0.28,
    aoBot = 0.86,
    aoTop = 1.0,
  ) {
    const hx = sx / 2,
      hy = sy / 2,
      hz = sz / 2;
    const v = [
      pt(cx - hx, cy - hy, cz - hz),
      pt(cx + hx, cy - hy, cz - hz),
      pt(cx + hx, cy + hy, cz - hz),
      pt(cx - hx, cy + hy, cz - hz),
      pt(cx - hx, cy - hy, cz + hz),
      pt(cx + hx, cy - hy, cz + hz),
      pt(cx + hx, cy + hy, cz + hz),
      pt(cx - hx, cy + hy, cz + hz),
    ];
    this.face(v[4], v[5], v[6], v[7], hex, shade, uvScale, uvScale, undefined, aoBot, aoTop);
    this.face(v[1], v[0], v[3], v[2], hex, shade * 0.92, uvScale, uvScale, undefined, aoBot, aoTop);
    this.face(v[5], v[1], v[2], v[6], hex, shade * 0.95, uvScale, uvScale, undefined, aoBot, aoTop);
    this.face(v[0], v[4], v[7], v[3], hex, shade * 0.95, uvScale, uvScale, undefined, aoBot, aoTop);
    this.face(v[7], v[6], v[2], v[3], hex, shade * 1.03, uvScale, uvScale, undefined, 1, 1);
    this.face(v[0], v[1], v[5], v[4], hex, shade * 0.66, uvScale, uvScale, undefined, 0.8, 0.8);
  }

  /** Horizontal painted frieze band whose V spans 0..1 cleanly so Suzhou photo repeats seamlessly */
  friezeBox(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, hex = 0xffffff, bayLen = 4.6) {
    const hx = sx / 2,
      hy = sy / 2,
      hz = sz / 2;
    const v = [
      pt(cx - hx, cy - hy, cz - hz),
      pt(cx + hx, cy - hy, cz - hz),
      pt(cx + hx, cy + hy, cz - hz),
      pt(cx - hx, cy + hy, cz - hz),
      pt(cx - hx, cy - hy, cz + hz),
      pt(cx + hx, cy - hy, cz + hz),
      pt(cx + hx, cy + hy, cz + hz),
      pt(cx - hx, cy + hy, cz + hz),
    ];
    const ux = Math.max(1, Math.round(sx / bayLen));
    const uz = Math.max(1, Math.round(sz / bayLen));
    // Under-eave top shadow baked gently (aoTop = 0.78) so eaves cast believable occlusion!
    this.face(v[4], v[5], v[6], v[7], hex, 1, 1, 1, [0, 0, ux, 0, ux, 1, 0, 1], 0.98, 0.76);
    this.face(v[1], v[0], v[3], v[2], hex, 0.94, 1, 1, [0, 0, ux, 0, ux, 1, 0, 1], 0.98, 0.76);
    this.face(v[5], v[1], v[2], v[6], hex, 0.96, 1, 1, [0, 0, uz, 0, uz, 1, 0, 1], 0.98, 0.76);
    this.face(v[0], v[4], v[7], v[3], hex, 0.96, 1, 1, [0, 0, uz, 0, uz, 1, 0, 1], 0.98, 0.76);
    this.face(v[7], v[6], v[2], v[3], hex, 0.8, 0.25, 0.25);
    this.face(v[0], v[1], v[5], v[4], hex, 0.62, 0.25, 0.25);
  }

  pole(a: T.Vector3, b: T.Vector3, r0: number, hex: number, sides = 10, r1 = r0, shade = 1) {
    const axis = b.clone().sub(a).normalize();
    const u = new T.Vector3().crossVectors(axis, Math.abs(axis.y) > 0.99 ? pt(1, 0, 0) : UP).normalize();
    const v = new T.Vector3().crossVectors(axis, u);
    const len = a.distanceTo(b);
    const vertical = Math.abs(axis.y) > 0.85;
    const rim = (i: number) => {
      const t = (TAU * (i + 0.5)) / sides;
      return u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
    };
    const base: T.Vector3[] = [],
      top: T.Vector3[] = [];
    let prev = rim(0);
    const circ = TAU * r0;
    for (let i = 1; i <= sides; i++) {
      const next = rim(i);
      const p = a.clone().addScaledVector(prev, r0),
        q = a.clone().addScaledVector(next, r0);
      const s = b.clone().addScaledVector(prev, r1),
        r = b.clone().addScaledVector(next, r1);
      const u0 = ((i - 1) / sides) * circ * 0.6;
      const u1 = (i / sides) * circ * 0.6;
      // Subtle contact shadow at both base & top of vertical columns (under eaves & against plinth)
      this.face(
        p,
        s,
        r,
        q,
        hex,
        shade,
        1,
        1,
        [u0, 0, u0, len * 0.35, u1, len * 0.35, u1, 0],
        vertical ? 0.84 : 0.94,
        vertical ? 0.82 : 0.94,
      );
      base.push(p);
      top.push(s);
      prev = next;
    }
    for (let i = 1; i < sides - 1; i++) {
      this.face(base[0], base[i + 1], base[i], base[0], hex, shade * 0.78);
      this.face(top[0], top[i], top[i + 1], top[0], hex, shade * 1.02);
    }
  }

  beam(a: T.Vector3, b: T.Vector3, w: number, hex: number, shade = 1) {
    this.pole(a, b, w * Math.SQRT1_2, hex, 4, w * Math.SQRT1_2, shade);
  }

  turn(
    center: T.Vector3,
    sides: number,
    hex: number,
    angleOffset: number,
    profile: [number, number][],
    shade = 1,
    uvScale = 0.24,
    fitV = false,
  ) {
    const ring = (i: number) => {
      const [h, r] = profile[i];
      return Array.from({ length: sides }, (_, k) => radial(angleOffset + (k * TAU) / sides, r, h).add(center));
    };
    let a = ring(0);
    const totalH = Math.max(0.01, Math.abs(profile[profile.length - 1][0] - profile[0][0]));
    for (let i = 1; i < profile.length; i++) {
      const b = ring(i);
      const v0 = fitV ? (profile[i - 1][0] - profile[0][0]) / totalH : profile[i - 1][0] * uvScale;
      const v1 = fitV ? (profile[i][0] - profile[0][0]) / totalH : profile[i][0] * uvScale;
      const ao0 = i === 1 ? 0.78 : 0.96;
      const ao1 = i === profile.length - 1 ? 0.9 : 1.0;
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        const sideLen = a[j].distanceTo(a[k]);
        const uSpan = fitV ? Math.max(1, Math.round(sideLen / 4.6)) : sideLen * uvScale;
        this.face(a[j], b[j], b[k], a[k], hex, shade, 1, 1, [0, v0, 0, v1, uSpan, v1, uSpan, v0], ao0, ao1);
        if (i === 1) {
          const bot = lift(center, profile[0][0]);
          this.face(bot, a[j], a[k], bot, hex, shade * 0.72);
        }
        if (i === profile.length - 1) {
          const top = lift(center, profile[i][0]);
          this.face(top, b[k], b[j], top, hex, shade * 1.03);
        }
      }
      a = b;
    }
  }

  buildGeometry(): T.BufferGeometry | null {
    if (!this.indices.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    g.dispose();
    return flat;
  }
}

class ImperialModel {
  buckets: Record<MatKind, Bucket> = {
    marble: new Bucket(),
    stone: new Bucket(),
    timber: new Bucket(),
    wall: new Bucket(),
    paint: new Bucket(),
    glazedGold: new Bucket(),
    glazedGreen: new Bucket(),
    glazedGrey: new Bucket(),
    metal: new Bucket(),
    glow: new Bucket(),
  };

  private roofBucket(kind: "gold" | "green" | "grey"): Bucket {
    return kind === "gold"
      ? this.buckets.glazedGold
      : kind === "green"
        ? this.buckets.glazedGreen
        : this.buckets.glazedGrey;
  }

  /** Sweeping curved polygonal Qing roof with photographic tile UVs, shadowed eave soffit, exposed rafter fascia & ridge beasts */
  polyRoof(opts: {
    sides: number;
    y: number;
    inner: number;
    outer: number;
    rise: number;
    sweep: number;
    tileKind: "gold" | "green" | "grey";
    tiles: number[];
    trimKind?: "gold" | "green" | "grey";
    trimHex?: number;
    ridgeHex?: number;
    angleOffset?: number;
    cols?: number;
    rows?: number;
    beasts?: boolean;
  }) {
    const {
      sides,
      y,
      inner,
      outer,
      rise,
      sweep,
      tileKind,
      tiles,
      trimKind = "green",
      trimHex = PAL.greenTile[0],
      ridgeHex = PAL.goldTrim,
      angleOffset = Math.PI / sides,
      cols = 10,
      rows = 5,
      beasts = true,
    } = opts;
    const mainB = this.roofBucket(tileKind);
    const trimB = this.roofBucket(trimKind);
    const timber = this.buckets.timber;
    const paint = this.buckets.paint;
    const thickness = 0.28;

    for (let f = 0; f < sides; f++) {
      const a = angleOffset + (f * TAU) / sides;
      const b = angleOffset + ((f + 1) * TAU) / sides;
      const surf = (t: number, s: number) => {
        const corner = (2 * s - 1) ** 4;
        const radius = inner + (outer - inner) * t + 0.24 * corner * t ** 3.4;
        const h = y + rise * (1 - t) ** 1.72 + sweep * corner * t ** 2.75;
        const flute = Math.round(s * cols) % 2 ? 0.032 : 0;
        return radial(a, radius, h + flute).lerp(radial(b, radius, h + flute), s);
      };
      const slopeLen = Math.hypot(outer - inner, rise);
      const avgArc = ((inner + outer) * Math.PI) / sides;
      const tileColsU = Math.max(1.5, avgArc * 0.36);
      const tileRowsV = Math.max(1, slopeLen * 0.36);

      for (let i = 0; i < rows; i++) {
        const t0 = i / rows,
          t1 = (i + 1) / rows;
        for (let j = 0; j < cols; j++) {
          const s0 = j / cols,
            s1 = (j + 1) / cols;
          const p = surf(t0, s0),
            q = surf(t1, s0),
            r = surf(t1, s1),
            u = surf(t0, s1);
          const isTrim = i === rows - 1;
          const target = isTrim ? trimB : mainB;
          const hex = isTrim ? trimHex : tiles[(j + f) % tiles.length];
          target.face(p, q, r, u, hex, 1, 1, 1, [
            s0 * tileColsU,
            t0 * tileRowsV,
            s0 * tileColsU,
            t1 * tileRowsV,
            s1 * tileColsU,
            t1 * tileRowsV,
            s1 * tileColsU,
            t0 * tileRowsV,
          ]);
          if (isTrim) {
            timber.face(q, r, lift(r, -thickness), lift(q, -thickness), PAL.beamGreen, 0.78);
            paint.face(lift(p, -thickness), lift(q, -thickness), lift(r, -thickness), lift(u, -thickness), 0xb8c4c4, 0.56);
          }
        }
        mainB.beam(lift(surf(t0, 0), 0.09), lift(surf(t1, 0), 0.09), 0.26, ridgeHex, 0.96);
      }

      const tip = surf(1, 0);
      const hook = radial(a, outer + 0.52, tip.y + 0.56);
      mainB.pole(tip, hook, 0.12, ridgeHex, 6, 0.03);
      if (beasts && outer > 4.5) {
        for (let k = 0; k < 5; k++) {
          const bt = 0.92 - k * 0.058;
          const bp = lift(surf(bt, 0), 0.19);
          const h = k === 0 ? 0.42 : 0.28 - k * 0.025;
          mainB.box(bp.x, bp.y + h * 0.5, bp.z, 0.16, h, 0.16, ridgeHex, 1.0);
        }
      }
    }
  }

  /** Sweeping rectangular imperial hip-and-gable / hipped roof */
  rectRoof(opts: {
    cx?: number;
    cz?: number;
    y: number;
    w: number;
    d: number;
    rise: number;
    ridgeW: number;
    sweep?: number;
    tileKind: "gold" | "green" | "grey";
    tiles: number[];
    trimKind?: "gold" | "green" | "grey";
    trimHex?: number;
    ridgeHex?: number;
    beasts?: boolean;
  }) {
    const {
      cx = 0,
      cz = 0,
      y,
      w,
      d,
      rise,
      ridgeW,
      sweep = 0.78,
      tileKind,
      tiles,
      trimKind = "green",
      trimHex = PAL.greenTile[0],
      ridgeHex = PAL.goldTrim,
      beasts = true,
    } = opts;
    const mainB = this.roofBucket(tileKind);
    const trimB = this.roofBucket(trimKind);
    const timber = this.buckets.timber;
    const rows = 5;
    const colsX = 16;
    const colsZ = 8;
    const hw = w / 2,
      hd = d / 2,
      hr = ridgeW / 2;
    const tileU_X = Math.max(2.5, w * 0.36);
    const tileU_Z = Math.max(1.8, d * 0.36);
    const tileV = Math.max(1.5, Math.hypot(hd, rise) * 0.36);

    for (const side of [-1, 1]) {
      const surf = (t: number, s: number) => {
        const u = 2 * s - 1;
        const xSpan = hr + (hw - hr) * t;
        const x = cx + u * xSpan;
        const z = cz + side * (hd * t);
        const corner = u ** 4;
        const h = y + rise * (1 - t) ** 1.72 + sweep * corner * t ** 2.6;
        return pt(x, h, z);
      };
      for (let i = 0; i < rows; i++) {
        const t0 = i / rows,
          t1 = (i + 1) / rows;
        for (let j = 0; j < colsX; j++) {
          const s0 = j / colsX,
            s1 = (j + 1) / colsX;
          const p = surf(t0, s0),
            q = surf(t1, s0),
            r = surf(t1, s1),
            u = surf(t0, s1);
          const isTrim = i === rows - 1;
          const target = isTrim ? trimB : mainB;
          target.face(p, q, r, u, isTrim ? trimHex : tiles[j % tiles.length], 1, 1, 1, [
            s0 * tileU_X,
            t0 * tileV,
            s0 * tileU_X,
            t1 * tileV,
            s1 * tileU_X,
            t1 * tileV,
            s1 * tileU_X,
            t0 * tileV,
          ]);
          if (isTrim) {
            timber.face(q, r, lift(r, -0.28), lift(q, -0.28), PAL.beamGreen, 0.78);
            timber.face(lift(p, -0.28), lift(q, -0.28), lift(r, -0.28), lift(u, -0.28), PAL.deepRed, 0.62);
          }
        }
      }
      for (const sx of [-1, 1]) {
        const s = sx < 0 ? 0 : 1;
        for (let i = 0; i < rows; i++) {
          mainB.beam(lift(surf(i / rows, s), 0.1), lift(surf((i + 1) / rows, s), 0.1), 0.25, ridgeHex);
        }
        if (beasts && w > 8) {
          for (let k = 0; k < 5; k++) {
            const bt = 0.93 - k * 0.062;
            const bp = lift(surf(bt, s), 0.2);
            const h = k === 0 ? 0.44 : 0.28 - k * 0.02;
            mainB.box(bp.x, bp.y + h * 0.5, bp.z, 0.18, h, 0.18, ridgeHex, 1.0);
          }
        }
      }
    }

    for (const side of [-1, 1]) {
      const surf = (t: number, s: number) => {
        const u = 2 * s - 1;
        const x = cx + side * (hr + (hw - hr) * t);
        const z = cz + u * (hd * t);
        const corner = u ** 4;
        const h = y + rise * (1 - t) ** 1.72 + sweep * corner * t ** 2.6;
        return pt(x, h, z);
      };
      for (let i = 0; i < rows; i++) {
        const t0 = i / rows,
          t1 = (i + 1) / rows;
        for (let j = 0; j < colsZ; j++) {
          const s0 = j / colsZ,
            s1 = (j + 1) / colsZ;
          const p = surf(t0, s0),
            q = surf(t1, s0),
            r = surf(t1, s1),
            u = surf(t0, s1);
          const isTrim = i === rows - 1;
          const target = isTrim ? trimB : mainB;
          target.face(p, q, r, u, isTrim ? trimHex : tiles[j % tiles.length], 1, 1, 1, [
            s0 * tileU_Z,
            t0 * tileV,
            s0 * tileU_Z,
            t1 * tileV,
            s1 * tileU_Z,
            t1 * tileV,
            s1 * tileU_Z,
            t0 * tileV,
          ]);
          if (isTrim) {
            timber.face(q, r, lift(r, -0.28), lift(q, -0.28), PAL.beamGreen, 0.78);
          }
        }
      }
    }

    mainB.beam(pt(cx - hr, y + rise + 0.16, cz), pt(cx + hr, y + rise + 0.16, cz), 0.34, ridgeHex);
    for (const sx of [-1, 1]) {
      const fx = cx + sx * (hr - 0.12);
      mainB.box(fx, y + rise + 0.42, cz, 0.38, 0.56, 0.28, ridgeHex, 1.0);
      mainB.box(fx - sx * 0.14, y + rise + 0.72, cz, 0.24, 0.26, 0.22, ridgeHex, 1.02);
    }
  }

  /** Tiered Qing dougong bracket clusters (斗拱) beneath roof eaves */
  dougongLine(a: T.Vector3, b: T.Vector3, y: number, spacing = 1.4, depth = 0.55) {
    const paint = this.buckets.paint;
    const timber = this.buckets.timber;
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.max(2, Math.round(dist / spacing));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      paint.box(x, y, z, 0.26, 0.26, depth, 0xd8e0de, 0.88);
      timber.box(x, y + 0.2, z, 0.42, 0.18, depth * 1.35, PAL.beamGreen, 0.84);
    }
  }

  /** Carved Hanbaiyu marble balustrade with bottom curb, recessed panels, handrail, and lotus-bud posts */
  marbleRailLine(a: T.Vector3, b: T.Vector3, height = 1.08, spacing = 1.85) {
    const mb = this.buckets.marble;
    const dist = a.distanceTo(b);
    const count = Math.max(1, Math.round(dist / spacing));
    mb.beam(lift(a, 0.11), lift(b, 0.11), 0.26, PAL.marbleShade, 0.9);
    mb.beam(lift(a, 0.26), lift(b, 0.26), 0.17, PAL.marble, 0.96);
    mb.beam(lift(a, height - 0.07), lift(b, height - 0.07), 0.21, PAL.marble, 1.02);
    const dx = (b.x - a.x) / (dist || 1);
    const dz = (b.z - a.z) / (dist || 1);
    const nx = -dz * 0.065;
    const nz = dx * 0.065;
    for (const s of [-1, 1]) {
      const oa = pt(a.x + nx * s, a.y, a.z + nz * s);
      const ob = pt(b.x + nx * s, b.y, b.z + nz * s);
      mb.face(
        lift(oa, 0.24),
        lift(ob, 0.24),
        lift(ob, height - 0.14),
        lift(oa, height - 0.14),
        PAL.marble,
        0.96,
        0.45,
        0.45,
        undefined,
        0.86,
        0.98,
      );
    }
    for (let i = 0; i <= count; i++) {
      const p = a.clone().lerp(b, i / count);
      mb.pole(p, lift(p, height + 0.12), 0.125, PAL.marble, 4);
      mb.turn(p, 8, PAL.marble, Math.PI / 8, [
        [height + 0.12, 0.148],
        [height + 0.17, 0.105],
        [height + 0.25, 0.138],
        [height + 0.34, 0.085],
        [height + 0.4, 0.02],
      ]);
    }
  }

  /**
   * Photographic carved palace lattice door / Marble Boat window bay with exact 0..1 UVs
   * (so `palace-lattice.webp` or `marble-window.webp` maps cleanly edge-to-edge) plus 3D recessed framing.
   */
  photoWindowBay(a: T.Vector3, b: T.Vector3, height: number, frameHex: number, frameBucket: Bucket, repeatU = 1) {
    const glow = this.buckets.glow;
    glow.face(
      a,
      b,
      lift(b, height),
      lift(a, height),
      PAL.windowWhite,
      1,
      1,
      1,
      [0, 0, repeatU, 0, repeatU, 1, 0, 1],
      0.88,
      0.84,
    );
    // Crisp 3D outer timber/marble frame giving real depth relief
    frameBucket.beam(a, lift(a, height), 0.13, frameHex, 0.94);
    frameBucket.beam(b, lift(b, height), 0.13, frameHex, 0.94);
    frameBucket.beam(lift(a, height), lift(b, height), 0.14, frameHex, 0.9);
    frameBucket.beam(a, b, 0.12, frameHex, 0.86);
  }

  /** Sculpted courtyard bronze incense burner (铜鼎) */
  bronzeUrn(x: number, y: number, z: number, scale = 1) {
    const met = this.buckets.metal;
    const mb = this.buckets.marble;
    mb.turn(pt(x, y, z), 8, PAL.marble, Math.PI / 8, [
      [0, 0.95 * scale],
      [0.45 * scale, 0.85 * scale],
      [0.65 * scale, 0.72 * scale],
    ]);
    met.turn(pt(x, y + 0.65 * scale, z), 10, PAL.bronze, 0, [
      [0, 0.42 * scale],
      [0.55 * scale, 0.68 * scale],
      [1.05 * scale, 0.76 * scale],
      [1.38 * scale, 0.58 * scale],
      [1.62 * scale, 0.65 * scale],
      [2.15 * scale, 0.34 * scale],
      [2.45 * scale, 0.08 * scale],
    ]);
  }

  /** Sculpted Qing guardian bronze lion (铜狮) on marble pedestal */
  guardianLion(x: number, y: number, z: number, facingZ = 1) {
    const mb = this.buckets.marble;
    const met = this.buckets.metal;
    mb.box(x, y + 0.55, z, 1.55, 1.1, 2.05, PAL.marbleShade);
    mb.box(x, y + 1.25, z, 1.35, 0.32, 1.82, PAL.marble);
    const ly = y + 1.42;
    met.box(x, ly + 0.48, z - facingZ * 0.16, 0.78, 0.85, 1.05, PAL.bronze);
    met.box(x, ly + 0.95, z + facingZ * 0.25, 0.72, 0.78, 0.72, PAL.bronze, 1.06);
    met.turn(pt(x, ly + 1.28, z + facingZ * 0.36), 8, PAL.bronze, 0, [
      [0, 0.38],
      [0.24, 0.42],
      [0.46, 0.32],
      [0.58, 0.12],
    ]);
    for (const sx of [-0.26, 0.26]) {
      met.pole(pt(x + sx, ly, z + facingZ * 0.42), pt(x + sx, ly + 0.82, z + facingZ * 0.32), 0.14, PAL.bronze, 6);
    }
  }

  toGlb(): Buffer {
    const matDefs: Record<MatKind, { name: string; roughness: number; metalness: number }> = {
      marble: { name: "imperial_marble", roughness: 0.72, metalness: 0.02 },
      stone: { name: "imperial_stone", roughness: 0.9, metalness: 0.02 },
      timber: { name: "imperial_timber", roughness: 0.56, metalness: 0.04 },
      wall: { name: "imperial_wall", roughness: 0.86, metalness: 0.02 },
      paint: { name: "imperial_paint", roughness: 0.66, metalness: 0.06 },
      glazedGold: { name: "imperial_glazed_gold", roughness: 0.26, metalness: 0.1 },
      glazedGreen: { name: "imperial_glazed_green", roughness: 0.28, metalness: 0.08 },
      glazedGrey: { name: "imperial_glazed_grey", roughness: 0.72, metalness: 0.03 },
      metal: { name: "imperial_brass", roughness: 0.34, metalness: 0.62 },
      glow: { name: "imperial_window", roughness: 0.34, metalness: 0.08 },
    };

    const chunks: Buffer[] = [];
    let byteOffset = 0;
    const bufferViews: Record<string, unknown>[] = [];
    const accessors: Record<string, unknown>[] = [];
    const materials: Record<string, unknown>[] = [];
    const primitives: Record<string, unknown>[] = [];

    function pushArray(arr: Float32Array, target: number, type: "VEC2" | "VEC3", computeBounds = false) {
      const pad = (4 - (byteOffset % 4)) % 4;
      if (pad) {
        chunks.push(Buffer.alloc(pad));
        byteOffset += pad;
      }
      const raw = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
      const bvIndex = bufferViews.length;
      bufferViews.push({ buffer: 0, byteOffset, byteLength: raw.byteLength, target });
      chunks.push(raw);
      byteOffset += raw.byteLength;

      const stride = type === "VEC2" ? 2 : 3;
      const count = arr.length / stride;
      const acc: Record<string, unknown> = { bufferView: bvIndex, componentType: 5126, count, type };
      if (computeBounds) {
        const min = new Array(stride).fill(Infinity);
        const max = new Array(stride).fill(-Infinity);
        for (let i = 0; i < arr.length; i += stride) {
          for (let k = 0; k < stride; k++) {
            if (arr[i + k] < min[k]) min[k] = arr[i + k];
            if (arr[i + k] > max[k]) max[k] = arr[i + k];
          }
        }
        acc.min = min;
        acc.max = max;
      }
      const accIndex = accessors.length;
      accessors.push(acc);
      return accIndex;
    }

    const order: MatKind[] = [
      "marble",
      "stone",
      "timber",
      "wall",
      "paint",
      "glazedGold",
      "glazedGreen",
      "glazedGrey",
      "metal",
      "glow",
    ];
    for (const kind of order) {
      const geo = this.buckets[kind].buildGeometry();
      if (!geo) continue;
      const pos = geo.getAttribute("position").array as Float32Array;
      const nor = geo.getAttribute("normal").array as Float32Array;
      const uv = geo.getAttribute("uv").array as Float32Array;
      const col = geo.getAttribute("color").array as Float32Array;
      const posAcc = pushArray(pos, 34962, "VEC3", true);
      const norAcc = pushArray(nor, 34962, "VEC3", false);
      const uvAcc = pushArray(uv, 34962, "VEC2", false);
      const colAcc = pushArray(col, 34962, "VEC3", false);
      const matIdx = materials.length;
      const def = matDefs[kind];
      materials.push({
        name: def.name,
        doubleSided: true,
        pbrMetallicRoughness: {
          baseColorFactor: [1, 1, 1, 1],
          roughnessFactor: def.roughness,
          metallicFactor: def.metalness,
        },
      });
      primitives.push({
        attributes: { POSITION: posAcc, NORMAL: norAcc, TEXCOORD_0: uvAcc, COLOR_0: colAcc },
        material: matIdx,
        mode: 4,
      });
      geo.dispose();
    }

    const padBin = (4 - (byteOffset % 4)) % 4;
    if (padBin) {
      chunks.push(Buffer.alloc(padBin));
      byteOffset += padBin;
    }
    const binBuf = Buffer.concat(chunks);

    const gltf = {
      asset: { version: "2.0", generator: "scenery-summer-palace-builder-v3" },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ name: "landmark", mesh: 0 }],
      meshes: [{ name: "landmark_mesh", primitives }],
      materials,
      accessors,
      bufferViews,
      buffers: [{ byteLength: binBuf.byteLength }],
    };

    const jsonRaw = Buffer.from(JSON.stringify(gltf), "utf8");
    const jsonPad = (4 - (jsonRaw.byteLength % 4)) % 4;
    const jsonBuf = jsonPad ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonRaw;

    const totalLength = 12 + 8 + jsonBuf.byteLength + 8 + binBuf.byteLength;
    const out = Buffer.allocUnsafe(totalLength);
    out.writeUInt32LE(0x46546c67, 0);
    out.writeUInt32LE(2, 4);
    out.writeUInt32LE(totalLength, 8);
    out.writeUInt32LE(jsonBuf.byteLength, 12);
    out.writeUInt32LE(0x4e4f534a, 16);
    jsonBuf.copy(out, 20);
    const binOff = 20 + jsonBuf.byteLength;
    out.writeUInt32LE(binBuf.byteLength, binOff);
    out.writeUInt32LE(0x004e4942, binOff + 4);
    binBuf.copy(out, binOff + 8);
    return out;
  }
}

// ---------------------------------------------------------------------------
// 1. 佛香阁 (Tower of Buddhist Incense)
// ---------------------------------------------------------------------------
function buildFoxiangGe() {
  const model = new ImperialModel();
  const st = model.buckets.stone;
  const mb = model.buckets.marble;
  const tm = model.buckets.timber;
  const wl = model.buckets.wall;
  const ptB = model.buckets.paint;
  const gg = model.buckets.glazedGold;
  const met = model.buckets.metal;
  const rot = Math.PI / 8;

  // Massive two-tier Beijing grey granite stone citadel plinth (青灰条石城台)
  st.turn(pt(0, 0, 0), 8, PAL.graniteDark, rot, [
    [-23, 24.5],
    [-11.5, 20.6],
    [-10.8, 21.1],
  ], 1, 0.24);
  st.turn(pt(0, 0, 0), 8, PAL.granite, rot, [
    [-10.8, 20.2],
    [-1.4, 17.2],
    [-0.9, 17.6],
  ], 1, 0.26);
  mb.turn(pt(0, 0, 0), 8, PAL.marbleShade, rot, [
    [-0.9, 17.6],
    [-0.3, 17.3],
  ]);
  mb.turn(pt(0, 0, 0), 8, PAL.marble, rot, [
    [-0.3, 17.4],
    [0.18, 16.9],
  ]);

  for (let i = 0; i < 8; i++) {
    const a = rot + (i * TAU) / 8;
    const b = rot + ((i + 1) * TAU) / 8;
    const p1 = radial(a, 18.2, -8.8).lerp(radial(b, 18.2, -8.8), 0.16);
    const p2 = radial(a, 18.2, -8.8).lerp(radial(b, 18.2, -8.8), 0.84);
    wl.face(p1, p2, lift(p2, 6.2), lift(p1, 6.2), PAL.plinthRed, 0.96, 0.3, 0.3, undefined, 0.85, 0.96);
    mb.beam(lift(p1, 6.2), lift(p2, 6.2), 0.34, PAL.marbleShade);
    const rA = radial(a, 16.5, 0.18);
    const rB = radial(b, 16.5, 0.18);
    if (i !== 2) {
      model.marbleRailLine(rA, rB, 1.15, 2.1);
    } else {
      model.marbleRailLine(rA, rA.clone().lerp(rB, 0.24), 1.15, 1.8);
      model.marbleRailLine(rA.clone().lerp(rB, 0.76), rB, 1.15, 1.8);
    }
  }

  // Twin grand front staircases descending south (+Z)
  for (const sx of [-1, 1]) {
    for (let s = 0; s < 22; s++) {
      const y = -0.25 - s * 0.56;
      const z = 15.6 + s * 0.78;
      st.box(sx * 4.1, y, z, 3.8, 0.62, 0.92, PAL.granite, s % 2 === 0 ? 1 : 0.95);
    }
    mb.beam(pt(sx * 6.05, 0.5, 15.2), pt(sx * 6.05, -11.9, 32.8), 0.46, PAL.marble);
    mb.beam(pt(sx * 2.15, 0.5, 15.2), pt(sx * 2.15, -11.9, 32.8), 0.46, PAL.marble);
    st.box(sx * 4.1, -6.5, 24.0, 4.3, 12.2, 16.5, PAL.graniteDark, 0.88);
  }
  wl.box(0, -5.6, 17.6, 3.6, 6.4, 2.2, PAL.palaceWall, 0.8);
  mb.box(0, -2.3, 18.6, 4.4, 0.6, 0.6, PAL.marble);

  // Three-story, four-eave octagonal imperial tower
  const stories = [
    { y0: 0.18, h: 7.5, coreR: 11.6, colR: 13.4, roofIn: 10.8, roofOut: 17.0, rise: 3.25 },
    { y0: 8.1, h: 6.5, coreR: 9.9, colR: 11.4, roofIn: 9.0, roofOut: 14.8, rise: 2.9 },
    { y0: 15.0, h: 5.9, coreR: 8.3, colR: 9.6, roofIn: 7.3, roofOut: 12.6, rise: 2.65 },
  ];

  for (const [idx, lv] of stories.entries()) {
    wl.turn(pt(0, lv.y0, 0), 8, PAL.palaceWall, rot, [
      [0, lv.coreR],
      [lv.h, lv.coreR],
    ], 0.96, 0.32);

    ptB.turn(
      pt(0, lv.y0 + lv.h - 1.25, 0),
      8,
      0xffffff,
      rot,
      [
        [0, lv.colR + 0.22],
        [0.86, lv.colR + 0.22],
      ],
      1,
      1,
      true,
    );
    tm.turn(pt(0, lv.y0 + lv.h - 0.45, 0), 8, PAL.beamGreen, rot, [
      [0, lv.colR + 0.38],
      [0.48, lv.colR + 0.48],
    ]);

    for (let i = 0; i < 8; i++) {
      const a = rot + (i * TAU) / 8;
      const b = rot + ((i + 1) * TAU) / 8;
      for (const t of [0, 0.33, 0.67]) {
        const base = radial(a, lv.colR, lv.y0).lerp(radial(b, lv.colR, lv.y0), t);
        mb.turn(base, 8, PAL.marble, 0, [
          [0, 0.44],
          [0.24, 0.38],
        ]);
        tm.pole(lift(base, 0.22), lift(base, lv.h), 0.31, PAL.vermilion, 10);
      }
      model.dougongLine(
        radial(a, lv.colR + 0.35, lv.y0 + lv.h - 0.5),
        radial(b, lv.colR + 0.35, lv.y0 + lv.h - 0.5),
        lv.y0 + lv.h - 0.52,
        1.8,
        0.55,
      );

      if (idx > 0) {
        const ra = radial(a, lv.colR + 0.2, lv.y0);
        const rb = radial(b, lv.colR + 0.2, lv.y0);
        tm.beam(lift(ra, 0.98), lift(rb, 0.98), 0.14, PAL.vermilion);
        tm.face(lift(ra, 0.12), lift(rb, 0.12), lift(rb, 0.92), lift(ra, 0.92), PAL.deepRed);
      }

      // Photographic carved palace lattice doors centered on each octagon face
      const wA = radial(a, lv.coreR + 0.1, lv.y0 + 0.18).lerp(radial(b, lv.coreR + 0.1, lv.y0 + 0.18), 0.2);
      const wB = radial(a, lv.coreR + 0.1, lv.y0 + 0.18).lerp(radial(b, lv.coreR + 0.1, lv.y0 + 0.18), 0.8);
      model.photoWindowBay(wA, wB, lv.h - 1.55, PAL.vermilion, tm, 1);
    }

    model.polyRoof({
      sides: 8,
      y: lv.y0 + lv.h - 0.12,
      inner: lv.roofIn,
      outer: lv.roofOut,
      rise: lv.rise,
      sweep: 1.02,
      tileKind: "gold",
      tiles: PAL.goldTile,
      trimKind: "green",
      trimHex: PAL.greenTile[0],
      ridgeHex: PAL.goldTrim,
      angleOffset: rot,
      cols: 10,
      rows: 5,
    });
  }

  const topY = 23.4;
  ptB.turn(
    pt(0, topY - 2.6, 0),
    8,
    0xffffff,
    rot,
    [
      [0, 7.3],
      [2.6, 6.9],
    ],
    1,
    1,
    true,
  );
  model.polyRoof({
    sides: 8,
    y: topY,
    inner: 0.48,
    outer: 11.0,
    rise: 7.8,
    sweep: 1.22,
    tileKind: "gold",
    tiles: PAL.goldTile,
    trimKind: "green",
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.goldTrim,
    angleOffset: rot,
    cols: 10,
    rows: 6,
  });

  gg.turn(pt(0, topY + 7.25, 0), 8, PAL.goldTrim, rot, [
    [0, 1.75],
    [0.5, 1.4],
  ]);
  met.turn(pt(0, topY + 7.65, 0), 12, PAL.brass, 0, [
    [0, 1.38],
    [0.55, 1.62],
    [1.3, 0.98],
    [2.25, 1.2],
    [3.2, 0.5],
    [4.6, 0.17],
    [5.6, 0.04],
  ]);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 2. 排云殿 (Hall of Dispelling Clouds) + East/West Imperial Side Halls (玉华殿/云锦殿) & Courtyard Walls
// ---------------------------------------------------------------------------
function buildPaiyunDian() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const tm = model.buckets.timber;
  const wl = model.buckets.wall;
  const ptB = model.buckets.paint;

  // Double-tiered Hanbaiyu Xumi terrace
  mb.box(0, 0.72, 0, 39.2, 1.44, 24.8, PAL.marbleShade);
  mb.box(0, 1.65, 0, 37.6, 0.48, 23.2, PAL.marble);
  mb.box(0, 2.35, -1, 34.0, 0.95, 19.6, PAL.marble);

  // Central carved dragon ramp (丹陛御路) + stepped marble stairs
  mb.face(pt(-2.7, 2.82, 8.6), pt(2.7, 2.82, 8.6), pt(2.7, 0.05, 15.2), pt(-2.7, 0.05, 15.2), PAL.marble, 1.02);
  for (const sx of [-1, 1]) {
    mb.beam(pt(sx * 2.85, 2.98, 8.6), pt(sx * 2.85, 0.25, 15.2), 0.36, PAL.marble);
    mb.beam(pt(sx * 7.2, 2.98, 8.6), pt(sx * 7.2, 0.25, 15.2), 0.36, PAL.marble);
    for (let s = 0; s < 10; s++) {
      mb.box(sx * 5.0, 2.68 - s * 0.27, 9.0 + s * 0.62, 4.0, 0.28, 0.68, PAL.marbleShade);
    }
  }
  model.bronzeUrn(-12.5, 1.9, 9.6, 0.95);
  model.bronzeUrn(12.5, 1.9, 9.6, 0.95);

  model.marbleRailLine(pt(-18.6, 1.9, 11.4), pt(-7.6, 1.9, 11.4), 1.05, 2.1);
  model.marbleRailLine(pt(7.6, 1.9, 11.4), pt(18.6, 1.9, 11.4), 1.05, 2.1);
  model.marbleRailLine(pt(-18.6, 1.9, -11.4), pt(-18.6, 1.9, 11.4), 1.05, 2.3);
  model.marbleRailLine(pt(18.6, 1.9, -11.4), pt(18.6, 1.9, 11.4), 1.05, 2.3);

  // Main 7-bay imperial palace hall
  const y0 = 2.82;
  const hallH = 6.35;
  wl.box(0, y0 + hallH / 2, -1.2, 28.0, hallH, 13.6, PAL.palaceWall);
  ptB.friezeBox(0, y0 + hallH - 0.65, -1.2, 30.2, 1.15, 16.0, 0xffffff, 4.8);
  tm.box(0, y0 + hallH - 0.08, -1.2, 30.8, 0.38, 16.6, PAL.beamGreen);
  model.dougongLine(pt(-14.8, y0 + hallH - 0.15, 7.1), pt(14.8, y0 + hallH - 0.15, 7.1), y0 + hallH - 0.18, 1.75, 0.62);

  for (let i = 0; i < 8; i++) {
    const x = -14.4 + (i * 28.8) / 7;
    for (const z of [6.6, -9.0]) {
      mb.turn(pt(x, y0, z), 8, PAL.marble, 0, [
        [0, 0.42],
        [0.24, 0.35],
      ]);
      tm.pole(pt(x, y0 + 0.22, z), pt(x, y0 + hallH, z), 0.29, PAL.vermilion, 10);
    }
  }
  for (let j = 1; j < 4; j++) {
    const z = -9.0 + (j * 15.6) / 4;
    for (const x of [-14.4, 14.4]) {
      mb.turn(pt(x, y0, z), 8, PAL.marble, 0, [
        [0, 0.42],
        [0.24, 0.35],
      ]);
      tm.pole(pt(x, y0 + 0.22, z), pt(x, y0 + hallH, z), 0.29, PAL.vermilion, 10);
    }
  }
  // Seven bays of photographic carved crimson lattice doors (三交六椀菱花槅扇)
  for (let bay = -3; bay <= 3; bay++) {
    const bx = bay * 3.7;
    model.photoWindowBay(pt(bx - 1.55, y0 + 0.05, 5.66), pt(bx + 1.55, y0 + 0.05, 5.66), 4.95, PAL.vermilion, tm, 1);
  }

  model.rectRoof({
    cz: -1.2,
    y: y0 + hallH - 0.15,
    w: 35.0,
    d: 21.0,
    rise: 2.65,
    ridgeW: 25.8,
    sweep: 0.78,
    tileKind: "gold",
    tiles: PAL.goldTile,
  });

  const y1 = y0 + hallH + 2.15;
  ptB.friezeBox(0, y1 + 1.35, -1.2, 24.8, 2.75, 11.6, 0xffffff, 4.6);
  tm.box(0, y1 + 2.55, -1.2, 25.4, 0.42, 12.2, PAL.beamGreen);
  model.dougongLine(pt(-12.2, y1 + 2.45, 4.9), pt(12.2, y1 + 2.45, 4.9), y1 + 2.45, 1.7, 0.56);

  model.rectRoof({
    cz: -1.2,
    y: y1 + 2.65,
    w: 30.6,
    d: 17.8,
    rise: 5.5,
    ridgeW: 17.8,
    sweep: 1.05,
    tileKind: "gold",
    tiles: PAL.goldTile,
  });

  // Flanking East & West Imperial Side Pavilions (东西配殿 — 玉华殿 & 云锦殿) enclosing Paiyun Courtyard
  for (const sx of [-1, 1]) {
    const wx = sx * 28.5;
    const wz = 22.0;
    mb.box(wx, 0.4, wz, 10.2, 1.4, 21.5, PAL.marbleShade);
    wl.box(wx, 3.2, wz, 7.6, 4.4, 18.2, PAL.palaceWall);
    ptB.friezeBox(wx, 5.05, wz, 8.8, 0.9, 19.6, 0xffffff, 4.6);
    for (let k = -2; k <= 2; k++) {
      const pz = wz + k * 3.8;
      tm.pole(pt(wx - sx * 4.2, 1.1, pz), pt(wx - sx * 4.2, 5.4, pz), 0.22, PAL.vermilion, 8);
    }
    // Lattice windows facing inward into Paiyun courtyard
    for (let k = -1; k <= 1; k++) {
      const bz = wz + k * 4.2;
      const ix = wx - sx * 3.86;
      const a = pt(ix, 1.15, bz - sx * 1.4);
      const b = pt(ix, 1.15, bz + sx * 1.4);
      model.photoWindowBay(a, b, 3.45, PAL.vermilion, tm, 1);
    }
    model.rectRoof({
      cx: wx,
      cz: wz,
      y: 5.45,
      w: 11.4,
      d: 22.8,
      rise: 3.1,
      ridgeW: 4.5,
      sweep: 0.58,
      tileKind: "gold",
      tiles: PAL.goldTile,
      beasts: false,
    });
    // Cinnabar courtyard wing walls linking main palace flank to side halls
    wl.box(sx * 24.0, 2.2, 6.5, 11.0, 4.2, 1.05, PAL.palaceWall);
    model.rectRoof({
      cx: sx * 24.0,
      cz: 6.5,
      y: 4.25,
      w: 11.8,
      d: 1.85,
      rise: 0.68,
      ridgeW: 10.2,
      sweep: 0.14,
      tileKind: "gold",
      tiles: PAL.goldTile,
      beasts: false,
    });
  }

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 3. 清晏舫 / 石舫 (Marble Boat) — Museum-grade carved Hanbaiyu hull + photographic stained-glass bays
// ---------------------------------------------------------------------------
function buildMarbleBoat() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const st = model.buckets.stone;
  const ptB = model.buckets.paint;

  // Lower submerged stone hull with waterline contact darkening
  st.box(0, -0.75, 0, 32.4, 1.9, 8.3, PAL.graniteDark, 0.84);
  // Carved Hanbaiyu marble hull with layered stone mouldings & side reliefs
  mb.box(0, 0.95, 0, 32.0, 1.85, 8.2, PAL.marble, 1, 0.34, 0.84, 1.0);
  mb.box(0, 1.72, 0, 33.1, 0.34, 8.85, PAL.marbleShade, 0.98, 0.36);
  mb.box(0, 0.2, 0, 32.5, 0.24, 8.48, PAL.marbleShade, 0.88, 0.36);

  // Tapered prow (-X) & stern (+X) hull extensions
  for (const sx of [-1, 1]) {
    const x0 = sx * 16;
    const x1 = sx * 19.8;
    const zIn = 4.1,
      zTip = sx < 0 ? 1.45 : 2.95;
    for (const sz of [-1, 1]) {
      mb.face(
        pt(x0, -1.5, sz * zIn),
        pt(x1, -1.25, sz * zTip),
        pt(x1, 2.08, sz * (zTip + 0.25)),
        pt(x0, 1.84, sz * (zIn + 0.16)),
        PAL.marble,
        0.97,
        0.34,
        0.34,
        undefined,
        0.78,
        1.0,
      );
    }
    mb.face(
      pt(x1, -1.25, -zTip),
      pt(x1, -1.25, zTip),
      pt(x1, 2.08, zTip + 0.25),
      pt(x1, 2.08, -(zTip + 0.25)),
      PAL.marbleShade,
    );
    mb.face(
      pt(x0, 1.84, -zIn),
      pt(x1, 2.08, -zTip),
      pt(x1, 2.08, zTip),
      pt(x0, 1.84, zIn),
      PAL.marble,
      1.03,
    );
  }
  // Carved recessed relief panels & 4 corner stone dragon-head drainage spouts
  for (let i = -5; i <= 5; i++) {
    for (const sz of [-1, 1]) {
      mb.box(i * 2.8, 0.92, sz * 4.16, 1.85, 0.72, 0.16, PAL.marbleShade, 0.96, 0.4);
    }
  }
  for (const sx of [-13.5, 14.5]) {
    for (const sz of [-1, 1]) {
      mb.pole(pt(sx, 1.72, sz * 4.3), pt(sx, 1.62, sz * 5.15), 0.18, PAL.marble, 8, 0.1);
    }
  }

  // Sculpted 3D recessed stone paddle wheels (明轮) with outer rim arch, dark recess, central hub & 14 radial spokes
  for (const sz of [-1, 1]) {
    const z = sz * 4.58;
    const cx = 1.6;
    const cy = 0.22;
    const r = 2.52;
    const segs = 14;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI;
      const a1 = ((i + 1) / segs) * Math.PI;
      const p0 = pt(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z - 0.36);
      const p1 = pt(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z - 0.36);
      const q0 = pt(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z + 0.36);
      const q1 = pt(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z + 0.36);
      mb.face(p0, p1, q1, q0, PAL.marble, 1, 0.4, 0.4);
      // Darker recessed interior wheel-well backing so carved ribs pop in 3D relief
      const hub = pt(cx, cy, z + sz * 0.22);
      st.face(hub, sz > 0 ? q0 : p1, sz > 0 ? q1 : p0, hub, PAL.graniteDark, 0.76);
      // Outer projecting bevelled arch ring stone
      mb.beam(
        pt(cx + Math.cos(a0) * (r - 0.12), cy + Math.sin(a0) * (r - 0.12), z + sz * 0.38),
        pt(cx + Math.cos(a1) * (r - 0.12), cy + Math.sin(a1) * (r - 0.12), z + sz * 0.38),
        0.24,
        PAL.marble,
        1.02,
      );
      // Bold sculpted radial stone wheel spokes
      mb.beam(
        pt(cx, cy, z + sz * 0.36),
        pt(cx + Math.cos(a0) * (r - 0.2), cy + Math.sin(a0) * (r - 0.2), z + sz * 0.36),
        0.13,
        PAL.marbleShade,
        0.98,
      );
    }
    mb.turn(pt(cx, cy, z + sz * 0.34), 10, PAL.marble, 0, [
      [0, 0.56],
      [0.16, 0.44],
      [0.24, 0.22],
    ]);
  }

  // Lower deck cabin (y = 1.88..5.65): white marble corner pilasters + 9 photographic Marble Boat stained-glass bays!
  const deckY = 1.88;
  mb.box(0.5, deckY + 1.88, 0, 23.6, 3.76, 6.2, PAL.marble, 0.96, 0.35);
  for (let i = -4; i <= 4; i++) {
    const x = 0.5 + i * 2.52;
    for (const sz of [-1, 1]) {
      const wz = sz * 3.16;
      const a = pt(x - 1.18 * sz, deckY + 0.05, wz);
      const b = pt(x + 1.18 * sz, deckY + 0.05, wz);
      model.photoWindowBay(a, b, 3.32, PAL.marble, mb, 1);
      mb.pole(pt(x - 1.24, deckY, sz * 3.36), pt(x - 1.24, deckY + 3.74, sz * 3.36), 0.15, PAL.marble, 8);
    }
  }
  // Bow (-X) & Stern (+X) photographic window bays
  for (const sx of [-1, 1]) {
    const lx = 0.5 + sx * 11.88;
    for (const wz of [-1.45, 1.45]) {
      const a = pt(lx, deckY + 0.05, wz - 1.22 * sx);
      const b = pt(lx, deckY + 0.05, wz + 1.22 * sx);
      model.photoWindowBay(a, b, 3.32, PAL.marble, mb, 1);
    }
    mb.pole(pt(lx, deckY, -3.12), pt(lx, deckY + 3.74, -3.12), 0.18, PAL.marble, 8);
    mb.pole(pt(lx, deckY, 0), pt(lx, deckY + 3.74, 0), 0.16, PAL.marble, 8);
    mb.pole(pt(lx, deckY, 3.12), pt(lx, deckY + 3.74, 3.12), 0.18, PAL.marble, 8);
  }
  ptB.friezeBox(0.5, deckY + 3.55, 0, 24.6, 0.44, 6.75, 0xffffff, 4.2);

  // Upper deck balcony with carved balustrades
  const upperY = deckY + 3.78;
  mb.box(0.5, upperY + 0.16, 0, 26.0, 0.34, 7.45, PAL.marbleShade);
  model.marbleRailLine(pt(-12.3, upperY + 0.33, 3.55), pt(13.3, upperY + 0.33, 3.55), 0.92, 1.9);
  model.marbleRailLine(pt(-12.3, upperY + 0.33, -3.55), pt(13.3, upperY + 0.33, -3.55), 0.92, 1.9);
  model.marbleRailLine(pt(-12.3, upperY + 0.33, -3.55), pt(-12.3, upperY + 0.33, 3.55), 0.92, 1.7);
  model.marbleRailLine(pt(13.3, upperY + 0.33, -3.55), pt(13.3, upperY + 0.33, 3.55), 0.92, 1.7);

  // Upper cabin: photographic Marble Boat stained-glass bays on all 4 facades + Suzhou painted eave frieze
  mb.box(0.5, upperY + 1.82, 0, 19.6, 3.22, 5.2, PAL.marble, 0.96, 0.35);
  for (let i = -3; i <= 3; i++) {
    const x = 0.5 + i * 2.66;
    for (const sz of [-1, 1]) {
      const wz = sz * 2.66;
      const a = pt(x - 1.24 * sz, upperY + 0.25, wz);
      const b = pt(x + 1.24 * sz, upperY + 0.25, wz);
      model.photoWindowBay(a, b, 2.58, PAL.marble, mb, 1);
    }
  }
  for (const sx of [-1, 1]) {
    const ux = 0.5 + sx * 9.88;
    for (const wz of [-1.2, 1.2]) {
      const a = pt(ux, upperY + 0.25, wz - 1.05 * sx);
      const b = pt(ux, upperY + 0.25, wz + 1.05 * sx);
      model.photoWindowBay(a, b, 2.58, PAL.marble, mb, 1);
    }
  }
  ptB.friezeBox(0.5, upperY + 3.08, 0, 20.6, 0.58, 5.75, 0xffffff, 4.0);

  model.rectRoof({
    cx: 0.5,
    y: upperY + 3.35,
    w: 23.4,
    d: 7.7,
    rise: 2.48,
    ridgeW: 16.8,
    sweep: 0.55,
    tileKind: "grey",
    tiles: PAL.greyTile,
    trimKind: "green",
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.marble,
    beasts: false,
  });

  // Bow & stern carved Hanbaiyu marble balustrades + sculpted prow lotus-scroll bollard
  model.marbleRailLine(pt(-15.8, deckY, 3.88), pt(-11.6, deckY, 3.88), 0.95, 1.8);
  model.marbleRailLine(pt(-15.8, deckY, -3.88), pt(-11.6, deckY, -3.88), 0.95, 1.8);
  model.marbleRailLine(pt(-15.8, deckY, -3.88), pt(-15.8, deckY, 3.88), 0.95, 1.8);
  mb.turn(pt(-17.8, 2.08, 0), 10, PAL.marble, 0, [
    [0, 0.42],
    [0.18, 0.36],
    [0.44, 0.24],
    [0.62, 0.32],
    [0.82, 0.16],
    [0.95, 0.04],
  ]);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 4. 知春亭 (Pavilion of Knowing Spring)
// ---------------------------------------------------------------------------
function buildZhichunPavilion() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const tm = model.buckets.timber;
  const ptB = model.buckets.paint;
  const met = model.buckets.metal;
  const rot = Math.PI / 4;

  mb.box(0, -0.35, 0, 11.8, 2.5, 11.8, PAL.marbleShade);
  mb.box(0, 1.06, 0, 11.3, 0.36, 11.3, PAL.marble);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const sy = 1.0 - k * 0.26;
      const dist = 5.8 + k * 0.42;
      mb.box(0, sy, s * dist, 2.8, 0.28, 0.46, PAL.marble);
      mb.box(s * dist, sy, 0, 0.46, 0.28, 2.8, PAL.marble);
    }
  }

  const r = 5.42;
  for (const s of [-1, 1]) {
    model.marbleRailLine(pt(-r, 1.24, s * r), pt(-1.6, 1.24, s * r), 0.94, 1.45);
    model.marbleRailLine(pt(1.6, 1.24, s * r), pt(r, 1.24, s * r), 0.94, 1.45);
    model.marbleRailLine(pt(s * r, 1.24, -r), pt(s * r, 1.24, -1.6), 0.94, 1.45);
    model.marbleRailLine(pt(s * r, 1.24, 1.6), pt(s * r, 1.24, r), 0.94, 1.45);
  }

  const y0 = 1.24;
  const outerH = 3.72;
  const colPos = [-3.95, -1.5, 1.5, 3.95];
  for (const x of colPos) {
    for (const z of [-3.95, 3.95]) {
      mb.turn(pt(x, y0, z), 8, PAL.marble, 0, [
        [0, 0.28],
        [0.2, 0.22],
      ]);
      tm.pole(pt(x, y0 + 0.18, z), pt(x, y0 + outerH, z), 0.165, PAL.vermilion, 10);
    }
  }
  for (const z of [-1.5, 1.5]) {
    for (const x of [-3.95, 3.95]) {
      mb.turn(pt(x, y0, z), 8, PAL.marble, 0, [
        [0, 0.28],
        [0.2, 0.22],
      ]);
      tm.pole(pt(x, y0 + 0.18, z), pt(x, y0 + outerH, z), 0.165, PAL.vermilion, 10);
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      tm.box(sx * 2.72, y0 + 0.48, sz * 3.82, 2.15, 0.12, 0.48, PAL.crimson);
      tm.box(sx * 2.72, y0 + 0.98, sz * 4.02, 2.15, 0.1, 0.14, PAL.vermilion);
      tm.box(sx * 3.82, y0 + 0.48, sz * 2.72, 0.48, 0.12, 2.15, PAL.crimson);
      tm.box(sx * 4.02, y0 + 0.98, sz * 2.72, 0.14, 0.1, 2.15, PAL.vermilion);
      mb.turn(pt(sx * 2.2, y0, sz * 2.2), 8, PAL.marble, 0, [
        [0, 0.34],
        [0.22, 0.28],
      ]);
      tm.pole(pt(sx * 2.2, y0 + 0.2, sz * 2.2), pt(sx * 2.2, y0 + 6.5, sz * 2.2), 0.21, PAL.crimson, 10);
    }
  }

  ptB.friezeBox(0, y0 + outerH - 0.28, 0, 8.2, 0.62, 8.2, 0xffffff, 4.0);
  model.dougongLine(pt(-4.1, y0 + outerH + 0.05, 4.15), pt(4.1, y0 + outerH + 0.05, 4.15), y0 + outerH + 0.04, 1.35, 0.42);
  model.dougongLine(pt(-4.1, y0 + outerH + 0.05, -4.15), pt(4.1, y0 + outerH + 0.05, -4.15), y0 + outerH + 0.04, 1.35, 0.42);

  model.polyRoof({
    sides: 4,
    y: y0 + outerH + 0.06,
    inner: 3.35,
    outer: 7.55,
    rise: 2.12,
    sweep: 0.86,
    tileKind: "grey",
    tiles: PAL.greyTile,
    trimKind: "green",
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.greenTile[2],
    angleOffset: rot,
    cols: 12,
    rows: 5,
  });

  ptB.friezeBox(0, y0 + outerH + 2.4, 0, 5.25, 1.38, 5.25, 0xffffff, 3.6);
  model.polyRoof({
    sides: 4,
    y: y0 + outerH + 3.02,
    inner: 0.24,
    outer: 5.65,
    rise: 3.95,
    sweep: 0.96,
    tileKind: "grey",
    tiles: PAL.greyTile,
    trimKind: "green",
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.greenTile[2],
    angleOffset: rot,
    cols: 10,
    rows: 5,
  });

  met.turn(pt(0, y0 + outerH + 6.9, 0), 10, PAL.brass, 0, [
    [0, 0.56],
    [0.36, 0.64],
    [0.88, 0.28],
    [1.48, 0.38],
    [2.32, 0.05],
  ]);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 5. 玉泉山玉峰塔 (Yufeng Pagoda)
// ---------------------------------------------------------------------------
function buildYufengPagoda() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const st = model.buckets.stone;
  const met = model.buckets.metal;
  const rot = Math.PI / 8;

  st.turn(pt(0, 0, 0), 8, PAL.marbleShade, rot, [
    [-6, 6.4],
    [0, 5.8],
    [2.8, 5.3],
  ]);
  let y = 2.8;
  for (let level = 0; level < 7; level++) {
    const t = level / 6;
    const h = 4.3 - t * 1.1;
    const r = 4.45 - t * 1.55;
    mb.turn(pt(0, y, 0), 8, PAL.marble, rot, [
      [0, r],
      [h, r * 0.96],
    ]);
    model.polyRoof({
      sides: 8,
      y: y + h - 0.2,
      inner: r * 0.84,
      outer: r + 1.5 - t * 0.35,
      rise: 1.08 - t * 0.2,
      sweep: 0.28,
      tileKind: "grey",
      tiles: PAL.greyTile,
      trimKind: "grey",
      trimHex: PAL.greyTile[0],
      ridgeHex: PAL.marbleShade,
      angleOffset: rot,
      cols: 4,
      rows: 2,
      beasts: false,
    });
    y += h + 0.56;
  }
  model.polyRoof({
    sides: 8,
    y: y - 0.3,
    inner: 0.18,
    outer: 3.15,
    rise: 2.65,
    sweep: 0.32,
    tileKind: "grey",
    tiles: PAL.greyTile,
    trimKind: "grey",
    trimHex: PAL.greyTile[0],
    ridgeHex: PAL.marbleShade,
    angleOffset: rot,
    cols: 4,
    rows: 3,
    beasts: false,
  });
  met.turn(pt(0, y + 2.25, 0), 8, PAL.brass, 0, [
    [0, 0.58],
    [1.2, 0.36],
    [3.9, 0.06],
  ]);
  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 6. 云辉玉宇牌坊 (Cloud-Splendour Jade-Universe Imperial Archway)
// ---------------------------------------------------------------------------
function buildYunhuiArch() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const tm = model.buckets.timber;
  const ptB = model.buckets.paint;
  const gg = model.buckets.glazedGold;

  const xs = [-6.8, -2.75, 2.75, 6.8];
  for (const [idx, x] of xs.entries()) {
    const inner = idx === 1 || idx === 2;
    const h = inner ? 9.4 : 7.8;
    mb.box(x, 0.72, 0, 1.15, 1.44, 2.2, PAL.marble);
    mb.box(x, 1.56, 0, 0.95, 0.28, 1.65, PAL.marbleShade);
    tm.pole(pt(x, 1.4, 0), pt(x, h, 0), 0.27, PAL.vermilion, 10, 0.24);
    for (const sz of [-1, 1]) {
      mb.box(x, 0.35, sz * 1.95, 0.65, 0.7, 0.65, PAL.marble);
      tm.pole(pt(x, 0.6, sz * 1.95), pt(x, h * 0.62, sz * 0.24), 0.14, PAL.crimson, 8);
    }
  }

  ptB.friezeBox(0, 6.35, 0, 14.4, 0.92, 0.72, 0xffffff, 4.2);
  ptB.friezeBox(0, 7.65, 0, 6.2, 0.88, 0.74, 0xffffff, 3.8);
  tm.box(0, 5.78, 0, 14.2, 0.24, 0.56, PAL.vermilion);
  tm.box(0, 6.95, 0, 14.2, 0.22, 0.6, PAL.beamGreen);
  tm.box(0, 8.22, 0, 6.1, 0.24, 0.62, PAL.beamGreen);

  model.dougongLine(pt(-2.9, 8.5, 0), pt(2.9, 8.5, 0), 8.52, 0.95, 0.9);
  for (const sx of [-1, 1]) {
    model.dougongLine(pt(sx * 3.1, 7.22, 0), pt(sx * 6.8, 7.22, 0), 7.22, 0.95, 0.8);
  }

  model.rectRoof({
    cx: 0,
    cz: 0,
    y: 8.65,
    w: 7.4,
    d: 3.1,
    rise: 2.05,
    ridgeW: 5.0,
    sweep: 0.65,
    tileKind: "gold",
    tiles: PAL.goldTile,
    beasts: true,
  });

  for (const sx of [-1, 1]) {
    model.rectRoof({
      cx: sx * 4.85,
      cz: 0,
      y: 7.35,
      w: 5.1,
      d: 2.55,
      rise: 1.55,
      ridgeW: 3.4,
      sweep: 0.5,
      tileKind: "gold",
      tiles: PAL.goldTile,
      beasts: false,
    });
    model.rectRoof({
      cx: sx * 7.85,
      cz: 0,
      y: 6.45,
      w: 2.5,
      d: 2.0,
      rise: 1.05,
      ridgeW: 1.4,
      sweep: 0.35,
      tileKind: "gold",
      tiles: PAL.goldTile,
      beasts: false,
    });
  }

  gg.box(0, 11.05, 0, 0.55, 0.72, 0.35, PAL.goldTrim);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 7. 排云门 (Paiyun Gate)
// ---------------------------------------------------------------------------
function buildPaiyunGate() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const tm = model.buckets.timber;
  const wl = model.buckets.wall;
  const ptB = model.buckets.paint;
  const met = model.buckets.metal;

  mb.box(0, -0.4, 0, 26.5, 2.8, 12.8, PAL.marbleShade);
  mb.box(0, 1.12, 0, 25.4, 0.32, 11.8, PAL.marble);
  for (let s = 0; s < 5; s++) {
    mb.box(0, 1.05 - s * 0.24, 6.2 + s * 0.52, 5.2, 0.26, 0.58, PAL.marble);
  }
  model.marbleRailLine(pt(-12.4, 1.28, 5.7), pt(-3.0, 1.28, 5.7), 0.96, 1.85);
  model.marbleRailLine(pt(3.0, 1.28, 5.7), pt(12.4, 1.28, 5.7), 0.96, 1.85);

  model.guardianLion(-6.2, 0.0, 9.2, 1);
  model.guardianLion(6.2, 0.0, 9.2, 1);

  const y0 = 1.28;
  const h = 5.4;
  for (const sx of [-1, 1]) {
    wl.box(sx * 6.8, y0 + h / 2, 0, 8.2, h, 8.2, PAL.palaceWall);
    wl.box(sx * 16.5, y0 + 1.9, -0.8, 11.5, 4.4, 1.1, PAL.palaceWall);
    model.rectRoof({
      cx: sx * 16.5,
      cz: -0.8,
      y: y0 + 4.05,
      w: 12.2,
      d: 1.9,
      rise: 0.72,
      ridgeW: 10.6,
      sweep: 0.14,
      tileKind: "gold",
      tiles: PAL.goldTile,
      beasts: false,
    });
  }

  for (let i = 0; i < 6; i++) {
    const x = -10.8 + (i * 21.6) / 5;
    for (const z of [4.4, -4.4]) {
      mb.turn(pt(x, y0, z), 8, PAL.marble, 0, [
        [0, 0.38],
        [0.2, 0.3],
      ]);
      tm.pole(pt(x, y0 + 0.18, z), pt(x, y0 + h, z), 0.26, PAL.vermilion, 10);
    }
  }
  for (const sx of [-1, 1]) {
    tm.box(sx * 2.55, y0 + 2.2, 1.8, 0.22, 4.2, 2.2, PAL.deepRed);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        met.box(sx * 2.42, y0 + 1.0 + r * 0.65, 1.1 + c * 0.45, 0.08, 0.08, 0.08, PAL.brass);
      }
    }
  }

  ptB.friezeBox(0, y0 + h - 0.55, 0, 22.8, 1.15, 9.6, 0xffffff, 4.4);
  model.dougongLine(pt(-11.2, y0 + h + 0.05, 4.9), pt(11.2, y0 + h + 0.05, 4.9), y0 + h + 0.04, 1.65, 0.56);
  model.rectRoof({
    cz: 0,
    y: y0 + h + 0.08,
    w: 26.8,
    d: 13.8,
    rise: 4.5,
    ridgeW: 16.4,
    sweep: 0.92,
    tileKind: "gold",
    tiles: PAL.goldTile,
    beasts: true,
  });

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 8. 智慧海 (Sea of Wisdom)
// ---------------------------------------------------------------------------
function buildZhihuiHai() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const st = model.buckets.stone;
  const gg = model.buckets.glazedGold;
  const gr = model.buckets.glazedGreen;
  const ptB = model.buckets.paint;
  const tm = model.buckets.timber;
  const met = model.buckets.metal;

  st.box(0, -3.2, 0, 25.0, 6.4, 16.5, PAL.graniteDark);
  mb.box(0, 0.55, 0, 23.6, 1.25, 15.2, PAL.marble);
  for (let s = 0; s < 5; s++) {
    mb.box(0, 0.95 - s * 0.24, 8.0 + s * 0.48, 4.6, 0.26, 0.54, PAL.marble);
  }
  model.marbleRailLine(pt(-11.5, 1.18, 7.35), pt(-2.6, 1.18, 7.35), 1.0, 1.85);
  model.marbleRailLine(pt(2.6, 1.18, 7.35), pt(11.5, 1.18, 7.35), 1.0, 1.85);
  model.marbleRailLine(pt(-11.5, 1.18, -7.35), pt(-11.5, 1.18, 7.35), 1.0, 2.0);
  model.marbleRailLine(pt(11.5, 1.18, -7.35), pt(11.5, 1.18, 7.35), 1.0, 2.0);

  const y0 = 1.18;
  const hallW = 19.2;
  const hallD = 11.4;
  const hallH = 8.4;
  gg.box(0, y0 + hallH / 2, 0, hallW, hallH, hallD, PAL.goldTile[0], 0.96, 0.42);
  gr.box(0, y0 + 0.45, 0, hallW + 0.28, 0.9, hallD + 0.28, PAL.greenTile[0]);
  gr.box(0, y0 + 4.5, 0, hallW + 0.24, 0.55, hallD + 0.24, PAL.greenTile[1]);
  gr.box(0, y0 + hallH - 0.3, 0, hallW + 0.32, 0.68, hallD + 0.32, PAL.greenTile[0]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      gr.box(sx * (hallW / 2 + 0.05), y0 + hallH / 2, sz * (hallD / 2 + 0.05), 0.72, hallH, 0.72, PAL.greenTile[2]);
    }
  }

  for (const sz of [-1, 1]) {
    for (const [idx, px] of [-5.2, 0, 5.2].entries()) {
      const pw = idx === 1 ? 3.2 : 2.3;
      const ph = idx === 1 ? 4.2 : 3.35;
      mb.box(px, y0 + ph / 2, sz * (hallD / 2 + 0.16), pw + 0.72, ph + 0.52, 0.42, PAL.marble);
      model.photoWindowBay(
        pt(px - (pw / 2) * sz, y0 + 0.08, sz * (hallD / 2 + 0.39)),
        pt(px + (pw / 2) * sz, y0 + 0.08, sz * (hallD / 2 + 0.39)),
        ph - 0.15,
        PAL.vermilion,
        tm,
        1,
      );
    }
    for (let k = -7; k <= 7; k++) {
      gr.box(k * 1.18, y0 + 6.3, sz * (hallD / 2 + 0.12), 0.62, 1.35, 0.18, PAL.greenTile[2]);
      gg.box(k * 1.18, y0 + 6.22, sz * (hallD / 2 + 0.22), 0.36, 0.95, 0.08, PAL.goldTrim, 1.0);
    }
  }

  model.rectRoof({
    y: y0 + 4.7,
    w: 22.8,
    d: 14.8,
    rise: 1.55,
    ridgeW: 18.6,
    sweep: 0.48,
    tileKind: "gold",
    tiles: PAL.goldTile,
    beasts: false,
  });

  ptB.friezeBox(0, y0 + hallH + 0.55, 0, 18.2, 1.15, 10.6, 0xffffff, 4.2);
  model.rectRoof({
    y: y0 + hallH + 1.05,
    w: 23.2,
    d: 15.2,
    rise: 4.9,
    ridgeW: 12.2,
    sweep: 0.92,
    tileKind: "gold",
    tiles: PAL.goldTile,
    beasts: true,
  });

  met.turn(pt(0, y0 + hallH + 6.1, 0), 10, PAL.brass, 0, [
    [0, 0.62],
    [0.45, 0.72],
    [1.1, 0.34],
    [1.75, 0.44],
    [2.5, 0.06],
  ]);

  return model.toGlb();
}

const jobs: [string, () => Buffer][] = [
  ["foxiang-ge.glb", buildFoxiangGe],
  ["paiyun-dian.glb", buildPaiyunDian],
  ["marble-boat.glb", buildMarbleBoat],
  ["zhichun-pavilion.glb", buildZhichunPavilion],
  ["yufeng-pagoda.glb", buildYufengPagoda],
  ["yunhui-arch.glb", buildYunhuiArch],
  ["paiyun-gate.glb", buildPaiyunGate],
  ["zhihui-hai.glb", buildZhihuiHai],
];

for (const [name, fn] of jobs) {
  const glb = fn();
  const dest = resolve(OUT_DIR, name);
  writeFileSync(dest, glb);
  console.log(`  Generated ${name} (${(glb.byteLength / 1024).toFixed(1)} KB)`);
}
console.log("Summer Palace v3 photorealistic GLB models complete (8 files).");
