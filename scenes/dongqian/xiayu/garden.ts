import { Joinery, between, lift, point } from "@/models/joinery";
import type { Grove } from "@/models/vegetation/grove";
import { randomSource } from "@/shared/random";
import { deckBed, prayerTree } from "../config/routes";
import { level } from "../config/survey";

type Position = ReturnType<typeof point>;

// Along the lake-facing edge of the west pier the open steel railing is
// visible against the lake. The low stone curb stays on the pool side.
export function pierRail(m: Joinery, a: Position, b: Position) {
  const rand = randomSource(146);
  const intervals = Math.ceil(a.distanceTo(b) / 2.35);
  const at = (t: number, h: number) => lift(between(a, b, t), h);
  const silver = 0xc2c3bd;
  for (let i = 0; i <= intervals; i++) {
    const t = i / intervals;
    if (!(i % 2)) m.pole(at(t, -1.25), at(t, -0.24), 0.173, 0x625e51);
    m.pole(at(t, 0), at(t, 0.11), 0.098, 0x575752);
    m.pole(at(t, 0.105), at(t, 0.96), 0.044, silver);
  }
  for (const h of [0.21, 0.48, 0.74, 0.98]) {
    m.pole(at(0, h), at(1, h), h === 0.98 ? 0.035 : 0.021, silver);
  }
  // Two life rings face the walkway, just inside the top rail.
  const tangent = b.clone().sub(a).normalize();
  const inward = point(-tangent.z, 0, tangent.x);
  for (const t of [0.16, 0.62]) {
    const centre = at(t, 0.578).addScaledVector(inward, 0.122);
    const rim = (i: number) => {
      const angle = (i * Math.PI) / 12;
      return lift(centre, 0.297 * Math.cos(angle)).addScaledVector(tangent, 0.297 * Math.sin(angle));
    };
    for (let j = 0; j < 24; j++) m.pole(rim(j), rim(j + 1), 0.071, j % 6 < 2 ? 0xf7ebc8 : 0xea4e1c, 7);
    m.beam(at(t, 0.992), rim(0), 0.048, 0x734533);
  }
  for (let i = 0; i < 83; i++) {
    const t = rand(),
      h = rand() < 0.7 ? 0.98 : 0.74;
    const tip = at(t, h).addScaledVector(inward, 0.027);
    const color = rand() < 0.68 ? 0xac2a25 : 0xeec577;
    m.beam(lift(tip, 0.041), lift(tip, -0.04), 0.073, color);
    m.beam(tip, at(t + 0.001, h - 0.14 - rand() * 0.17).addScaledVector(inward, 0.089), 0.032, color);
  }
}

export function gardens(m: Joinery, foliage: Grove) {
  const rand = randomSource(112);
  for (const site of [deckBed, prayerTree]) {
    const { u, v, width, depth, frame } = site;
    const at = (a: number, h: number, b: number) => {
      const [x, z] = frame.world(u + a, v + b);
      return point(x, level + h, z);
    };
    const w = width / 2,
      d = depth / 2;
    for (const sign of [-1, 1]) {
      for (const [a, b] of [
        [at(sign * w, 0, d), at(sign * w, 0, -d)],
        [at(w, 0, sign * d), at(-w, 0, sign * d)],
      ]) {
        m.face(a, b, lift(b, 0.355), lift(a, 0.355), 0x83847d, 0, "stone");
        m.beam(lift(a, 0.36), lift(b, 0.36), 0.117, 0xb8b9ac);
      }
    }
    m.face(at(-w, 0.32, -d), at(w, 0.32, -d), at(w, 0.32, d), at(-w, 0.32, d), 0x514132);
    if (site === deckBed) {
      for (let i = 0; i < 27; i++) {
        const p = at((rand() - 0.5) * 0.75, 0.292, (i - 13) * 0.54);
        foliage.add(
          p.x,
          p.y,
          p.z,
          1.65 + rand() * 0.48,
          0.78 + rand() * 0.69,
          i % 2 ? 0xbccf84 : 0x98be6e,
          false,
          true,
        );
      }
    } else {
      // Narrow red ties around the trunk, inside the gate.
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12,
          r = 0.59;
        const p = at(r * Math.sin(angle), 1.72 + rand() * 0.32, r * Math.cos(angle));
        m.beam(at(0, 1.72, 0), p, 0.043, 0x9a1e18);
        m.beam(p, lift(p, -0.28 - rand() * 0.57), 0.052, i % 3 ? 0xc3241b : 0xa91913);
      }
    }
  }
}
