#!/usr/bin/env node
/**
 * Generate binary glTF 2.0 (.glb) landmark models for Beijing's Summer Palace (颐和园)
 * without requiring an external Blender installation.
 *
 * Output (gitignored, synced to Cloudflare R2 bucket `scenery-assets`):
 *   public/summer-palace/models/foxiang-ge.glb
 *   public/summer-palace/models/paiyun-dian.glb
 *   public/summer-palace/models/marble-boat.glb
 *   public/summer-palace/models/zhichun-pavilion.glb
 *   public/summer-palace/models/yufeng-pagoda.glb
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

// Beijing Qing Imperial architectural palette
const PAL = {
  goldTile: [0xd9a126, 0xcd9320, 0xe1ad32, 0xc3891b],
  greenTile: [0x2d6d4f, 0x255f44, 0x357a59, 0x21563d],
  greyTile: [0x4c5659, 0x434d50, 0x556063, 0x3d4649],
  vermilion: 0x9e2b21,
  crimson: 0x862119,
  deepRed: 0x5c1814,
  beamBlue: 0x214a5c,
  beamGreen: 0x295e4c,
  goldTrim: 0xdcb14a,
  marble: 0xe6e2d8,
  marbleShade: 0xcbc5b7,
  granite: 0x8d897f,
  graniteDark: 0x67635b,
  plinthRed: 0x7e3127,
  windowWarm: 0xf4c878,
  glassDark: 0x2b3e47,
  brass: 0xe8bc54,
};

type MatKind = "matte" | "glazed" | "metal" | "glow";

class Bucket {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  private c = new T.Color();

  face(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, hex: number, shade = 1) {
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
    this.indices.push(start, start + 1, start + 2);
    if (!tri) this.indices.push(start, start + 2, start + 3);
  }

  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, hex: number, shade = 1) {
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
    this.face(v[4], v[5], v[6], v[7], hex, shade); // +Z
    this.face(v[1], v[0], v[3], v[2], hex, shade * 0.94); // -Z
    this.face(v[5], v[1], v[2], v[6], hex, shade * 0.96); // +X
    this.face(v[0], v[4], v[7], v[3], hex, shade * 0.96); // -X
    this.face(v[7], v[6], v[2], v[3], hex, shade * 1.04); // +Y
    this.face(v[0], v[1], v[5], v[4], hex, shade * 0.8); // -Y
  }

  pole(a: T.Vector3, b: T.Vector3, r0: number, hex: number, sides = 8, r1 = r0, shade = 1) {
    const axis = b.clone().sub(a).normalize();
    const u = new T.Vector3().crossVectors(axis, Math.abs(axis.y) > 0.99 ? pt(1, 0, 0) : UP).normalize();
    const v = new T.Vector3().crossVectors(axis, u);
    const rim = (i: number) => {
      const t = (TAU * (i + 0.5)) / sides;
      return u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
    };
    const base: T.Vector3[] = [],
      top: T.Vector3[] = [];
    let prev = rim(0);
    for (let i = 1; i <= sides; i++) {
      const next = rim(i);
      const p = a.clone().addScaledVector(prev, r0),
        q = a.clone().addScaledVector(next, r0);
      const s = b.clone().addScaledVector(prev, r1),
        r = b.clone().addScaledVector(next, r1);
      this.face(p, s, r, q, hex, shade);
      base.push(p);
      top.push(s);
      prev = next;
    }
    for (let i = 1; i < sides - 1; i++) {
      this.face(base[0], base[i + 1], base[i], base[0], hex, shade * 0.85);
      this.face(top[0], top[i], top[i + 1], top[0], hex, shade * 1.04);
    }
  }

  beam(a: T.Vector3, b: T.Vector3, w: number, hex: number, shade = 1) {
    this.pole(a, b, w * Math.SQRT1_2, hex, 4, w * Math.SQRT1_2, shade);
  }

  turn(center: T.Vector3, sides: number, hex: number, angleOffset: number, profile: [number, number][], shade = 1) {
    const ring = (i: number) => {
      const [h, r] = profile[i];
      return Array.from({ length: sides }, (_, k) => radial(angleOffset + (k * TAU) / sides, r, h).add(center));
    };
    let a = ring(0);
    for (let i = 1; i < profile.length; i++) {
      const b = ring(i);
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        this.face(a[j], b[j], b[k], a[k], hex, shade);
        if (i === 1) {
          const bot = lift(center, profile[0][0]);
          this.face(bot, a[j], a[k], bot, hex, shade * 0.8);
        }
        if (i === profile.length - 1) {
          const top = lift(center, profile[i][0]);
          this.face(top, b[k], b[j], top, hex, shade * 1.04);
        }
      }
      a = b;
    }
  }

  buildGeometry(): T.BufferGeometry | null {
    if (!this.indices.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    // Split normals cleanly per-face by computing vertex normals on non-indexed or smooth indexed:
    // Our faces are mostly architectural flat panels + cylinders; convert to non-indexed for crisp architectural shading.
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    g.dispose();
    return flat;
  }
}

class ImperialModel {
  buckets: Record<MatKind, Bucket> = {
    matte: new Bucket(),
    glazed: new Bucket(),
    metal: new Bucket(),
    glow: new Bucket(),
  };

  /** Sweeping curved polygonal Qing roof (4 or 8 sides) with upturned flying eaves */
  polyRoof(opts: {
    sides: number;
    y: number;
    inner: number;
    outer: number;
    rise: number;
    sweep: number;
    tiles: number[];
    trimHex?: number;
    ridgeHex?: number;
    angleOffset?: number;
    cols?: number;
    rows?: number;
  }) {
    const {
      sides,
      y,
      inner,
      outer,
      rise,
      sweep,
      tiles,
      trimHex = PAL.greenTile[0],
      ridgeHex = PAL.goldTrim,
      angleOffset = Math.PI / sides,
      cols = 10,
      rows = 5,
    } = opts;
    const g = this.buckets.glazed;
    const m = this.buckets.matte;
    const thickness = 0.24;
    for (let f = 0; f < sides; f++) {
      const a = angleOffset + (f * TAU) / sides;
      const b = angleOffset + ((f + 1) * TAU) / sides;
      const surf = (t: number, s: number) => {
        const corner = (2 * s - 1) ** 4;
        const radius = inner + (outer - inner) * t + 0.22 * corner * t ** 3.5;
        const h = y + rise * (1 - t) ** 1.72 + sweep * corner * t ** 2.8;
        const flute = Math.round(s * cols) % 2 ? 0.032 : 0;
        return radial(a, radius, h + flute).lerp(radial(b, radius, h + flute), s);
      };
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
          const hex = i === rows - 1 ? trimHex : tiles[(j + f) % tiles.length];
          g.face(p, q, r, u, hex);
          if (i === rows - 1) {
            m.face(q, r, lift(r, -thickness), lift(q, -thickness), PAL.beamGreen);
            m.face(lift(p, -thickness), lift(q, -thickness), lift(r, -thickness), lift(u, -thickness), PAL.beamBlue);
          }
        }
        g.beam(lift(surf(t0, 0), 0.08), lift(surf(t1, 0), 0.08), 0.24, ridgeHex);
      }
      const tip = surf(1, 0);
      const hook = radial(a, outer + 0.45, tip.y + 0.48);
      g.pole(tip, hook, 0.11, ridgeHex, 6, 0.03);
    }
  }

  /** Sweeping rectangular imperial hip-and-gable roof (歇山顶 / 庑殿顶) */
  rectRoof(opts: {
    cx?: number;
    cz?: number;
    y: number;
    w: number;
    d: number;
    rise: number;
    ridgeW: number;
    sweep?: number;
    tiles: number[];
    trimHex?: number;
    ridgeHex?: number;
  }) {
    const {
      cx = 0,
      cz = 0,
      y,
      w,
      d,
      rise,
      ridgeW,
      sweep = 0.72,
      tiles,
      trimHex = PAL.greenTile[0],
      ridgeHex = PAL.goldTrim,
    } = opts;
    const g = this.buckets.glazed;
    const m = this.buckets.matte;
    const rows = 5;
    const colsX = 14;
    const colsZ = 8;
    const hw = w / 2,
      hd = d / 2,
      hr = ridgeW / 2;

    // Front (+Z) & Back (-Z) main slopes
    for (const side of [-1, 1]) {
      const surf = (t: number, s: number) => {
        const u = 2 * s - 1; // -1..1 along X
        const xSpan = hr + (hw - hr) * t;
        const x = cx + u * xSpan;
        const z = cz + side * (hd * t);
        const corner = u ** 4;
        const h = y + rise * (1 - t) ** 1.7 + sweep * corner * t ** 2.6;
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
          const hex = i === rows - 1 ? trimHex : tiles[j % tiles.length];
          g.face(p, q, r, u, hex);
          if (i === rows - 1) {
            m.face(q, r, lift(r, -0.26), lift(q, -0.26), PAL.beamGreen);
          }
        }
      }
      // Corner hip ridges
      for (const sx of [-1, 1]) {
        const s = sx < 0 ? 0 : 1;
        for (let i = 0; i < rows; i++) {
          g.beam(lift(surf(i / rows, s), 0.08), lift(surf((i + 1) / rows, s), 0.08), 0.24, ridgeHex);
        }
      }
    }
    // East (+X) & West (-X) hipped side slopes
    for (const side of [-1, 1]) {
      const surf = (t: number, s: number) => {
        const u = 2 * s - 1; // -1..1 along Z
        const x = cx + side * (hr + (hw - hr) * t);
        const z = cz + u * (hd * t);
        const corner = u ** 4;
        const h = y + rise * (1 - t) ** 1.7 + sweep * corner * t ** 2.6;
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
          const hex = i === rows - 1 ? trimHex : tiles[j % tiles.length];
          g.face(p, q, r, u, hex);
          if (i === rows - 1) {
            m.face(q, r, lift(r, -0.26), lift(q, -0.26), PAL.beamGreen);
          }
        }
      }
    }
    // Main ridge beam + chiwen finials
    g.beam(pt(cx - hr, y + rise + 0.14, cz), pt(cx + hr, y + rise + 0.14, cz), 0.36, ridgeHex);
    for (const sx of [-1, 1]) {
      g.box(cx + sx * (hr - 0.1), y + rise + 0.55, cz, 0.42, 0.85, 0.32, ridgeHex);
    }
  }

  /** Marble balustrade around an octagon or rectangle */
  marbleRailLine(a: T.Vector3, b: T.Vector3, height = 1.05, spacing = 1.8) {
    const m = this.buckets.matte;
    const dist = a.distanceTo(b);
    const count = Math.max(1, Math.round(dist / spacing));
    m.beam(lift(a, 0.16), lift(b, 0.16), 0.2, PAL.marbleShade);
    m.beam(lift(a, height - 0.08), lift(b, height - 0.08), 0.18, PAL.marble);
    m.face(lift(a, 0.2), lift(b, 0.2), lift(b, height - 0.14), lift(a, height - 0.14), PAL.marble, 0.96);
    for (let i = 0; i <= count; i++) {
      const p = a.clone().lerp(b, i / count);
      m.pole(p, lift(p, height + 0.14), 0.11, PAL.marble, 4);
      m.pole(lift(p, height + 0.14), lift(p, height + 0.28), 0.14, PAL.marble, 6, 0.05);
    }
  }

  /** Export all non-empty material buckets into a valid glTF 2.0 binary (.glb) Buffer */
  toGlb(): Buffer {
    const matDefs: Record<MatKind, { name: string; roughness: number; metalness: number; emissive?: [number, number, number] }> = {
      matte: { name: "imperial_matte", roughness: 0.86, metalness: 0.02 },
      glazed: { name: "imperial_glazed", roughness: 0.3, metalness: 0.1 },
      metal: { name: "imperial_brass", roughness: 0.28, metalness: 0.82 },
      glow: { name: "imperial_lantern", roughness: 0.45, metalness: 0.0, emissive: [0.35, 0.22, 0.07] },
    };

    const chunks: Buffer[] = [];
    let byteOffset = 0;
    const bufferViews: Record<string, unknown>[] = [];
    const accessors: Record<string, unknown>[] = [];
    const materials: Record<string, unknown>[] = [];
    const primitives: Record<string, unknown>[] = [];

    function pushArray(arr: Float32Array, target: number, type: "VEC3", computeBounds = false) {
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

      const count = arr.length / 3;
      const acc: Record<string, unknown> = {
        bufferView: bvIndex,
        componentType: 5126, // FLOAT
        count,
        type,
      };
      if (computeBounds) {
        const min = [Infinity, Infinity, Infinity];
        const max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < arr.length; i += 3) {
          for (let k = 0; k < 3; k++) {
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

    for (const kind of ["matte", "glazed", "metal", "glow"] as MatKind[]) {
      const geo = this.buckets[kind].buildGeometry();
      if (!geo) continue;
      const pos = geo.getAttribute("position").array as Float32Array;
      const nor = geo.getAttribute("normal").array as Float32Array;
      const col = geo.getAttribute("color").array as Float32Array;
      const posAcc = pushArray(pos, 34962, "VEC3", true);
      const norAcc = pushArray(nor, 34962, "VEC3", false);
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
        attributes: { POSITION: posAcc, NORMAL: norAcc, COLOR_0: colAcc },
        material: matIdx,
        mode: 4, // TRIANGLES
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
      asset: { version: "2.0", generator: "scenery-summer-palace-builder" },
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
    // GLB Header
    out.writeUInt32LE(0x46546c67, 0); // "glTF"
    out.writeUInt32LE(2, 4);
    out.writeUInt32LE(totalLength, 8);
    // JSON chunk
    out.writeUInt32LE(jsonBuf.byteLength, 12);
    out.writeUInt32LE(0x4e4f534a, 16); // "JSON"
    jsonBuf.copy(out, 20);
    // BIN chunk
    const binOff = 20 + jsonBuf.byteLength;
    out.writeUInt32LE(binBuf.byteLength, binOff);
    out.writeUInt32LE(0x004e4942, binOff + 4); // "BIN\0"
    binBuf.copy(out, binOff + 8);
    return out;
  }
}

// ---------------------------------------------------------------------------
// 1. 佛香阁 (Tower of Buddhist Incense) — 8-sided, 3-story, 4-eave tower on 20m stone plinth
// Origin y = 0 sits at the plinth upper terrace (world y ≈ 42m on Longevity Hill);
// stone base extends down to y = -22m to anchor solidly into the steep hill slope.
// ---------------------------------------------------------------------------
function buildFoxiangGe() {
  const model = new ImperialModel();
  const m = model.buckets.matte;
  const g = model.buckets.glazed;
  const met = model.buckets.metal;
  const glow = model.buckets.glow;
  const rot = Math.PI / 8;

  // Massive tapering octagonal masonry plinth (stone base + upper crimson/marble gallery)
  m.turn(pt(0, 0, 0), 8, PAL.graniteDark, rot, [
    [-22, 22.0],
    [-10, 18.8],
    [-9.4, 19.2],
  ]);
  m.turn(pt(0, 0, 0), 8, PAL.granite, rot, [
    [-9.4, 18.4],
    [-1.4, 16.0],
    [-0.9, 16.4],
  ]);
  // White marble xumi deck cap
  m.turn(pt(0, 0, 0), 8, PAL.marble, rot, [
    [-0.9, 16.4],
    [0.0, 16.2],
    [0.15, 15.8],
  ]);
  // Decorative crimson stone arch panels on lower plinth faces
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * TAU) / 8;
    const b = rot + ((i + 1) * TAU) / 8;
    const p1 = radial(a, 16.6, -7.8).lerp(radial(b, 16.6, -7.8), 0.2);
    const p2 = radial(a, 16.6, -7.8).lerp(radial(b, 16.6, -7.8), 0.8);
    m.face(p1, p2, lift(p2, 5.4), lift(p1, 5.4), PAL.plinthRed);
    // Marble balustrades around the top terrace (leave south face open for steps)
    const rA = radial(a, 15.6, 0.15);
    const rB = radial(b, 15.6, 0.15);
    if (i !== 2) model.marbleRailLine(rA, rB, 1.15, 2.2);
  }
  // Twin grand front staircases descending south (+Z) from terrace
  for (const sx of [-1, 1]) {
    for (let s = 0; s < 18; s++) {
      const y = -0.35 - s * 0.62;
      const z = 14.8 + s * 0.85;
      m.box(sx * 3.8, y, z, 3.6, 0.7, 1.0, PAL.granite);
    }
    m.beam(pt(sx * 5.7, 0.3, 14.4), pt(sx * 5.7, -10.8, 30.2), 0.45, PAL.marble);
    m.beam(pt(sx * 1.9, 0.3, 14.4), pt(sx * 1.9, -10.8, 30.2), 0.45, PAL.marble);
  }

  // Three-story, four-eave octagonal tower
  const stories = [
    { y0: 0.15, h: 7.4, coreR: 11.4, colR: 13.0, roofIn: 10.6, roofOut: 16.4, rise: 3.1 },
    { y0: 7.8, h: 6.4, coreR: 9.8, colR: 11.2, roofIn: 9.0, roofOut: 14.2, rise: 2.8 },
    { y0: 14.6, h: 5.8, coreR: 8.2, colR: 9.5, roofIn: 7.3, roofOut: 12.2, rise: 2.6 },
  ];

  // Lower veranda eave (1st of 4 eaves) + upper 2nd, 3rd + crowning conical 4th eave
  for (const [idx, st] of stories.entries()) {
    // Octagonal crimson hall core
    m.turn(pt(0, st.y0, 0), 8, PAL.crimson, rot, [
      [0, st.coreR],
      [st.h, st.coreR],
    ]);
    // Painted blue-green dougong frieze below roof
    m.turn(pt(0, st.y0 + st.h - 1.15, 0), 8, PAL.beamBlue, rot, [
      [0, st.colR + 0.18],
      [0.65, st.colR + 0.18],
    ]);
    m.turn(pt(0, st.y0 + st.h - 0.5, 0), 8, PAL.beamGreen, rot, [
      [0, st.colR + 0.32],
      [0.52, st.colR + 0.32],
    ]);

    for (let i = 0; i < 8; i++) {
      const a = rot + (i * TAU) / 8;
      const b = rot + ((i + 1) * TAU) / 8;
      // Corner & intermediate crimson columns
      for (const t of [0, 0.33, 0.67]) {
        const base = radial(a, st.colR, st.y0).lerp(radial(b, st.colR, st.y0), t);
        m.pole(base, lift(base, st.h), 0.3, PAL.vermilion, 8);
      }
      // Upper balcony railing on floors 2 & 3
      if (idx > 0) {
        const ra = radial(a, st.colR + 0.15, st.y0);
        const rb = radial(b, st.colR + 0.15, st.y0);
        m.beam(lift(ra, 0.95), lift(rb, 0.95), 0.14, PAL.vermilion);
        m.face(lift(ra, 0.1), lift(rb, 0.1), lift(rb, 0.9), lift(ra, 0.9), PAL.deepRed);
      }
      // Warm glowing palace window / door panel centered on each octagon face
      const wA = radial(a, st.coreR + 0.08, st.y0 + 1.0).lerp(radial(b, st.coreR + 0.08, st.y0 + 1.0), 0.28);
      const wB = radial(a, st.coreR + 0.08, st.y0 + 1.0).lerp(radial(b, st.coreR + 0.08, st.y0 + 1.0), 0.72);
      glow.face(wA, wB, lift(wB, st.h - 2.3), lift(wA, st.h - 2.3), PAL.windowWarm);
      // Mullion framing over window
      m.beam(wA, lift(wA, st.h - 2.3), 0.12, PAL.vermilion);
      m.beam(wB, lift(wB, st.h - 2.3), 0.12, PAL.vermilion);
    }

    // Sweeping yellow glazed eave for this story
    model.polyRoof({
      sides: 8,
      y: st.y0 + st.h - 0.15,
      inner: st.roofIn,
      outer: st.roofOut,
      rise: st.rise,
      sweep: 0.95,
      tiles: PAL.goldTile,
      trimHex: PAL.greenTile[0],
      ridgeHex: PAL.goldTrim,
      angleOffset: rot,
      cols: 8,
      rows: 4,
    });
  }

  // 4th crowning conical roof (攒尖顶)
  const topY = 23.0;
  m.turn(pt(0, topY - 2.6, 0), 8, PAL.beamBlue, rot, [
    [0, 7.2],
    [2.6, 6.8],
  ]);
  model.polyRoof({
    sides: 8,
    y: topY,
    inner: 0.45,
    outer: 10.6,
    rise: 7.4,
    sweep: 1.15,
    tiles: PAL.goldTile,
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.goldTrim,
    angleOffset: rot,
    cols: 8,
    rows: 6,
  });

  // Crowning gilded bronze lotus baoding finial
  met.turn(pt(0, topY + 7.2, 0), 12, PAL.brass, 0, [
    [0, 1.3],
    [0.5, 1.55],
    [1.2, 0.95],
    [2.1, 1.15],
    [3.0, 0.48],
    [4.4, 0.16],
    [5.2, 0.04],
  ]);
  // Gold collar rings on ridges
  g.turn(pt(0, topY + 6.9, 0), 8, PAL.goldTrim, rot, [
    [0, 1.6],
    [0.45, 1.35],
  ]);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 2. 排云殿 (Hall of Dispelling Clouds) — 7-bay double-eave yellow-glazed palace
// Origin y = 0 at ground front terrace. Front faces +Z (south toward Kunming Lake).
// ---------------------------------------------------------------------------
function buildPaiyunDian() {
  const model = new ImperialModel();
  const m = model.buckets.matte;
  const glow = model.buckets.glow;

  // Double-tiered white marble Xumi terrace
  m.box(0, 0.7, 0, 38, 1.4, 24, PAL.marbleShade);
  m.box(0, 1.65, 0, 36.5, 0.5, 22.5, PAL.marble);
  m.box(0, 2.3, -1, 33, 0.9, 19, PAL.marble);
  // Central imperial carved dragon ramp (丹陛) facing +Z
  m.face(pt(-2.6, 2.75, 8.5), pt(2.6, 2.75, 8.5), pt(2.6, 0.05, 14.8), pt(-2.6, 0.05, 14.8), PAL.marble, 1.02);
  for (const sx of [-1, 1]) {
    m.beam(pt(sx * 2.8, 2.9, 8.5), pt(sx * 2.8, 0.25, 14.8), 0.36, PAL.marble);
    m.box(sx * 5.2, 1.35, 11.6, 4.2, 2.6, 6.2, PAL.marbleShade);
  }
  // Balustrades along terrace front
  model.marbleRailLine(pt(-18, 1.9, 11), pt(-7.6, 1.9, 11), 1.0, 2.2);
  model.marbleRailLine(pt(7.6, 1.9, 11), pt(18, 1.9, 11), 1.0, 2.2);
  model.marbleRailLine(pt(-18, 1.9, -11), pt(-18, 1.9, 11), 1.0, 2.4);
  model.marbleRailLine(pt(18, 1.9, -11), pt(18, 1.9, 11), 1.0, 2.4);

  // Main 7-bay crimson palace hall
  const y0 = 2.75;
  const hallH = 6.2;
  m.box(0, y0 + hallH / 2, -1.2, 27.6, hallH, 13.4, PAL.crimson);
  // Painted architrave frieze
  m.box(0, y0 + hallH - 0.55, -1.2, 29.8, 1.1, 15.8, PAL.beamBlue);
  m.box(0, y0 + hallH - 0.1, -1.2, 30.2, 0.45, 16.2, PAL.beamGreen);

  // Perimeter crimson columns (8 across front/back, 5 deep)
  for (let i = 0; i < 8; i++) {
    const x = -14.2 + (i * 28.4) / 7;
    m.pole(pt(x, y0, 6.5), pt(x, y0 + hallH, 6.5), 0.28, PAL.vermilion, 8);
    m.pole(pt(x, y0, -8.9), pt(x, y0 + hallH, -8.9), 0.28, PAL.vermilion, 8);
  }
  for (let j = 1; j < 4; j++) {
    const z = -8.9 + (j * 15.4) / 4;
    m.pole(pt(-14.2, y0, z), pt(-14.2, y0 + hallH, z), 0.28, PAL.vermilion, 8);
    m.pole(pt(14.2, y0, z), pt(14.2, y0 + hallH, z), 0.28, PAL.vermilion, 8);
  }
  // Glowing golden-amber lattice doors along front facade
  for (let bay = -3; bay <= 3; bay++) {
    const bx = bay * 3.6;
    glow.face(
      pt(bx - 1.25, y0 + 0.5, 5.58),
      pt(bx + 1.25, y0 + 0.5, 5.58),
      pt(bx + 1.25, y0 + 4.6, 5.58),
      pt(bx - 1.25, y0 + 4.6, 5.58),
      PAL.windowWarm,
    );
  }

  // Lower sweeping yellow eave
  model.rectRoof({
    cz: -1.2,
    y: y0 + hallH - 0.2,
    w: 34.4,
    d: 20.6,
    rise: 2.5,
    ridgeW: 25.5,
    sweep: 0.72,
    tiles: PAL.goldTile,
  });

  // Upper clerestory & grand hip-and-gable roof
  const y1 = y0 + hallH + 2.0;
  m.box(0, y1 + 1.35, -1.2, 24.4, 2.7, 11.4, PAL.beamBlue);
  m.box(0, y1 + 2.4, -1.2, 24.8, 0.5, 11.8, PAL.beamGreen);
  // Plaque under upper eaves ("排云殿")
  m.box(0, y1 + 1.4, 4.65, 2.1, 2.6, 0.22, PAL.goldTrim);
  m.box(0, y1 + 1.4, 4.78, 1.65, 2.1, 0.08, PAL.beamBlue);

  model.rectRoof({
    cz: -1.2,
    y: y1 + 2.5,
    w: 29.8,
    d: 17.2,
    rise: 5.2,
    ridgeW: 17.5,
    sweep: 0.95,
    tiles: PAL.goldTile,
  });

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 3. 清晏舫 / 石舫 (Marble Boat) — 36m carved marble hull + 2-story painted pavilion
// Origin y = 0 at Kunming Lake waterline, length along X (-18..+18).
// ---------------------------------------------------------------------------
function buildMarbleBoat() {
  const model = new ImperialModel();
  const m = model.buckets.matte;
  const g = model.buckets.glazed;
  const glow = model.buckets.glow;

  // Carved marble hull resting in lake water (y = -1.6 to +1.85)
  m.box(0, 0.1, 0, 32, 3.4, 8.2, PAL.marble);
  // Tapered prow (-X) and stern (+X)
  for (const sx of [-1, 1]) {
    const x0 = sx * 16;
    const x1 = sx * 19.6;
    const zIn = 4.1,
      zTip = sx < 0 ? 1.5 : 2.9;
    // Side hull flares
    for (const sz of [-1, 1]) {
      m.face(
        pt(x0, -1.6, sz * zIn),
        pt(x1, -1.3, sz * zTip),
        pt(x1, 2.05, sz * (zTip + 0.25)),
        pt(x0, 1.8, sz * (zIn + 0.15)),
        PAL.marble,
        0.97,
      );
    }
    // End bow/stern transom & top deck extension
    m.face(
      pt(x1, -1.3, -zTip),
      pt(x1, -1.3, zTip),
      pt(x1, 2.05, zTip + 0.25),
      pt(x1, 2.05, -(zTip + 0.25)),
      PAL.marbleShade,
    );
    m.face(
      pt(x0, 1.8, -zIn),
      pt(x1, 2.05, -zTip),
      pt(x1, 2.05, zTip),
      pt(x0, 1.8, zIn),
      PAL.marble,
      1.03,
    );
  }
  // Ornate carved marble gunwale band
  m.box(0, 1.65, 0, 32.8, 0.42, 8.7, PAL.marbleShade);

  // Two famous Western-fusion carved side paddle-wheel boxes (明轮)
  for (const sz of [-1, 1]) {
    const z = sz * 4.55;
    // Semi-circular paddle drum approximated with 10 facets
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI;
      const a1 = ((i + 1) / 8) * Math.PI;
      const r = 2.45;
      const p0 = pt(2 + Math.cos(a0) * r, 0.2 + Math.sin(a0) * r, z - 0.35);
      const p1 = pt(2 + Math.cos(a1) * r, 0.2 + Math.sin(a1) * r, z - 0.35);
      const q0 = pt(2 + Math.cos(a0) * r, 0.2 + Math.sin(a0) * r, z + 0.35);
      const q1 = pt(2 + Math.cos(a1) * r, 0.2 + Math.sin(a1) * r, z + 0.35);
      m.face(p0, p1, q1, q0, PAL.marble);
      const cA = pt(2, 0.2, z + sz * 0.35);
      m.face(cA, sz > 0 ? q0 : p1, sz > 0 ? q1 : p0, cA, PAL.marbleShade);
    }
  }

  // Two-story painted wood-and-glass superstructure
  const deckY = 1.85;
  // Lower deck cabin (y = 1.85..5.6)
  m.box(0.5, deckY + 1.85, 0, 23.6, 3.7, 6.2, PAL.marble);
  // Stained glass arched bays along both sides
  for (let i = -4; i <= 4; i++) {
    const x = 0.5 + i * 2.45;
    for (const sz of [-1, 1]) {
      glow.face(
        pt(x - 0.85, deckY + 0.85, sz * 3.16),
        pt(x + 0.85, deckY + 0.85, sz * 3.16),
        pt(x + 0.85, deckY + 3.1, sz * 3.16),
        pt(x - 0.85, deckY + 3.1, sz * 3.16),
        PAL.windowWarm,
      );
      m.pole(pt(x - 1.18, deckY, sz * 3.4), pt(x - 1.18, deckY + 3.75, sz * 3.4), 0.13, PAL.marble, 6);
    }
  }
  // Upper deck floor + white balustrades
  const upperY = deckY + 3.75;
  m.box(0.5, upperY + 0.15, 0, 25.4, 0.3, 7.2, PAL.marbleShade);
  model.marbleRailLine(pt(-12, upperY + 0.3, 3.45), pt(13, upperY + 0.3, 3.45), 0.9, 2.2);
  model.marbleRailLine(pt(-12, upperY + 0.3, -3.45), pt(13, upperY + 0.3, -3.45), 0.9, 2.2);

  // Upper cabin + curved Chinese grey-slate roof
  m.box(0.5, upperY + 1.85, 0, 19.6, 3.2, 5.2, PAL.beamBlue);
  for (let i = -3; i <= 3; i++) {
    const x = 0.5 + i * 2.55;
    for (const sz of [-1, 1]) {
      glow.face(
        pt(x - 0.85, upperY + 0.75, sz * 2.66),
        pt(x + 0.85, upperY + 0.75, sz * 2.66),
        pt(x + 0.85, upperY + 2.75, sz * 2.66),
        pt(x - 0.85, upperY + 2.75, sz * 2.66),
        PAL.windowWarm,
      );
    }
  }
  model.rectRoof({
    cx: 0.5,
    y: upperY + 3.35,
    w: 22.8,
    d: 7.4,
    rise: 2.35,
    ridgeW: 16.5,
    sweep: 0.45,
    tiles: PAL.greyTile,
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.marble,
  });

  // Bow & stern entry marble railings
  model.marbleRailLine(pt(-15.5, deckY, 3.85), pt(-11.5, deckY, 3.85), 0.95, 1.8);
  model.marbleRailLine(pt(-15.5, deckY, -3.85), pt(-11.5, deckY, -3.85), 0.95, 1.8);
  // Subtle turquoise glazed crest ornament on bow
  g.box(-17.8, 2.4, 0, 0.7, 0.7, 1.1, PAL.greenTile[0]);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 4. 知春亭 (Pavilion of Knowing Spring) — Square double-eave lakeside pavilion
// ---------------------------------------------------------------------------
function buildZhichunPavilion() {
  const model = new ImperialModel();
  const m = model.buckets.matte;
  const met = model.buckets.metal;
  const rot = Math.PI / 4;

  // Square white marble plinth (embeds down to y = -1.5m into island earth)
  m.box(0, -0.3, 0, 11.4, 2.4, 11.4, PAL.marbleShade);
  m.box(0, 1.05, 0, 11.0, 0.35, 11.0, PAL.marble);

  // Balustrades with openings on North/South/East/West centers
  const r = 5.3;
  for (const s of [-1, 1]) {
    model.marbleRailLine(pt(-r, 1.22, s * r), pt(-1.6, 1.22, s * r), 0.92, 1.5);
    model.marbleRailLine(pt(1.6, 1.22, s * r), pt(r, 1.22, s * r), 0.92, 1.5);
    model.marbleRailLine(pt(s * r, 1.22, -r), pt(s * r, 1.22, -1.6), 0.92, 1.5);
    model.marbleRailLine(pt(s * r, 1.22, 1.6), pt(s * r, 1.22, r), 0.92, 1.5);
  }

  // 12 vermilion outer columns + 4 taller inner columns
  const y0 = 1.22;
  const outerH = 3.65;
  const colPos = [-3.9, -1.45, 1.45, 3.9];
  for (const x of colPos) {
    for (const z of [-3.9, 3.9]) {
      m.pole(pt(x, y0, z), pt(x, y0 + outerH, z), 0.16, PAL.vermilion, 8);
    }
  }
  for (const z of [-1.45, 1.45]) {
    for (const x of [-3.9, 3.9]) {
      m.pole(pt(x, y0, z), pt(x, y0 + outerH, z), 0.16, PAL.vermilion, 8);
    }
  }
  // Inner columns & wooden bench seats (美人靠)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      m.pole(pt(sx * 2.2, y0, sz * 2.2), pt(sx * 2.2, y0 + 6.4, sz * 2.2), 0.2, PAL.crimson, 8);
    }
  }
  // Painted Suzhou lintel beams
  for (const s of [-1, 1]) {
    m.beam(pt(-4.1, y0 + outerH - 0.25, s * 3.9), pt(4.1, y0 + outerH - 0.25, s * 3.9), 0.34, PAL.beamBlue);
    m.beam(pt(s * 3.9, y0 + outerH - 0.25, -4.1), pt(s * 3.9, y0 + outerH - 0.25, 4.1), 0.34, PAL.beamBlue);
    m.beam(pt(-4.1, y0 + outerH + 0.08, s * 3.9), pt(4.1, y0 + outerH + 0.08, s * 3.9), 0.26, PAL.beamGreen);
    m.beam(pt(s * 3.9, y0 + outerH + 0.08, -4.1), pt(s * 3.9, y0 + outerH + 0.08, 4.1), 0.26, PAL.beamGreen);
  }

  // Lower sweeping grey-tile with green glazed trim square eave
  model.polyRoof({
    sides: 4,
    y: y0 + outerH,
    inner: 3.4,
    outer: 7.4,
    rise: 2.05,
    sweep: 0.78,
    tiles: PAL.greyTile,
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.greenTile[2],
    angleOffset: rot,
    cols: 12,
    rows: 4,
  });

  // Upper clerestory frieze & crowning pyramidal roof
  m.box(0, y0 + outerH + 2.35, 0, 5.2, 1.35, 5.2, PAL.beamBlue);
  model.polyRoof({
    sides: 4,
    y: y0 + outerH + 2.95,
    inner: 0.22,
    outer: 5.5,
    rise: 3.85,
    sweep: 0.85,
    tiles: PAL.greyTile,
    trimHex: PAL.greenTile[0],
    ridgeHex: PAL.greenTile[2],
    angleOffset: rot,
    cols: 10,
    rows: 5,
  });

  // Gilded bronze pinnacle
  met.turn(pt(0, y0 + outerH + 6.7, 0), 10, PAL.brass, 0, [
    [0, 0.52],
    [0.35, 0.6],
    [0.85, 0.26],
    [1.45, 0.36],
    [2.25, 0.05],
  ]);

  return model.toGlb();
}

// ---------------------------------------------------------------------------
// 5. 玉泉山玉峰塔 (Yufeng Pagoda) — Borrowed-scenery 7-story octagonal stone pagoda
// ---------------------------------------------------------------------------
function buildYufengPagoda() {
  const model = new ImperialModel();
  const m = model.buckets.matte;
  const met = model.buckets.metal;
  const rot = Math.PI / 8;

  // Embedded stone foundation + 7 tapering octagonal stories (~33m tall)
  m.turn(pt(0, 0, 0), 8, PAL.marbleShade, rot, [
    [-6, 6.2],
    [0, 5.6],
    [2.6, 5.2],
  ]);
  let y = 2.6;
  for (let level = 0; level < 7; level++) {
    const t = level / 6;
    const h = 4.2 - t * 1.1;
    const r = 4.4 - t * 1.55;
    m.turn(pt(0, y, 0), 8, PAL.marble, rot, [
      [0, r],
      [h, r * 0.96],
    ]);
    model.polyRoof({
      sides: 8,
      y: y + h - 0.2,
      inner: r * 0.84,
      outer: r + 1.45 - t * 0.35,
      rise: 1.05 - t * 0.2,
      sweep: 0.26,
      tiles: PAL.greyTile,
      trimHex: PAL.greyTile[0],
      ridgeHex: PAL.marbleShade,
      angleOffset: rot,
      cols: 4,
      rows: 2,
    });
    y += h + 0.55;
  }
  model.polyRoof({
    sides: 8,
    y: y - 0.3,
    inner: 0.18,
    outer: 3.1,
    rise: 2.6,
    sweep: 0.3,
    tiles: PAL.greyTile,
    trimHex: PAL.greyTile[0],
    ridgeHex: PAL.marbleShade,
    angleOffset: rot,
    cols: 4,
    rows: 3,
  });
  met.turn(pt(0, y + 2.2, 0), 8, PAL.brass, 0, [
    [0, 0.55],
    [1.2, 0.35],
    [3.8, 0.06],
  ]);
  return model.toGlb();
}

const jobs: [string, () => Buffer][] = [
  ["foxiang-ge.glb", buildFoxiangGe],
  ["paiyun-dian.glb", buildPaiyunDian],
  ["marble-boat.glb", buildMarbleBoat],
  ["zhichun-pavilion.glb", buildZhichunPavilion],
  ["yufeng-pagoda.glb", buildYufengPagoda],
];

for (const [name, fn] of jobs) {
  const glb = fn();
  const dest = resolve(OUT_DIR, name);
  writeFileSync(dest, glb);
  console.log(`  Generated ${name} (${(glb.byteLength / 1024).toFixed(1)} KB)`);
}
console.log("Summer Palace Phase 1 GLB models complete.");
