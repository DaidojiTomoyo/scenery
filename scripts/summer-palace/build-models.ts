#!/usr/bin/env node
/**
 * Generate high-detail, UV-mapped binary glTF 2.0 (.glb) landmark models for
 * Beijing's Summer Palace (颐和园) with distinct PBR material buckets for
 * marble, ashlar stone, lacquered timber, palace masonry, Suzhou painted beams,
 * glazed yellow/green/grey roof tiles, gilded bronze, stained glass, and warm lattice glow.
 *
 * Output (gitignored, synced to Cloudflare R2 bucket `scenery-assets`):
 *   public/summer-palace/models/foxiang-ge.glb
 *   public/summer-palace/models/paiyun-dian.glb
 *   public/summer-palace/models/marble-boat.glb
 *   public/summer-palace/models/zhichun-pavilion.glb
 *   public/summer-palace/models/yufeng-pagoda.glb
 *   public/summer-palace/models/yunhui-arch.glb
 *   public/summer-palace/models/paiyun-gate.glb
 *   public/summer-palace/models/zhihui-hai.glb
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

// Authentic Qing Imperial Beijing colour palette (toned for ACES Filmic + realistic PBR maps)
const PAL = {
  goldTile: [0xdca328, 0xd09622, 0xe4b036, 0xc78d1d],
  greenTile: [0x2d7453, 0x256548, 0x35825e, 0x20593f],
  greyTile: [0x545e62, 0x4b5559, 0x5d686c, 0x444e52],
  vermilion: 0xa42d22,
  crimson: 0x8e241b,
  deepRed: 0x621a15,
  palaceWall: 0x9b3126,
  beamBlue: 0xd0dce2, // Neutral-cool tint so Suzhou painting texture colors shine faithfully
  beamGreen: 0x2a6650,
  goldTrim: 0xe2b64e,
  marble: 0xf4f0e8,
  marbleShade: 0xdcd6c8,
  marbleDark: 0xbcb6a8,
  granite: 0xb8b4aa,
  graniteDark: 0x86827a,
  plinthRed: 0x8a3328,
  windowWarm: 0xf4ca7a,
  glassBlue: 0x315978,
  glassAmber: 0xc28a36,
  brass: 0xe6b950,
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
  | "glow"
  | "glass";

class Bucket {
  positions: number[] = [];
  uvs: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  private c = new T.Color();

  face(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    d: T.Vector3,
    hex: number,
    shade = 1,
    uvScaleU = 0.3,
    uvScaleV = 0.3,
    explicitUv?: [number, number, number, number, number, number, number, number],
  ) {
    const start = this.positions.length / 3;
    const col = this.c.setHex(hex);
    const tri = a === d;
    const pts = tri ? [a, b, c] : [a, b, c, d];
    for (const p of pts) {
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(
        Math.min(1, col.r * shade),
        Math.min(1, col.g * shade),
        Math.min(1, col.b * shade),
      );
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
    uvScale = 0.3,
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
    this.face(v[4], v[5], v[6], v[7], hex, shade, uvScale, uvScale); // +Z
    this.face(v[1], v[0], v[3], v[2], hex, shade * 0.94, uvScale, uvScale); // -Z
    this.face(v[5], v[1], v[2], v[6], hex, shade * 0.96, uvScale, uvScale); // +X
    this.face(v[0], v[4], v[7], v[3], hex, shade * 0.96, uvScale, uvScale); // -X
    this.face(v[7], v[6], v[2], v[3], hex, shade * 1.04, uvScale, uvScale); // +Y
    this.face(v[0], v[1], v[5], v[4], hex, shade * 0.78, uvScale, uvScale); // -Y
  }

  /** Horizontal painted frieze band whose V spans 0..1 cleanly so Suzhou motifs never crop */
  friezeBox(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, hex = 0xffffff, bayLen = 5.5) {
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
    const ux = Math.max(0.5, sx / bayLen);
    const uz = Math.max(0.5, sz / bayLen);
    this.face(v[4], v[5], v[6], v[7], hex, 1, 1, 1, [0, 0, ux, 0, ux, 1, 0, 1]);
    this.face(v[1], v[0], v[3], v[2], hex, 0.95, 1, 1, [0, 0, ux, 0, ux, 1, 0, 1]);
    this.face(v[5], v[1], v[2], v[6], hex, 0.96, 1, 1, [0, 0, uz, 0, uz, 1, 0, 1]);
    this.face(v[0], v[4], v[7], v[3], hex, 0.96, 1, 1, [0, 0, uz, 0, uz, 1, 0, 1]);
    this.face(v[7], v[6], v[2], v[3], hex, 0.85, 0.25, 0.25);
    this.face(v[0], v[1], v[5], v[4], hex, 0.72, 0.25, 0.25);
  }

  pole(a: T.Vector3, b: T.Vector3, r0: number, hex: number, sides = 10, r1 = r0, shade = 1) {
    const axis = b.clone().sub(a).normalize();
    const u = new T.Vector3().crossVectors(axis, Math.abs(axis.y) > 0.99 ? pt(1, 0, 0) : UP).normalize();
    const v = new T.Vector3().crossVectors(axis, u);
    const len = a.distanceTo(b);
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
      this.face(p, s, r, q, hex, shade, 1, 1, [u0, 0, u0, len * 0.35, u1, len * 0.35, u1, 0]);
      base.push(p);
      top.push(s);
      prev = next;
    }
    for (let i = 1; i < sides - 1; i++) {
      this.face(base[0], base[i + 1], base[i], base[0], hex, shade * 0.82);
      this.face(top[0], top[i], top[i + 1], top[0], hex, shade * 1.04);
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
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        const sideLen = a[j].distanceTo(a[k]);
        const uSpan = fitV ? Math.max(1, Math.round(sideLen / 5)) : sideLen * uvScale;
        this.face(a[j], b[j], b[k], a[k], hex, shade, 1, 1, [0, v0, 0, v1, uSpan, v1, uSpan, v0]);
        if (i === 1) {
          const bot = lift(center, profile[0][0]);
          this.face(bot, a[j], a[k], bot, hex, shade * 0.78);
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
    glass: new Bucket(),
  };

  private roofBucket(kind: "gold" | "green" | "grey"): Bucket {
    return kind === "gold"
      ? this.buckets.glazedGold
      : kind === "green"
        ? this.buckets.glazedGreen
        : this.buckets.glazedGrey;
  }

  /** Sweeping curved polygonal Qing roof (4 or 8 sides) with upturned flying eaves, dougong shadow soffit, and ridge beasts */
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
    const thickness = 0.26;

    for (let f = 0; f < sides; f++) {
      const a = angleOffset + (f * TAU) / sides;
      const b = angleOffset + ((f + 1) * TAU) / sides;
      const surf = (t: number, s: number) => {
        const corner = (2 * s - 1) ** 4;
        const radius = inner + (outer - inner) * t + 0.24 * corner * t ** 3.4;
        const h = y + rise * (1 - t) ** 1.72 + sweep * corner * t ** 2.75;
        const flute = Math.round(s * cols) % 2 ? 0.036 : 0;
        return radial(a, radius, h + flute).lerp(radial(b, radius, h + flute), s);
      };
      const slopeLen = Math.hypot(outer - inner, rise);
      const avgArc = ((inner + outer) * Math.PI) / sides;
      const tileColsU = Math.max(2, avgArc * 0.34);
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
            // Drip fascia & dark painted soffit under overhang
            timber.face(q, r, lift(r, -thickness), lift(q, -thickness), PAL.beamGreen, 0.92);
            paint.face(
              lift(p, -thickness),
              lift(q, -thickness),
              lift(r, -thickness),
              lift(u, -thickness),
              0xb0c4c8,
              0.72,
            );
          }
        }
        mainB.beam(lift(surf(t0, 0), 0.09), lift(surf(t1, 0), 0.09), 0.25, ridgeHex);
      }

      // Upturned dragon-horn corner eave hook + small imperial ridge beasts (仙人走兽)
      const tip = surf(1, 0);
      const hook = radial(a, outer + 0.5, tip.y + 0.56);
      mainB.pole(tip, hook, 0.12, ridgeHex, 6, 0.03);
      if (beasts && outer > 4.5) {
        for (let k = 0; k < 5; k++) {
          const bt = 0.92 - k * 0.058;
          const bp = lift(surf(bt, 0), 0.19);
          const h = k === 0 ? 0.42 : 0.28 - k * 0.025;
          mainB.box(bp.x, bp.y + h * 0.5, bp.z, 0.16, h, 0.16, ridgeHex, 1.05);
        }
      }
    }
  }

  /** Sweeping rectangular imperial hip-and-gable / hipped roof (歇山顶 / 庑殿顶) */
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
    const tileU_X = Math.max(3, w * 0.34);
    const tileU_Z = Math.max(2, d * 0.34);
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
            timber.face(q, r, lift(r, -0.28), lift(q, -0.28), PAL.beamGreen, 0.9);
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
            mainB.box(bp.x, bp.y + h * 0.5, bp.z, 0.18, h, 0.18, ridgeHex, 1.05);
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
            timber.face(q, r, lift(r, -0.28), lift(q, -0.28), PAL.beamGreen, 0.9);
          }
        }
      }
    }

    // Main ridge beam + gracefully tapered Chiwen dragon finials (正脊螭吻)
    mainB.beam(pt(cx - hr, y + rise + 0.16, cz), pt(cx + hr, y + rise + 0.16, cz), 0.34, ridgeHex);
    for (const sx of [-1, 1]) {
      const fx = cx + sx * (hr - 0.12);
      mainB.box(fx, y + rise + 0.42, cz, 0.38, 0.56, 0.28, ridgeHex, 1.04);
      mainB.box(fx - sx * 0.14, y + rise + 0.72, cz, 0.24, 0.26, 0.22, ridgeHex, 1.06);
    }
  }

  /** Tiered Qing dougong bracket blocks (斗拱) along a straight line */
  dougongLine(a: T.Vector3, b: T.Vector3, y: number, spacing = 1.45, depth = 0.55) {
    const paint = this.buckets.paint;
    const timber = this.buckets.timber;
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.max(2, Math.round(dist / spacing));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      paint.box(x, y, z, 0.26, 0.28, depth, 0xd4e2e0, 0.96);
      timber.box(x, y + 0.22, z, 0.42, 0.18, depth * 1.35, PAL.beamGreen, 0.92);
    }
  }

  /** Carved Hanbaiyu marble balustrade with bottom curb, panel molding, handrail, and lotus-bud posts */
  marbleRailLine(a: T.Vector3, b: T.Vector3, height = 1.08, spacing = 1.85) {
    const mb = this.buckets.marble;
    const dist = a.distanceTo(b);
    const count = Math.max(1, Math.round(dist / spacing));
    // Bottom curb (地栿) & upper handrail (寻杖)
    mb.beam(lift(a, 0.12), lift(b, 0.12), 0.26, PAL.marbleShade);
    mb.beam(lift(a, 0.26), lift(b, 0.26), 0.16, PAL.marble);
    mb.beam(lift(a, height - 0.07), lift(b, height - 0.07), 0.2, PAL.marble);
    // Double-sided recessed carved balustrade slab (栏板)
    const dx = (b.x - a.x) / (dist || 1);
    const dz = (b.z - a.z) / (dist || 1);
    const nx = -dz * 0.065;
    const nz = dx * 0.065;
    for (const s of [-1, 1]) {
      const oa = pt(a.x + nx * s, a.y, a.z + nz * s);
      const ob = pt(b.x + nx * s, b.y, b.z + nz * s);
      mb.face(lift(oa, 0.24), lift(ob, 0.24), lift(ob, height - 0.14), lift(oa, height - 0.14), PAL.marble, 0.96, 0.5, 0.5);
    }
    // Lotus-bud marble posts (望柱)
    for (let i = 0; i <= count; i++) {
      const p = a.clone().lerp(b, i / count);
      mb.pole(p, lift(p, height + 0.12), 0.125, PAL.marble, 4);
      mb.turn(p, 8, PAL.marble, Math.PI / 8, [
        [height + 0.12, 0.145],
        [height + 0.17, 0.105],
        [height + 0.25, 0.138],
        [height + 0.34, 0.085],
        [height + 0.4, 0.02],
      ]);
    }
  }

  /** Glowing warm palace lattice door/window with wooden frame and cross mullions (菱花槅扇) */
  latticeWindow(a: T.Vector3, b: T.Vector3, height: number, cols = 3, rows = 3) {
    const glow = this.buckets.glow;
    const timber = this.buckets.timber;
    glow.face(a, b, lift(b, height), lift(a, height), PAL.windowWarm, 0.94);
    // Outer crimson doorframe
    timber.beam(a, lift(a, height), 0.13, PAL.vermilion);
    timber.beam(b, lift(b, height), 0.13, PAL.vermilion);
    timber.beam(a, b, 0.12, PAL.crimson);
    timber.beam(lift(a, height), lift(b, height), 0.13, PAL.vermilion);
    // Lower kick panel (裙板)
    const kick = height * 0.26;
    timber.face(a, b, lift(b, kick), lift(a, kick), PAL.crimson, 0.92);
    // Fine vertical & horizontal mullions
    for (let c = 1; c < cols; c++) {
      const p = a.clone().lerp(b, c / cols);
      timber.beam(lift(p, kick), lift(p, height), 0.055, PAL.vermilion);
    }
    for (let r = 1; r < rows; r++) {
      const y = kick + ((height - kick) * r) / rows;
      timber.beam(lift(a, y), lift(b, y), 0.055, PAL.vermilion);
    }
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
    // Carved Xumi marble pedestal
    mb.box(x, y + 0.55, z, 1.55, 1.1, 2.05, PAL.marbleShade);
    mb.box(x, y + 1.25, z, 1.35, 0.32, 1.82, PAL.marble);
    // Seated bronze lion silhouette
    const ly = y + 1.42;
    met.box(x, ly + 0.48, z - facingZ * 0.16, 0.78, 0.85, 1.05, PAL.bronze);
    met.box(x, ly + 0.95, z + facingZ * 0.25, 0.72, 0.78, 0.72, PAL.bronze, 1.06);
    met.turn(pt(x, ly + 1.28, z + facingZ * 0.36), 8, PAL.bronze, 0, [
      [0, 0.38],
      [0.24, 0.42],
      [0.46, 0.32],
      [0.58, 0.12],
    ]);
    // Front seated paws
    for (const sx of [-0.26, 0.26]) {
      met.pole(pt(x + sx, ly, z + facingZ * 0.42), pt(x + sx, ly + 0.82, z + facingZ * 0.32), 0.14, PAL.bronze, 6);
    }
  }

  /** Export all non-empty material buckets into a valid glTF 2.0 binary (.glb) Buffer with TEXCOORD_0 */
  toGlb(): Buffer {
    const matDefs: Record<
      MatKind,
      { name: string; roughness: number; metalness: number; emissive?: [number, number, number] }
    > = {
      marble: { name: "imperial_marble", roughness: 0.68, metalness: 0.02 },
      stone: { name: "imperial_stone", roughness: 0.88, metalness: 0.02 },
      timber: { name: "imperial_timber", roughness: 0.56, metalness: 0.04 },
      wall: { name: "imperial_wall", roughness: 0.84, metalness: 0.02 },
      paint: { name: "imperial_paint", roughness: 0.62, metalness: 0.08 },
      glazedGold: { name: "imperial_glazed_gold", roughness: 0.24, metalness: 0.12 },
      glazedGreen: { name: "imperial_glazed_green", roughness: 0.28, metalness: 0.1 },
      glazedGrey: { name: "imperial_glazed_grey", roughness: 0.62, metalness: 0.04 },
      metal: { name: "imperial_brass", roughness: 0.25, metalness: 0.84 },
      glow: { name: "imperial_lantern", roughness: 0.42, metalness: 0.0, emissive: [0.32, 0.2, 0.06] },
      glass: { name: "imperial_glass", roughness: 0.14, metalness: 0.28 },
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
      const acc: Record<string, unknown> = {
        bufferView: bvIndex,
        componentType: 5126, // FLOAT
        count,
        type,
      };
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
      "glass",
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
        ...(def.emissive ? { emissiveFactor: def.emissive } : {}),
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
      asset: { version: "2.0", generator: "scenery-summer-palace-builder-v2" },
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
// 1. 佛香阁 (Tower of Buddhist Incense) — Massive 21m stone citadel plinth + 8-sided 3-story 4-eave tower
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

  // Commanding two-tier Beijing grey ashlar stone fortress plinth (青灰条石高台)
  st.turn(pt(0, 0, 0), 8, PAL.graniteDark, rot, [
    [-23, 24.5],
    [-11.5, 20.6],
    [-10.8, 21.1],
  ], 1, 0.22);
  st.turn(pt(0, 0, 0), 8, PAL.granite, rot, [
    [-10.8, 20.2],
    [-1.4, 17.2],
    [-0.9, 17.6],
  ], 1, 0.24);
  // White marble Xumi terrace coping & lotus belt
  mb.turn(pt(0, 0, 0), 8, PAL.marbleShade, rot, [
    [-0.9, 17.6],
    [-0.3, 17.3],
  ]);
  mb.turn(pt(0, 0, 0), 8, PAL.marble, rot, [
    [-0.3, 17.4],
    [0.18, 16.9],
  ]);

  // Crimson masonry arch-niche bands & carved balustrades around the citadel
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * TAU) / 8;
    const b = rot + ((i + 1) * TAU) / 8;
    const p1 = radial(a, 18.2, -8.8).lerp(radial(b, 18.2, -8.8), 0.16);
    const p2 = radial(a, 18.2, -8.8).lerp(radial(b, 18.2, -8.8), 0.84);
    wl.face(p1, p2, lift(p2, 6.2), lift(p1, 6.2), PAL.plinthRed, 0.96, 0.35, 0.35);
    // Stone trim frame around red inset panel
    mb.beam(lift(p1, 6.2), lift(p2, 6.2), 0.32, PAL.marbleShade);
    // Marble balustrades on upper terrace (south face i=2 opens to grand stairs)
    const rA = radial(a, 16.5, 0.18);
    const rB = radial(b, 16.5, 0.18);
    if (i !== 2) {
      model.marbleRailLine(rA, rB, 1.15, 2.1);
    } else {
      model.marbleRailLine(rA, rA.clone().lerp(rB, 0.24), 1.15, 1.8);
      model.marbleRailLine(rA.clone().lerp(rB, 0.76), rB, 1.15, 1.8);
    }
  }

  // Twin grand front staircases descending south (+Z) with carved marble ramps & stone cheek walls
  for (const sx of [-1, 1]) {
    for (let s = 0; s < 22; s++) {
      const y = -0.25 - s * 0.56;
      const z = 15.6 + s * 0.78;
      st.box(sx * 4.1, y, z, 3.8, 0.62, 0.92, PAL.granite);
    }
    mb.beam(pt(sx * 6.05, 0.5, 15.2), pt(sx * 6.05, -11.9, 32.8), 0.46, PAL.marble);
    mb.beam(pt(sx * 2.15, 0.5, 15.2), pt(sx * 2.15, -11.9, 32.8), 0.46, PAL.marble);
    st.box(sx * 4.1, -6.5, 24.0, 4.3, 12.2, 16.5, PAL.graniteDark, 0.9);
  }
  // Central arched palace stone portal embedded in south citadel wall
  wl.box(0, -5.6, 17.6, 3.6, 6.4, 2.2, PAL.deepRed);
  mb.box(0, -2.3, 18.6, 4.4, 0.6, 0.6, PAL.marble);

  // Three-story, four-eave octagonal imperial tower
  const stories = [
    { y0: 0.18, h: 7.5, coreR: 11.6, colR: 13.4, roofIn: 10.8, roofOut: 17.0, rise: 3.25 },
    { y0: 8.1, h: 6.5, coreR: 9.9, colR: 11.4, roofIn: 9.0, roofOut: 14.8, rise: 2.9 },
    { y0: 15.0, h: 5.9, coreR: 8.3, colR: 9.6, roofIn: 7.3, roofOut: 12.6, rise: 2.65 },
  ];

  for (const [idx, lv] of stories.entries()) {
    wl.turn(pt(0, lv.y0, 0), 8, PAL.crimson, rot, [
      [0, lv.coreR],
      [lv.h, lv.coreR],
    ], 0.98, 0.35);

    // Rich Suzhou/Hexi painted frieze belt & stepping dougong bracket band
    ptB.turn(
      pt(0, lv.y0 + lv.h - 1.25, 0),
      8,
      0xffffff,
      rot,
      [
        [0, lv.colR + 0.22],
        [0.82, lv.colR + 0.22],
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
      // Vermilion columns on white marble drum plinths
      for (const t of [0, 0.33, 0.67]) {
        const base = radial(a, lv.colR, lv.y0).lerp(radial(b, lv.colR, lv.y0), t);
        mb.turn(base, 8, PAL.marble, 0, [
          [0, 0.44],
          [0.24, 0.38],
        ]);
        tm.pole(lift(base, 0.22), lift(base, lv.h), 0.31, PAL.vermilion, 10);
      }
      // Dougong bracket teeth along each eave face
      model.dougongLine(radial(a, lv.colR + 0.35, lv.y0 + lv.h - 0.5), radial(b, lv.colR + 0.35, lv.y0 + lv.h - 0.5), lv.y0 + lv.h - 0.52, 1.8, 0.55);

      // Upper carved balcony railings on stories 2 & 3
      if (idx > 0) {
        const ra = radial(a, lv.colR + 0.2, lv.y0);
        const rb = radial(b, lv.colR + 0.2, lv.y0);
        tm.beam(lift(ra, 0.98), lift(rb, 0.98), 0.14, PAL.vermilion);
        tm.face(lift(ra, 0.12), lift(rb, 0.12), lift(rb, 0.92), lift(ra, 0.92), PAL.deepRed);
      }

      // Multi-pane lattice doors/windows centered on each face
      const wA = radial(a, lv.coreR + 0.09, lv.y0 + 0.45).lerp(radial(b, lv.coreR + 0.09, lv.y0 + 0.45), 0.24);
      const wB = radial(a, lv.coreR + 0.09, lv.y0 + 0.45).lerp(radial(b, lv.coreR + 0.09, lv.y0 + 0.45), 0.76);
      model.latticeWindow(wA, wB, lv.h - 1.9, 4, 4);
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

  // 4th crowning conical roof (八角攒尖顶)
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

  // Crowning gilded bronze lotus baoding spire (鎏金铜宝顶)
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
// 2. 排云殿 (Hall of Dispelling Clouds) — 7-bay double-eave yellow-glazed palace + bronze urns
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

  // Central imperial carved dragon slab (丹陛御路) + flanking stepped stairs
  mb.face(pt(-2.7, 2.82, 8.6), pt(2.7, 2.82, 8.6), pt(2.7, 0.05, 15.2), pt(-2.7, 0.05, 15.2), PAL.marble, 1.03);
  for (const sx of [-1, 1]) {
    mb.beam(pt(sx * 2.85, 2.98, 8.6), pt(sx * 2.85, 0.25, 15.2), 0.36, PAL.marble);
    mb.beam(pt(sx * 7.2, 2.98, 8.6), pt(sx * 7.2, 0.25, 15.2), 0.36, PAL.marble);
    for (let s = 0; s < 10; s++) {
      const sy = 2.68 - s * 0.27;
      const sz = 9.0 + s * 0.62;
      mb.box(sx * 5.0, sy, sz, 4.0, 0.28, 0.68, PAL.marbleShade);
    }
  }
  // Courtyard bronze incense urns (铜鼎) on terrace wings
  model.bronzeUrn(-12.5, 1.9, 9.6, 0.95);
  model.bronzeUrn(12.5, 1.9, 9.6, 0.95);

  model.marbleRailLine(pt(-18.6, 1.9, 11.4), pt(-7.6, 1.9, 11.4), 1.05, 2.1);
  model.marbleRailLine(pt(7.6, 1.9, 11.4), pt(18.6, 1.9, 11.4), 1.05, 2.1);
  model.marbleRailLine(pt(-18.6, 1.9, -11.4), pt(-18.6, 1.9, 11.4), 1.05, 2.3);
  model.marbleRailLine(pt(18.6, 1.9, -11.4), pt(18.6, 1.9, 11.4), 1.05, 2.3);

  // Main 7-bay crimson palace hall
  const y0 = 2.82;
  const hallH = 6.35;
  wl.box(0, y0 + hallH / 2, -1.2, 28.0, hallH, 13.6, PAL.crimson);
  // Suzhou/Hexi polychrome painted frieze + dougong bracket band
  ptB.friezeBox(0, y0 + hallH - 0.65, -1.2, 30.2, 1.15, 16.0, 0xffffff, 5.2);
  tm.box(0, y0 + hallH - 0.08, -1.2, 30.8, 0.38, 16.6, PAL.beamGreen);
  model.dougongLine(pt(-14.8, y0 + hallH - 0.15, 7.1), pt(14.8, y0 + hallH - 0.15, 7.1), y0 + hallH - 0.18, 1.75, 0.62);

  // Perimeter vermilion columns with carved stone bases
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
  // Seven bays of detailed multi-pane crimson lattice doors along front facade
  for (let bay = -3; bay <= 3; bay++) {
    const bx = bay * 3.7;
    model.latticeWindow(pt(bx - 1.38, y0 + 0.12, 5.65), pt(bx + 1.38, y0 + 0.12, 5.65), 4.75, 4, 4);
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

  // Upper clerestory + grand double-eave hip-and-gable roof
  const y1 = y0 + hallH + 2.15;
  ptB.friezeBox(0, y1 + 1.35, -1.2, 24.8, 2.75, 11.6, 0xffffff, 5.0);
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

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 3. 清晏舫 / 石舫 (Marble Boat) — 36m carved marble hull + stained glass pavilion + spoked paddle wheels
// ---------------------------------------------------------------------------
function buildMarbleBoat() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const st = model.buckets.stone;
  const tm = model.buckets.timber;
  const ptB = model.buckets.paint;
  const gl = model.buckets.glass;
  const glow = model.buckets.glow;
  const gg = model.buckets.glazedGreen;

  // Lower submerged stone hull with natural waterline darkening
  st.box(0, -0.75, 0, 32.2, 1.9, 8.3, PAL.graniteDark, 0.85);
  // Upper carved Hanbaiyu marble hull
  mb.box(0, 0.95, 0, 32.0, 1.85, 8.2, PAL.marble);
  mb.box(0, 1.72, 0, 32.9, 0.36, 8.75, PAL.marbleShade);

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
  // Carved relief stone medallions along hull flank
  for (let i = -5; i <= 5; i++) {
    for (const sz of [-1, 1]) {
      mb.box(i * 2.8, 0.85, sz * 4.16, 1.75, 0.72, 0.14, PAL.marbleShade);
    }
  }

  // Iconic Western-fusion carved side paddle-wheel boxes (明轮) with visible radial spokes
  for (const sz of [-1, 1]) {
    const z = sz * 4.58;
    const cx = 2.0;
    const cy = 0.22;
    const r = 2.48;
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI;
      const a1 = ((i + 1) / 12) * Math.PI;
      const p0 = pt(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z - 0.36);
      const p1 = pt(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z - 0.36);
      const q0 = pt(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z + 0.36);
      const q1 = pt(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z + 0.36);
      mb.face(p0, p1, q1, q0, PAL.marble);
      const hub = pt(cx, cy, z + sz * 0.32);
      mb.face(hub, sz > 0 ? q0 : p1, sz > 0 ? q1 : p0, hub, PAL.marbleShade);
      // Carved wheel spokes radiating from hub
      mb.beam(
        pt(cx, cy, z + sz * 0.37),
        pt(cx + Math.cos(a0) * (r - 0.18), cy + Math.sin(a0) * (r - 0.18), z + sz * 0.37),
        0.11,
        PAL.marbleDark,
      );
    }
    mb.turn(pt(cx, cy, z + sz * 0.36), 10, PAL.marble, 0, [
      [0, 0.42],
      [0.12, 0.32],
    ]);
  }

  // Two-story Sino-Western painted wood & stained-glass superstructure
  const deckY = 1.88;
  mb.box(0.5, deckY + 1.85, 0, 23.8, 3.7, 6.25, PAL.marble);
  for (let i = -4; i <= 4; i++) {
    const x = 0.5 + i * 2.45;
    for (const sz of [-1, 1]) {
      const wz = sz * 3.16;
      // Warm glowing cabin interior glass + alternating blue/amber stained glass transom
      glow.face(
        pt(x - 0.88, deckY + 0.78, wz),
        pt(x + 0.88, deckY + 0.78, wz),
        pt(x + 0.88, deckY + 2.55, wz),
        pt(x - 0.88, deckY + 2.55, wz),
        PAL.windowWarm,
      );
      gl.face(
        pt(x - 0.88, deckY + 2.55, wz + sz * 0.02),
        pt(x + 0.88, deckY + 2.55, wz + sz * 0.02),
        pt(x + 0.88, deckY + 3.22, wz + sz * 0.02),
        pt(x - 0.88, deckY + 3.22, wz + sz * 0.02),
        i % 2 === 0 ? PAL.glassBlue : PAL.glassAmber,
      );
      tm.beam(pt(x, deckY + 0.78, wz + sz * 0.03), pt(x, deckY + 3.22, wz + sz * 0.03), 0.06, PAL.marble);
      mb.pole(pt(x - 1.18, deckY, sz * 3.42), pt(x - 1.18, deckY + 3.75, sz * 3.42), 0.14, PAL.marble, 8);
    }
  }
  // Ornate bow (-X) and stern (+X) end facades with stained glass & marble pilasters (no blank walls!)
  for (const sx of [-1, 1]) {
    const lx = 0.5 + sx * 11.94;
    for (const wz of [-1.5, 1.5]) {
      glow.face(
        pt(lx, deckY + 0.78, wz - 0.85),
        pt(lx, deckY + 0.78, wz + 0.85),
        pt(lx, deckY + 2.55, wz + 0.85),
        pt(lx, deckY + 2.55, wz - 0.85),
        PAL.windowWarm,
      );
      gl.face(
        pt(lx + sx * 0.02, deckY + 2.55, wz - 0.85),
        pt(lx + sx * 0.02, deckY + 2.55, wz + 0.85),
        pt(lx + sx * 0.02, deckY + 3.22, wz + 0.85),
        pt(lx + sx * 0.02, deckY + 3.22, wz - 0.85),
        PAL.glassBlue,
      );
    }
    mb.pole(pt(lx, deckY, -3.12), pt(lx, deckY + 3.75, -3.12), 0.18, PAL.marble, 8);
    mb.pole(pt(lx, deckY, 0), pt(lx, deckY + 3.75, 0), 0.16, PAL.marble, 8);
    mb.pole(pt(lx, deckY, 3.12), pt(lx, deckY + 3.75, 3.12), 0.18, PAL.marble, 8);
  }
  ptB.friezeBox(0.5, deckY + 3.55, 0, 24.6, 0.42, 6.75, 0xffffff, 4.5);

  // Upper deck balcony with carved balustrades
  const upperY = deckY + 3.78;
  mb.box(0.5, upperY + 0.15, 0, 25.8, 0.3, 7.35, PAL.marbleShade);
  model.marbleRailLine(pt(-12.2, upperY + 0.3, 3.52), pt(13.2, upperY + 0.3, 3.52), 0.92, 2.0);
  model.marbleRailLine(pt(-12.2, upperY + 0.3, -3.52), pt(13.2, upperY + 0.3, -3.52), 0.92, 2.0);
  model.marbleRailLine(pt(-12.2, upperY + 0.3, -3.52), pt(-12.2, upperY + 0.3, 3.52), 0.92, 1.8);
  model.marbleRailLine(pt(13.2, upperY + 0.3, -3.52), pt(13.2, upperY + 0.3, 3.52), 0.92, 1.8);

  // Upper painted pavilion (warm marble core + painted frieze + 360-degree stained glass)
  mb.box(0.5, upperY + 1.85, 0, 19.8, 3.2, 5.25, PAL.marble);
  ptB.friezeBox(0.5, upperY + 3.05, 0, 20.4, 0.65, 5.65, 0xffffff, 4.2);
  for (const sx of [-1, 1]) {
    const ux = 0.5 + sx * 9.95;
    for (const wz of [-1.25, 1.25]) {
      glow.face(
        pt(ux, upperY + 0.72, wz - 0.78),
        pt(ux, upperY + 0.72, wz + 0.78),
        pt(ux, upperY + 2.55, wz + 0.78),
        pt(ux, upperY + 2.55, wz - 0.78),
        PAL.windowWarm,
      );
      gl.face(
        pt(ux + sx * 0.02, upperY + 2.15, wz - 0.78),
        pt(ux + sx * 0.02, upperY + 2.15, wz + 0.78),
        pt(ux + sx * 0.02, upperY + 2.68, wz + 0.78),
        pt(ux + sx * 0.02, upperY + 2.68, wz - 0.78),
        PAL.glassAmber,
      );
    }
    mb.pole(pt(ux, upperY + 0.25, -2.62), pt(ux, upperY + 3.4, -2.62), 0.14, PAL.marble, 8);
    mb.pole(pt(ux, upperY + 0.25, 2.62), pt(ux, upperY + 3.4, 2.62), 0.14, PAL.marble, 8);
  }
  for (let i = -3; i <= 3; i++) {
    const x = 0.5 + i * 2.55;
    for (const sz of [-1, 1]) {
      const wz = sz * 2.67;
      glow.face(
        pt(x - 0.88, upperY + 0.72, wz),
        pt(x + 0.88, upperY + 0.72, wz),
        pt(x + 0.88, upperY + 2.65, wz),
        pt(x - 0.88, upperY + 2.65, wz),
        PAL.windowWarm,
      );
      gl.face(
        pt(x - 0.88, upperY + 2.2, wz + sz * 0.02),
        pt(x + 0.88, upperY + 2.2, wz + sz * 0.02),
        pt(x + 0.88, upperY + 2.75, wz + sz * 0.02),
        pt(x - 0.88, upperY + 2.75, wz + sz * 0.02),
        i % 2 === 0 ? PAL.glassAmber : PAL.glassBlue,
      );
      tm.beam(pt(x - 0.92, upperY + 0.72, wz + sz * 0.03), pt(x - 0.92, upperY + 2.75, wz + sz * 0.03), 0.07, PAL.marble);
    }
  }
  model.rectRoof({
    cx: 0.5,
    y: upperY + 3.35,
    w: 23.2,
    d: 7.6,
    rise: 2.45,
    ridgeW: 16.8,
    sweep: 0.52,
    tileKind: "grey",
    tiles: PAL.greyTile,
    trimKind: "green",
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.marble,
    beasts: false,
  });

  // Bow & stern entry marble railings + carved green glazed prow ornament
  model.marbleRailLine(pt(-15.8, deckY, 3.88), pt(-11.6, deckY, 3.88), 0.95, 1.8);
  model.marbleRailLine(pt(-15.8, deckY, -3.88), pt(-11.6, deckY, -3.88), 0.95, 1.8);
  gg.box(-18.0, 2.45, 0, 0.78, 0.72, 1.15, PAL.greenTile[0]);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 4. 知春亭 (Pavilion of Knowing Spring) — Square double-eave lakeside pavilion with carved seats
// ---------------------------------------------------------------------------
function buildZhichunPavilion() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const tm = model.buckets.timber;
  const ptB = model.buckets.paint;
  const met = model.buckets.metal;
  const rot = Math.PI / 4;

  // Square Hanbaiyu Xumi plinth with 4 cardinal step flights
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

  // Carved marble balustrades with 4 cardinal openings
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
  // Curved red pavilion bench seats (美人靠) in the 4 corner bays
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      tm.box(sx * 2.72, y0 + 0.48, sz * 3.82, 2.15, 0.12, 0.48, PAL.crimson);
      tm.box(sx * 2.72, y0 + 0.98, sz * 4.02, 2.15, 0.1, 0.14, PAL.vermilion);
      tm.box(sx * 3.82, y0 + 0.48, sz * 2.72, 0.48, 0.12, 2.15, PAL.crimson);
      tm.box(sx * 4.02, y0 + 0.98, sz * 2.72, 0.14, 0.1, 2.15, PAL.vermilion);
      // Inner taller structural columns
      mb.turn(pt(sx * 2.2, y0, sz * 2.2), 8, PAL.marble, 0, [
        [0, 0.34],
        [0.22, 0.28],
      ]);
      tm.pole(pt(sx * 2.2, y0 + 0.2, sz * 2.2), pt(sx * 2.2, y0 + 6.5, sz * 2.2), 0.21, PAL.crimson, 10);
    }
  }

  // Suzhou painted lintel frieze + hanging carved openwork cornice (挂落)
  ptB.friezeBox(0, y0 + outerH - 0.28, 0, 8.2, 0.62, 8.2, 0xffffff, 4.0);
  model.dougongLine(pt(-4.1, y0 + outerH + 0.05, 4.15), pt(4.1, y0 + outerH + 0.05, 4.15), y0 + outerH + 0.04, 1.35, 0.42);
  model.dougongLine(pt(-4.1, y0 + outerH + 0.05, -4.15), pt(4.1, y0 + outerH + 0.05, -4.15), y0 + outerH + 0.04, 1.35, 0.42);

  // Lower sweeping square grey-tile roof with emerald glazed trim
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

  // Upper painted clerestory + crowning pyramidal roof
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
// 5. 玉泉山玉峰塔 (Yufeng Pagoda) — 7-story octagonal stone pagoda on Jade Spring Hill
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
// Authentic 4-pillar, 3-bay, 7-roof Qing lakeside ceremonial timber pailou
// ---------------------------------------------------------------------------
function buildYunhuiArch() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const tm = model.buckets.timber;
  const ptB = model.buckets.paint;
  const gg = model.buckets.glazedGold;

  // 4 vermilion pillars with carved Hanbaiyu drum-stone bases (夹杆石) & diagonal timber braces (戗柱)
  const xs = [-6.8, -2.75, 2.75, 6.8];
  for (const [idx, x] of xs.entries()) {
    const inner = idx === 1 || idx === 2;
    const h = inner ? 9.4 : 7.8;
    // Carved marble drum stone pedestal
    mb.box(x, 0.72, 0, 1.15, 1.44, 2.2, PAL.marble);
    mb.box(x, 1.56, 0, 0.95, 0.28, 1.65, PAL.marbleShade);
    // Main crimson timber pillar
    tm.pole(pt(x, 1.4, 0), pt(x, h, 0), 0.27, PAL.vermilion, 10, 0.24);
    // Diagonal leaning brace poles fore & aft
    for (const sz of [-1, 1]) {
      mb.box(x, 0.35, sz * 1.95, 0.65, 0.7, 0.65, PAL.marble);
      tm.pole(pt(x, 0.6, sz * 1.95), pt(x, h * 0.62, sz * 0.24), 0.14, PAL.crimson, 8);
    }
  }

  // Lower & upper Suzhou painted lintel beams (额枋) across all 3 bays
  ptB.friezeBox(0, 6.35, 0, 14.4, 0.92, 0.72, 0xffffff, 4.6);
  ptB.friezeBox(0, 7.65, 0, 6.2, 0.88, 0.74, 0xffffff, 4.2);
  // Carved openwork lattice spandrels (花板) & crimson tie beams
  tm.box(0, 5.78, 0, 14.2, 0.24, 0.56, PAL.vermilion);
  tm.box(0, 6.95, 0, 14.2, 0.22, 0.6, PAL.beamGreen);
  tm.box(0, 8.22, 0, 6.1, 0.24, 0.62, PAL.beamGreen);

  // Dougong clusters beneath main & side roofs
  model.dougongLine(pt(-2.9, 8.5, 0), pt(2.9, 8.5, 0), 8.52, 0.95, 0.9);
  for (const sx of [-1, 1]) {
    model.dougongLine(pt(sx * 3.1, 7.22, 0), pt(sx * 6.8, 7.22, 0), 7.22, 0.95, 0.8);
  }

  // Central grand towering yellow-glazed roof (明间正楼)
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

  // Flanking secondary roofs (次间次楼) + outer cantilevered mini-roofs (边楼)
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
    // Outer wing finial rooflets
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

  // Crowning central golden flame pearl on top ridge
  gg.box(0, 11.05, 0, 0.55, 0.72, 0.35, PAL.goldTrim);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 7. 排云门 (Paiyun Gate) — 5-bay yellow-glazed imperial gatehouse + bronze lions + crimson wing walls
// ---------------------------------------------------------------------------
function buildPaiyunGate() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const tm = model.buckets.timber;
  const wl = model.buckets.wall;
  const ptB = model.buckets.paint;
  const met = model.buckets.metal;

  // Marble terrace platform (embeds into slope down to y=-1.8)
  mb.box(0, -0.4, 0, 26.5, 2.8, 12.8, PAL.marbleShade);
  mb.box(0, 1.12, 0, 25.4, 0.32, 11.8, PAL.marble);
  // Central & flanking steps descending +Z
  for (let s = 0; s < 5; s++) {
    mb.box(0, 1.05 - s * 0.24, 6.2 + s * 0.52, 5.2, 0.26, 0.58, PAL.marble);
  }
  model.marbleRailLine(pt(-12.4, 1.28, 5.7), pt(-3.0, 1.28, 5.7), 0.96, 1.85);
  model.marbleRailLine(pt(3.0, 1.28, 5.7), pt(12.4, 1.28, 5.7), 0.96, 1.85);

  // Iconic pair of Qing bronze guardian lions (铜狮) flanking Paiyun Gate approach cleanly outside stairs
  model.guardianLion(-6.2, 0.0, 9.2, 1);
  model.guardianLion(6.2, 0.0, 9.2, 1);

  // 5-bay gatehouse body: central open passage (width 5.4m) + crimson masonry side rooms with studded gates
  const y0 = 1.28;
  const h = 5.4;
  for (const sx of [-1, 1]) {
    wl.box(sx * 6.8, y0 + h / 2, 0, 8.2, h, 8.2, PAL.crimson);
    // Flanking cinnabar palace courtyard walls (八字红墙) extending East & West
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

  // Front & rear vermilion colonnade columns (6 across)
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
  // Open crimson palace doors folded back with golden brass studs (门钉)
  for (const sx of [-1, 1]) {
    tm.box(sx * 2.55, y0 + 2.2, 1.8, 0.22, 4.2, 2.2, PAL.deepRed);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        met.box(sx * 2.42, y0 + 1.0 + r * 0.65, 1.1 + c * 0.45, 0.08, 0.08, 0.08, PAL.brass);
      }
    }
  }

  // Painted lintel frieze + dougong + sweeping yellow-glazed hip-and-gable roof
  ptB.friezeBox(0, y0 + h - 0.55, 0, 22.8, 1.15, 9.6, 0xffffff, 4.6);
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
// 8. 智慧海 (Sea of Wisdom) — Iconic summit glazed-brick beamless Buddha hall (无梁殿)
// ---------------------------------------------------------------------------
function buildZhihuiHai() {
  const model = new ImperialModel();
  const mb = model.buckets.marble;
  const st = model.buckets.stone;
  const gg = model.buckets.glazedGold;
  const gr = model.buckets.glazedGreen;
  const ptB = model.buckets.paint;
  const glow = model.buckets.glow;
  const met = model.buckets.metal;

  // Commanding summit stone & marble Xumi foundation (anchors deep into mountain crest)
  st.box(0, -3.2, 0, 25.0, 6.4, 16.5, PAL.graniteDark);
  mb.box(0, 0.55, 0, 23.6, 1.25, 15.2, PAL.marble);
  for (let s = 0; s < 5; s++) {
    mb.box(0, 0.95 - s * 0.24, 8.0 + s * 0.48, 4.6, 0.26, 0.54, PAL.marble);
  }
  model.marbleRailLine(pt(-11.5, 1.18, 7.35), pt(-2.6, 1.18, 7.35), 1.0, 1.85);
  model.marbleRailLine(pt(2.6, 1.18, 7.35), pt(11.5, 1.18, 7.35), 1.0, 1.85);
  model.marbleRailLine(pt(-11.5, 1.18, -7.35), pt(-11.5, 1.18, 7.35), 1.0, 2.0);
  model.marbleRailLine(pt(11.5, 1.18, -7.35), pt(11.5, 1.18, 7.35), 1.0, 2.0);

  // Two-story yellow & emerald glazed brick masonry core inlaid with miniature Buddha niches (千佛琉璃砖墙)
  const y0 = 1.18;
  const hallW = 19.2;
  const hallD = 11.4;
  const hallH = 8.4;
  gg.box(0, y0 + hallH / 2, 0, hallW, hallH, hallD, PAL.goldTile[0], 0.96, 0.42);
  // Horizontal emerald-green glazed architectural bands & corner pilasters
  gr.box(0, y0 + 0.45, 0, hallW + 0.28, 0.9, hallD + 0.28, PAL.greenTile[0]);
  gr.box(0, y0 + 4.5, 0, hallW + 0.24, 0.55, hallD + 0.24, PAL.greenTile[1]);
  gr.box(0, y0 + hallH - 0.3, 0, hallW + 0.32, 0.68, hallD + 0.32, PAL.greenTile[0]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      gr.box(sx * (hallW / 2 + 0.05), y0 + hallH / 2, sz * (hallD / 2 + 0.05), 0.72, hallH, 0.72, PAL.greenTile[2]);
    }
  }

  // Three iconic white Hanbaiyu marble arched portals on South (+Z) & North (-Z) facades
  for (const sz of [-1, 1]) {
    for (const [idx, px] of [-5.2, 0, 5.2].entries()) {
      const pw = idx === 1 ? 3.2 : 2.3;
      const ph = idx === 1 ? 4.2 : 3.35;
      mb.box(px, y0 + ph / 2, sz * (hallD / 2 + 0.16), pw + 0.72, ph + 0.52, 0.42, PAL.marble);
      glow.face(
        pt(px - pw / 2, y0 + 0.15, sz * (hallD / 2 + 0.38)),
        pt(px + pw / 2, y0 + 0.15, sz * (hallD / 2 + 0.38)),
        pt(px + pw / 2, y0 + ph - 0.1, sz * (hallD / 2 + 0.38)),
        pt(px - pw / 2, y0 + ph - 0.1, sz * (hallD / 2 + 0.38)),
        PAL.windowWarm,
        0.85,
      );
    }
    // Upper story row of recessed green-framed miniature glazed Buddha niches
    for (let k = -7; k <= 7; k++) {
      gr.box(k * 1.18, y0 + 6.3, sz * (hallD / 2 + 0.12), 0.62, 1.35, 0.18, PAL.greenTile[2]);
      gg.box(k * 1.18, y0 + 6.22, sz * (hallD / 2 + 0.22), 0.36, 0.95, 0.08, PAL.goldTrim, 1.08);
    }
  }

  // Lower yellow-glazed hipped eave skirt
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

  // Upper painted glazed frieze + commanding crowning hipped roof
  ptB.friezeBox(0, y0 + hallH + 0.55, 0, 18.2, 1.15, 10.6, 0xffffff, 4.5);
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

  // Central gilded glazed treasure pinnacle crowning the main ridge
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
console.log("Summer Palace realistic GLB models complete (8 files).");
