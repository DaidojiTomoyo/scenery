import * as T from "three";
import { Joinery, between, brass, dark, lift, point, radial, red, tau, timber } from "@/models/joinery";
import { roof, tiles } from "@/models/architecture/roof";

// Low gatehouses tucked into the wooded terraces on either side of the tower.
function gatehouse(m: Joinery, offset: number, depth: number, height: number, width: number, yaw: number) {
  const origin = radial(-0.45, offset, height).add(radial(Math.PI / 2 - 0.45, depth, 0));
  const p = (x: number, h: number, z: number) =>
    point(x * Math.cos(yaw) + z * Math.sin(yaw), h, z * Math.cos(yaw) - x * Math.sin(yaw)).add(origin);
  for (const side of [-1, 1]) {
    const z = side * 2.7;
    const end = width * side;
    for (const [low, high, color] of [
      [-8, -4, 0x726e61],
      [-4, -3.55, 0x8b877c],
      [-3.55, -0.93, 0xe4dfcd],
      [-0.93, 0, 0xb9b09a],
    ]) {
      m.face(p(-width, low, z), p(width, low, z), p(width, high, z), p(-width, high, z), color, 0, "stone");
      m.face(p(end, low, -2.7), p(end, low, 2.7), p(end, high, 2.7), p(end, high, -2.7), color, 0, "stone");
    }
    for (const h of [-4, -4.65, -5.3, -5.95, -6.6, -7.25]) {
      m.face(
        p(-width, h, z),
        p(width, h, z),
        p(width, h - 0.1, z + side * 0.1),
        p(-width, h - 0.1, z + side * 0.1),
        0x403830,
      );
      m.face(
        p(end, h, -2.7),
        p(end, h, 2.7),
        p(end + 0.1 * side, h - 0.1, 2.7),
        p(end + 0.1 * side, h - 0.1, -2.7),
        0x403830,
      );
    }
    m.beam(p(-width - 0.6, -0.16, z), p(width + 0.6, -0.16, z), 0.38, dark);
    m.beam(p(end, -0.16, -3.1), p(end, -0.16, 3.1), 0.34, dark);
    m.beam(p(end, -4, z), p(end, 0, z), 0.26, dark);
    // Turn the gallery around the hillside rather than leaving a blank gable.
    const gable = end + side * 0.07;
    m.face(
      p(gable, -2.52, -1.22),
      p(gable, -2.52, 1.22),
      p(gable, -0.84, 1.22),
      p(gable, -0.84, -1.22),
      0x483631,
      0.17,
    );
    for (let k = -3; k <= 3; k++) {
      m.beam(p(gable, -2.56, k * 0.4), p(gable, -0.8, k * 0.4), 0.105, timber);
    }
    for (const h of [-2.58, -1.33, -0.79]) m.beam(p(gable, h, -1.33), p(gable, h, 1.33), 0.13, dark);
    m.beam(p(-width, -4, z + side * 0.5), p(width, -4, z + side * 0.5), 0.91, 0x78746a);
    for (const h of [-3.82, -3.08]) m.beam(p(-width, h, z + side), p(width, h, z + side), 0.12, timber);
    for (let k = -5; k <= 5; k++) {
      const x = (k * width) / 5;
      m.beam(p(x, -4, z + side), p(x, -2.98, z + side), 0.115, red);
      if (Math.abs(k) === 5 || Math.abs(k) === 2) {
        m.pole(p(x, -4, z + side * 0.64), p(x, 0.35, z + side * 0.64), 0.13, timber);
      }
    }
    for (const bay of [-1, 0, 1]) {
      const x = bay * width * 0.61,
        front = z + 0.05 * side;
      const foot = bay ? -2.54 : -4;
      m.face(
        p(x - 0.92, foot, front),
        p(x + 0.92, foot, front),
        p(x + 0.92, -0.65, front),
        p(x - 0.92, -0.65, front),
        0x372523,
        bay ? 0.24 : 0.05,
      );
      for (const offset of [-0.94, 0, 0.94]) {
        m.beam(p(x + offset, foot, front), p(x + offset, -0.65, front), 0.15, timber);
      }
      for (const h of [foot, -1.21, -0.65]) m.beam(p(x - 1.05, h, front), p(x + 1.05, h, front), 0.13, dark);
    }
    const tile = (x: number, t: number) =>
      p((width - 0.8 + 2.3 * t) * x, 0.12 + 2.28 * (1 - t) ** 1.65 + 0.72 * x ** 4 * t, 3.86 * side * t);
    for (let i = 0; i < 8; i++) {
      const l = i / 4 - 1,
        r = l + 0.25;
      for (let j = 0; j < 3; j++) {
        const a = j / 3,
          b = (j + 1) / 3;
        m.face(tile(l, a), tile(l, b), tile(r, b), tile(r, a), tiles[i % 4], 0, "tile");
      }
      m.face(tile(l, 1), tile(r, 1), lift(tile(r, 1), -0.3), lift(tile(l, 1), -0.3), 0x2e3231);
    }
    const ridge = tile(side, 0);
    m.beam(ridge, tile(side, 1), 0.21, 0x666961);
    m.beam(ridge, p((width + 1.5) * side, 0.84, -3.86 * side), 0.21, 0x666961);
    m.face(ridge, tile(side, 1), p((width + 1.5) * side, 0.84, -3.86 * side), ridge, 0x414846);
  }
  m.beam(p(-width, 2.4, 0), p(width, 2.4, 0), 0.35, 0x676e66);
}

