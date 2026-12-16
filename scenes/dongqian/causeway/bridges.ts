import * as T from "three";
import { Joinery, point } from "@/models/joinery";
import { randomSource } from "@/shared/random";
import { bridges, deckHeight, type Crossing } from "../config/survey";
import { Relief, reliefMaterial } from "./bridge-relief";

const pier = 1.35;
const spring = -0.12;

function stoneBridge(b: Crossing, material: T.Material, night?: { value: number }) {
  const m = new Joinery(night, (_p, hex) => (hex === 0xffda8f ? 2.8 : 0));
  const panels = new Relief();
  const yingyue = b.name === "影月桥",
    erling = b.name === "二灵桥";
  const rand = randomSource(b.id);
  const half = b.width / 2;
  const deck = (u: number) => deckHeight(b, u);
  const p = (u: number, h: number, v: number) =>
    point(b.a[0] + b.ux * u - b.uz * v, h, b.a[1] + b.uz * u + b.ux * v);
  const face = (a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, tint: number) =>
    m.face(a, b, c, d, tint, 0, "stone");
  const stone = () => [0xabaeaa, 0x9da5a5, 0xb6b8b8, 0xadb1b1][Math.floor(rand() * 4)];

  const clear = b.openings.reduce((sum, width) => sum + width, 0);
  // The surveyed ways include the approaches. Centre the openings on the water.
  let start = b.center - (clear + pier * (b.openings.length - 1)) / 2;
  const arches = b.openings.map((width) => {
    const r = width / 2,
      u = start + r;
    start += width + pier;
    const rim = Math.min(0.36, r * 0.078);
    // Limit the outer ring against the incline, including the low end arches.
    let rise = r * (erling ? 0.98 : 0.78);
    for (let j = 1; j < 32; j++) {
      const t = (Math.PI * j) / 32;
      rise = Math.min(rise, (deck(u - (r + rim) * Math.cos(t)) - spring - 0.24) / Math.sin(t) - rim);
    }
    return { u, r, rise, rim };
  });

  // A continuous backing stops daylight between the stones, while each
  // barrel vault is open through the entire width of the bridge.
  function wall(a: number, y: number, c: number, h: number) {
    for (const v of [-half, half])
      face(p(a, y, v), p(c, h, v), p(c, deck(c) - 0.015, v), p(a, deck(a) - 0.015, v), 0x626257);
  }
  function approach(a: number, c: number) {
    for (let d = a; d < c; d += 0.5) wall(d, spring, Math.min(d + 0.5, c), spring);
  }

  let last = 0;
  for (const { u, r, rise, rim } of arches) {
    if (last > 0) {
      const centre = last + pier / 2;
      for (const v of [-half, half])
        m.turn(
          p(centre, 0, v),
          8,
          0x928774,
          [spring, 0.55],
          [0.33, 0.55],
          [0.38, 0.6],
          [0.47, 0.6],
          [0.54, 0.39],
        );
    }
    approach(last, u - r);
    last = u + r;
    const n = 2 * Math.ceil(r * 2.7) + 1;
    const x = (t: number, extra = 0) => u - (r + extra) * Math.cos(t);
    const y = (t: number, extra = 0) => spring + (rise + extra) * Math.sin(t);
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI) / n,
        c = ((i + 1) * Math.PI) / n;
      wall(x(a), y(a), x(c), y(c));
      // Stagger seams across the soffit. Shade the centre of the vault.
      const joints = i % 2 ? [-1, -0.65, -0.22, 0.22, 0.65, 1] : [-1, -0.8, -0.41, 0, 0.41, 0.8, 1];
      for (let j = 1; j < joints.length; j++) {
        const l = joints[j - 1] * half,
          h = joints[j] * half;
        face(
          p(x(a), y(a), l),
          p(x(c), y(c), l),
          p(x(c), y(c), h),
          p(x(a), y(a), h),
          j === 1 || j === joints.length - 1 ? stone() : 0x75756a,
        );
      }
      const key = i === (n - 1) / 2;
      for (const sign of [-1, 1]) {
        const v = sign * half,
          w = sign * (half + (key ? 0.142 : 0.088));
        const depth = key ? rim + 0.069 : rim;
        const arc = (t: number, d: number, z: number) => p(x(t, d), y(t, d), z);
        const innerA = arc(a, 0, w),
          innerB = arc(c, 0, w);
        const outerA = arc(a, depth, w),
          outerB = arc(c, depth, w);
        face(innerA, innerB, arc(c, 0, v), arc(a, 0, v), 0x858475);
        face(outerA, outerB, arc(c, depth, v), arc(a, depth, v), 0x928f83);
        face(innerA, innerB, outerB, outerA, 0x737065);
        const seam = 0.006 / r;
        face(
          arc(a + seam, 0, w + 0.012 * sign),
          arc(c - seam, 0, w + 0.012 * sign),
          arc(c - seam, depth, w + 0.012 * sign),
          arc(a + seam, depth, w + 0.012 * sign),
          key ? 0xd9cfb3 : rand() > 0.5 ? 0xc6c2b3 : 0xbcb8a7,
        );
      }
    }
  }
  approach(last, b.length);
  for (const end of [0, b.length]) {
    const h = deck(end) - 0.015;
    face(p(end, spring, -half), p(end, spring, half), p(end, h, half), p(end, h, -half), 0x928774);
  }

  // Intersect each horizontal course with the ellipse at its upper and lower
  // edges. The blocks next to a pier stay level even at the steep springline.
  const top = Math.max(deck(b.center), deck(b.length / 2));
  for (let y = spring; y < top; y += 0.32) {
    const high = y + 0.306;
    let left = 0,
      upperLeft = 0;
    const course = (right: number, upperRight: number) => {
      if (right <= left) return;
      const count = Math.ceil((right - left) / (0.72 + rand() * 0.28));
      const height = (u: number) => Math.min(high, deck(u) - 0.1);
      for (let i = 0; i < count; ++i) {
        const a = T.MathUtils.lerp(left, right, i / count) + 0.006;
        const c = T.MathUtils.lerp(left, right, (i + 1) / count) - 0.006;
        const l = i === 0 ? upperLeft + 0.006 : a;
        const h = i === count - 1 ? upperRight - 0.006 : c;
        if (c <= a || Math.max(height(l), height(h)) <= y) continue;
        for (const v of [-half - 0.012, half + 0.012])
          face(
            p(a, y, v),
            p(c, y, v),
            p(h, Math.max(height(h), y), v),
            p(l, Math.max(height(l), y), v),
            stone(),
          );
      }
    };
    for (const { u, r, rise, rim } of arches) {
      const span = (h: number) =>
        (r + rim * 0.72) * Math.sqrt(Math.max(0, 1 - ((h - spring) / (rise + rim * 0.72)) ** 2));
      const lower = span(y),
        upper = span(high);
      if (!lower) continue;
      course(u - lower, u - upper);
      left = u + lower;
      upperLeft = u + upper;
    }
    course(b.length, b.length);
  }

  // Square shafts stay plumb. The curb, rails and their mouldings follow
  // the same grade as the walking surface, leaving 15 mm for the paving.
  function slab(
    a: number,
    c: number,
    v: number,
    w: number,
    low: number,
    high: number,
    tint: number,
    flat = false,
  ) {
    const section = (u: number) => {
      const base = deck(flat ? (a + c) / 2 : u);
      const l = v - w / 2,
        r = v + w / 2;
      return [p(u, base + low, l), p(u, base + low, r), p(u, base + high, r), p(u, base + high, l)];
    };
    const l = section(a),
      r = section(c);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      face(l[j], l[k], r[k], r[j], tint);
    }
    if (flat || a === 0) face(l[0], l[1], l[2], l[3], tint);
    if (flat || c === b.length) face(r[3], r[2], r[1], r[0], tint);
  }

  // Keep a full panel over the crown, with shorter bays on either approach.
  const posts = [0.16];
  for (const end of [b.center - 0.96, b.center + 0.96, b.length - 0.16]) {
    const start = posts[posts.length - 1];
    const count = Math.max(1, Math.round((end - start) / 1.94));
    for (let i = 1; i <= count; i++) posts.push(T.MathUtils.lerp(start, end, i / count));
  }
  for (const sign of [-1, 1]) {
    const v = sign * (half - 0.135);
    for (const [i, a] of posts.entries()) {
      const post = (size: number, low: number, high: number, tint: number) =>
        slab(a - size / 2, a + size / 2, v, size, low, high, tint, true);
      post(0.214, 0.112, 1.075, 0xc1c9cc);
      post(0.172, 1.075, 1.103, 0xa5aaad);
      // Slightly bowed and bevelled capstones above the square posts.
      const cap = (w: number, h: number) =>
        [-1, 1].flatMap((s) => [-s, s].map((t) => p(a + s * w, deck(a) + h, v + t * w)));
      let lower = cap(0.092, 1.103);
      for (const [size, h] of [
        [0.113, 1.135],
        [0.113, 1.244],
        [0.093, 1.274],
      ]) {
        const upper = cap(size, h);
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          face(lower[j], lower[k], upper[k], upper[j], 0xcad0d0);
        }
        lower = upper;
      }
      face(lower[0], lower[1], lower[2], lower[3], 0xd7d8d3);
      slab(a - 0.17, a + 0.17, v, 0.093, 0.709, 0.889, 0xb6c1c4);
      if (i === posts.length - 1) break;
      const c = posts[i + 1],
        mid = (a + c) * 0.5;
      const crown = Math.abs(mid - b.center) < 0.01;
      const inscription = yingyue ? "影月橋" : erling ? "二靈橋" : null;
      const motif = crown && inscription ? inscription : Math.abs(mid - b.center) < 3 ? "hills" : "cloud";
      slab(i ? a : 0, i === posts.length - 2 ? b.length : c, v, 0.448, -0.18, 0.147, stone());
      slab(a, c, v, 0.198, 0.145, 0.213, 0xb3bdc1);
      slab(a, c, v, 0.142, 0.648, 0.726, 0xc0c9cc);
      slab(a, c, v, 0.139, 0.873, 0.963, 0xccd2d3);
      slab(mid - 0.148, mid + 0.148, v, 0.098, 0.7, 0.902, 0xb5c0c3);
      for (const side of [-1, 1]) {
        const y = (u: number, h: number) =>
          p(u, T.MathUtils.lerp(deck(a), deck(c), (u - a) / (c - a)) + h, v + side * 0.055);
        const [l, r] = side > 0 ? [a + 0.096, c - 0.096] : [c - 0.096, a + 0.096];
        panels.panel(motif, [y(l, 0.208), y(r, 0.208), y(r, 0.65), y(l, 0.65)]);
      }
    }

    if (!yingyue && !erling) continue;
    // Dark stems outboard of the rail carry short brass arms over the deck.
    for (const u of [b.center - 18, b.center, b.center + 18]) {
      const lamp = (h: number, d = 0) => p(u, deck(u) + h, sign * (half + 0.054 - d));
      m.pole(lamp(-0.08), lamp(2.82), 0.065, 0x483735);
      m.pole(lamp(2.8), lamp(3.36), 0.06, 0xd0a45c);
      m.beam(lamp(3.27, -0.09), lamp(3.27, 0.68), 0.066, 0xb48b4a);
      m.pole(lamp(3.24, 0.53), lamp(3.06, 0.53), 0.019, 0x453733, 6);
      const lantern = lamp(2.66, 0.53);
      m.turn(lantern, 10, 0x75532b, [0, 0.163], [0.035, 0.171], [0.05, 0.157]);
      m.turn(lantern, 10, 0xffda8f, [0.047, 0.153], [0.37, 0.153]);
      m.turn(lantern, 10, 0x97763d, [0.37, 0.17], [0.411, 0.17]);
    }
    // The diagonal stripes meet the channel on the low side of each board.
    const width = b.openings[Math.floor(b.openings.length / 2)];
    for (const side of [-1, 1]) {
      const marker = (x: number, h: number, d = 0.194) =>
        p(b.center + side * (width / 2 + pier / 2 + x), h, sign * (half + d));
      const top = 3.15,
        base = 0.39,
        w = 0.39;
      for (const x of [-w, w])
        face(marker(x, base, 0), marker(x, base), marker(x, top), marker(x, top, 0), 0x706e67);
      face(marker(-w, top, 0), marker(w, top, 0), marker(w, top), marker(-w, top), 0x928f85);
      face(marker(-w, base), marker(w, base), marker(w, top), marker(-w, top), 0xfaf8f0);
      for (let j = 0; j < 4; j++) {
        const y = base + j * 0.65;
        const stripe = (x: number, h: number) => marker(x, h, 0.201);
        face(stripe(-w, y), stripe(w, y + 0.48), stripe(w, y + 0.805), stripe(-w, y + 0.325), 0xca2027);
      }
    }
  }
  const mesh = m.mesh(true, (_x, y) => 0.32 + 0.68 * T.MathUtils.smoothstep(y, -0.1, 0.6));
  mesh.add(panels.mesh(material));
  mesh.name = b.name;
  return mesh;
}

export function createBridges(night?: { value: number }): T.Group {
  const material =
    typeof document === "undefined" ? new T.MeshLambertMaterial({ side: T.DoubleSide }) : reliefMaterial();
  const root = new T.Group();
  for (const crossing of bridges) root.add(stoneBridge(crossing, material, night));
  return root;
}