export function createPagoda(night: { value: number }): T.Group {
  const m = new Joinery(night, ({ y }, hex) => {
    if (y < 1.25) return 0;
    if (y >= 35.85) return hex === brass ? 1.22 : 0.54;
    if (hex === 0x292f2e) return 0.66; // The upturned edge frames each tier.
    if (hex === brass || hex === 0xc99342) return 0.76;
    const h = y - 1.7 - 6.1 * T.MathUtils.clamp(Math.floor((y - 1.25) / 6.1), 0, 4);
    if (hex === timber || hex === red) return 0.065 + 0.16 * Math.max(0, 1 - h / 3.5);
    if (hex === 0x697472) return 0.24;
    if (tiles.includes(hex)) return 0.024 + 0.093 / (1 + 4 * (h - 4.4) ** 2);
    return 0;
  });
  const center = point(0, 0, 0);
  m.turn(lift(center, -6), 8, 0x706d60, [0, 15.4], [2.3, 14.5], [2.6, 14.7], [2.8, 14.7]);
  m.turn(lift(center, -3.2), 8, 0x928774, [0, 13.6], [2.1, 12.8], [2.3, 13.1], [2.6, 13.1]);
  m.turn(lift(center, -0.6), 8, 0xaca18d, [0, 12.5], [0.3, 12.5], [0.3, 12.1], [0.6, 12.1]);
  gatehouse(m, -28, 8, -1.9, 5.3, 0.72);
  gatehouse(m, 36, 12, -3.4, 6.3, 0.18);
  m.turn(center, 8, 0xbdb6a4, [0, 11.7], [0.4, 11.7], [0.6, 11.1], [1.45, 11.1], [1.7, 11.45]);
  for (let level = 0; level < 5; level++) {
    const y = 1.7 + level * 6.1;
    const radius = 8.4 - level * 0.85;
    const top = level === 4;
    m.turn(lift(center, y - 0.45), 8, dark, [0, radius], [0.32, radius + 1.25], [0.45, radius + 1.25]);
    m.turn(lift(center, y), 8, 0x31221e, [0, radius - 1.12], [top ? 4.4 : 5.92, radius - 1.12]);
    m.turn(lift(center, y + 3.4), 8, timber, [0, radius], [0.58, radius + 0.52], [0.77, radius + 0.52]);
    for (let side = 0; side < 8; side++) {
      const edge = (r: number, h: number, s: number) =>
        between(radial((side * tau) / 8, r, y + h), radial(((side + 1) * tau) / 8, r, y + h), s);
      const rail = radius + 1.04;
      m.beam(edge(rail, 0.8, 0), edge(rail, 0.8, 1), 0.15, 0xc87549);
      m.beam(edge(rail + 0.17, -0.12, 0), edge(rail + 0.17, -0.12, 1), 0.13, 0xc48452);
      m.beam(edge(rail, 0.28, 0), edge(rail, 0.28, 1), 0.13, timber);
      m.beam(edge(radius, 3.23, 0), edge(radius, 3.23, 1), 0.15, brass);
      for (let j = 0; j < 3; j++) {
        const s = j / 3;
        m.pole(edge(radius, 0, s), edge(radius, 3.53, s), 0.194, red, 6);
        m.beam(edge(radius, 2.99, s), edge(radius + 1.22, 3.73, s), 0.23, 0x93603c);
        m.beam(edge(radius + 1.13, 3.73, s - 0.062), edge(radius + 1.13, 3.73, s + 0.062), 0.23, 0xbd7245);
        m.beam(edge(radius - 0.27, 3.41, s), edge(radius + 1.9, 4.07, s), 0.29, timber);
        m.beam(edge(rail, 0, s), edge(rail, 0.98, s), 0.15, red);
        const inner = radius - 1.07;
        m.face(
          edge(inner, 0.6, s + 0.055),
          edge(inner, 2.95, s + 0.055),
          edge(inner, 2.95, s + 0.28),
          edge(inner, 0.6, s + 0.28),
          j === 1 ? 0x624d42 : 0xb79a72,
          j === 1 ? 0.24 : 0.79 + ((side + j + level) % 3) * 0.11,
        );
        for (const h of [1.2, 2.49]) {
          m.face(
            edge(inner + 0.045, h, s + 0.04),
            edge(inner + 0.045, h, s + 0.29),
            edge(inner + 0.045, h + 0.09, s + 0.29),
            edge(inner + 0.045, h + 0.09, s + 0.04),
            dark,
          );
        }
        m.face(
          edge(inner + 0.055, 0.6, s + 0.16),
          edge(inner + 0.055, 2.95, s + 0.16),
          edge(inner + 0.055, 2.95, s + 0.178),
          edge(inner + 0.055, 0.6, s + 0.178),
          dark,
        );
        // Sun catches the outside of the balcony while the doors recede into shadow.
        m.face(
          edge(rail, 0.22, s),
          edge(rail, 0.71, s),
          edge(rail, 0.71, s + 0.32),
          edge(rail, 0.22, s + 0.32),
          0x653026,
        );
        for (const f of [0.11, 0.22]) {
          m.beam(edge(rail + 0.06, 0.29, s + f), edge(rail + 0.06, 0.8, s + f), 0.075, 0xcc7045);
        }
      }
    }
    roof(m, 8, y + 4.35, top ? 0.5 : radius - 1.4, radius + 3.75, top ? 5.5 : 1.57, 0.78);
  }

  // Cast-bronze finial with tapering rings above the lotus pedestal.
  const crown = lift(center, 35.85);
  m.turn(crown, 12, 0xbc8e46, [0, 1.45], [0.6, 1.2], [0.9, 1.45], [1.8, 0.63], [7.1, 0.19], [9.15, 0.034]);
  for (let i = 0; i < 9; ++i) {
    const r = 1.05 - i * 0.076;
    m.turn(lift(crown, 2 + 0.53 * i), 12, brass, [0, r], [0.13, r], [0.32, 0.51 * r]);
  }
  m.turn(lift(crown, 7.1), 12, 0xf3c370, [0, 0.14], [0.32, 0.41], [0.55, 0.38], [0.94, 0.11]);
  const tower = m.mesh(true, (x, y, z) => {
    if (y < 1.7 || y > 30.45) return 1;
    const level = Math.floor((y - 1.7) / 6.1);
    const h = y - 1.7 - level * 6.1;
    const inset = 8.4 - level * 0.85 - Math.sqrt(x * x + z * z);
    const shelter = T.MathUtils.smoothstep(inset, -2.8, 0.95);
    const overhang = T.MathUtils.smoothstep(h, 0.9, 3.7) * (1 - T.MathUtils.smoothstep(h, 4, 4.5));
    return 1 - shelter * (0.15 + 0.51 * overhang);
  });
  return new T.Group().add(tower);
}
