import { Joinery, lift, point as p } from "@/models/joinery";
import type { Facades } from "./facades";
import { bridges, gate, quay } from "./layout";

const stone = 0xa09c8e,
  carving = 0x847e70,
  pale = 0xc7bfac,
  tile = 0x544f41;
const at = (x: number, y: number, d = 0) => p(gate.x + x, quay + y, gate.z + d);

// Four exposed uprights continue above the three roofs. The panel and post
// ratios are estimated from the frontal photograph, with a pedestrian for scale.
function archway(m: Joinery, walls: Facades) {
  for (const x of gate.posts) {
    const inner = Math.abs(x) < 3;
    const h = inner ? 10.25 : 9.03;
    m.beam(at(x, 0), at(x, h), 0.52, stone);
    m.turn(at(x, 0), 4, carving, [0, 0.545], [0.11, 0.545], [0.19, 0.464], [0.44, 0.464], [0.5, 0.417]);
    m.turn(at(x, h), 4, carving, [-0.2, 0.411], [0, 0.438], [0.16, 0.33], [0.21, 0.31]);
    for (const sign of [-1, 1]) {
      const toe = at(x, 0.1, sign * 0.94),
        shoulder = at(x, 2.42, sign * 0.34);
      m.beam(toe, shoulder, 0.295, carving);
      m.beam(at(x, 0.22, sign * 0.82), at(x, 0.22), 0.32, carving);
      for (let i = 0; i < 4; i++)
        m.beam(
          at(x - 0.21, h - 0.38 - i * 0.18, sign * 0.266),
          at(x + 0.21, h - 0.38 - i * 0.18, sign * 0.266),
          0.052,
          pale,
        );
    }
  }
  for (const bay of [-1, 0, 1]) {
    const x = bay * 3.76,
      half = bay === 0 ? 2.16 : 1.6;
    const top = bay === 0 ? 8.03 : 6.78;
    const lintel = (h: number, w: number, color: number) =>
      m.beam(at(x - half, h), at(x + half, h), w, color);
    const base = bay === 0 ? 3.68 : 3.18;
    for (const h of [base + 0.25, 5.53, top - 1.05]) lintel(h, 0.4, stone);
    const count = bay === 0 ? 6 : 4;
    for (let k = 0; k < count; k++) {
      const dx = x + ((k + 0.5 - count / 2) * (2 * half - 0.54)) / count;
      m.beam(at(dx, top - 1.03), at(dx, top), 0.256, stone);
      m.beam(at(dx, top - 0.53, -0.55), at(dx, top - 0.53, 0.55), 0.27, pale);
      for (const h of [top - 0.74, top - 0.25]) m.beam(at(dx - 0.206, h), at(dx + 0.206, h), 0.118, pale);
      for (const sign of [-1, 1]) {
        m.beam(at(dx, top - 0.84), at(dx, top - 0.15, sign * 0.84), 0.137, carving);
        m.turn(at(dx, top - 0.192, sign * 0.63), 4, stone, [0, 0.222], [0.14, 0.245]);
      }
    }
    const a = x - half + 0.24,
      b = x + half - 0.24;
    // The lower stone relief remains open at the foot of each bracket.
    for (const d of [-0.23, 0.23]) {
      for (const y of bay === 0 ? [3.71, 5.41] : [3.22, 4.34]) {
        const h = bay === 0 ? 0.58 : 0.86;
        m.face(at(a, y, d), at(b, y, d), at(b, y + h, d), at(a, y + h, d), 0x575447, 0.063, "stone");
        for (const s of [-1, 1]) {
          const curl = (t: number) => {
            const angle = t * Math.PI * 2.55;
            return at(
              x + s * (b - a) * (0.241 - (1 - t * 0.85) * Math.cos(angle) * 0.24),
              y + h * (0.5 + 0.43 * (1 - t * 0.85) * Math.sin(angle)),
              1.235 * d,
            );
          };
          for (let k = 0; k < 16; k++) m.beam(curl(k / 16), curl((k + 1) / 16), 0.079, carving);
        }
        for (const q of [a + 0.31, b - 0.31])
          m.beam(at(q, y, d), at(q + (q < x ? -0.35 : 0.35), y - 0.32, d), 0.14, stone);
      }
    }
    if (bay === 0) {
      for (const [y, slot] of [
        [4.31, 11],
        [5.72, 10],
      ]) {
        lintel(y + 0.42, 0.84, pale);
        walls.panel(at(b, y, -0.435), at(a, y, -0.435), 0.87, slot, 0.82);
        walls.panel(at(a, y, 0.435), at(b, y, 0.435), 0.87, slot === 10 ? 12 : slot, 0.82);
        for (const d of [-0.443, 0.443]) {
          for (const h of [y, y + 0.87]) m.beam(at(a, h, d), at(b, h, d), 0.066, pale);
        }
      }
    }
    const roof = (u: number, v: number) =>
      at(
        x + u * (half + 0.71 - 0.9 * (1 - Math.abs(v))),
        top + 0.563 * Math.abs(u) ** 5 + 0.71 * (1 - Math.abs(v)) ** 1.63,
        v * 0.94,
      );
    for (const s of [-1, 1]) {
      for (let i = -15; i < 15; i++) {
        const a = i / 15,
          b = (i + 1) / 15;
        for (const v of [0, 0.5]) {
          m.face(
            roof(a, s * v),
            roof(a, s * (v + 0.5)),
            roof(b, s * (v + 0.5)),
            roof(b, s * v),
            tile,
            0.36,
            "tile",
          );
          m.beam(roof(a, s * v), roof(a, s * (v + 0.5)), 0.056, stone);
        }
        m.beam(roof(a, s), roof(b, s), 0.103, carving);
        if (s === 1) m.beam(roof(a, 0), roof(b, 0), 0.18, stone);
      }
      m.beam(roof(s, 0), lift(roof(s, 0), 0.23), 0.108, carving);
      for (const side of [-1, 1]) m.beam(roof(side, s), lift(roof(side, s), 0.2), 0.101, pale);
    }
  }
}

// Rebuilt temple frontage at the head of the water street. The wider timber
// portal is recessed between the stone plinth and the upper wooden louvres.
function inn(m: Joinery, walls: Facades, detail: Joinery) {
  const x = 20.1,
    wood = 0x74402a,
    grey = 0x666563;
  const f = (z: number, y: number, d = 0) => p(x - d, quay + y, z);
  for (let i = 0; i < 12; i++) {
    const z = 4 + 4.28 * i,
      b = z + 4.28;
    const entry = i === 5;
    m.face(f(z, 0), f(b, 0), f(b, 3.9), f(z, 3.9), grey, 0, "stone");
    m.face(f(z, 3.9), f(b, 3.9), f(b, 6.3), f(z, 6.3), wood);
    if (!entry) {
      m.beam(f(z, 0.36), f(b, 0.36), 0.71, 0xb6ac96);
      m.beam(f(z, 0, 0.16), f(z, 4.13, 0.16), 0.35, grey);
      m.beam(f(z, 3.83, 0.16), f(b, 3.83, 0.16), 0.28, grey);
    }
    for (const y of [0, 4.12]) {
      const bottom = entry ? y : y + 0.64,
        w = entry ? 1.84 : 0.83;
      const a = z + 2.14 - w,
        c = z + 2.14 + w;
      walls.panel(
        f(a, bottom, 0.024),
        f(c, bottom, 0.024),
        y === 0 ? (entry ? 4.02 : 1.87) : 1.94,
        9,
        0.42,
      );
      if (y === 0) {
        for (const u of [a, c]) m.beam(f(u, bottom, 0.11), f(u, entry ? 4.04 : 2.54, 0.11), 0.17, wood);
        if (entry) {
          // The deep, rust-coloured portal frames the inset glazed doors.
          for (const u of [a, c]) {
            m.beam(f(u, 0, 0.55), f(u, 4.14, 0.55), 0.39, wood);
            m.face(f(u, 0), f(u, 4.1), f(u, 4.1, 1.49), f(u, 0, 1.49), 0x733b21);
            m.beam(f(u, 0, 1.49), f(u, 4.18, 1.49), 0.169, wood);
          }
          m.face(f(a, 4.11), f(c, 4.11), f(c, 4.11, 1.49), f(a, 4.11, 1.49), wood);
          m.beam(f(a - 0.08, 4.14, 1.49), f(c + 0.08, 4.14, 1.49), 0.16, wood);
          m.beam(f(a, 3.08, 0.17), f(c, 3.08, 0.17), 0.104, 0x282824);
          for (const z of [a + 0.81, (a + c) * 0.5, c - 0.81])
            m.beam(f(z, 0, 0.17), f(z, 3.08, 0.17), 0.088, 0x282824);
          walls.panel(f(c - 0.07, 1.48, 1.585), f(c + 0.07, 1.48, 1.585), 0.61, 51, 1.16);
          for (let i = 0; i < 3; i++)
            m.beam(
              f(a, 0.076 + i * 0.15, 1.46 - i * 0.39),
              f(c, 0.076 + i * 0.15, 1.46 - i * 0.39),
              0.36,
              0x938e82,
            );
        }
      }
    }
    if (!entry)
      for (let j = 0; j <= 20; j++) {
        const u = z + j * 0.204;
        if (u < z + 1.31 || u > z + 2.97) detail.beam(f(u, 3.94, 0.08), f(u, 6.29, 0.08), 0.076, 0x835537);
      }
  }
  for (const d of [-9.5, 0]) {
    const edge = d === 0 ? 0.83 : -10.33;
    m.face(f(4, 6.33, d), f(55.36, 6.33, d), f(55.36, 8.37, -4.75), f(4, 8.37, -4.75), 0x4c4941, 0, "tile");
    m.face(f(4, 6.33, d), f(55.36, 6.33, d), f(55.36, 6.14, edge), f(4, 6.14, edge), 0x484843, 0, "tile");
    m.beam(f(4, 6.14, edge), f(55.36, 6.14, edge), 0.18, 0x3d3c37);
    m.beam(f(4, 6.22, d), f(55.36, 6.22, d), 0.2, wood);
  }
  m.beam(f(3.92, 8.37, -4.75), f(55.44, 8.37, -4.75), 0.25, tile);
  for (const z of [4, 55.36]) {
    const a = z === 4 ? -9.5 : 0,
      b = -9.5 - a;
    walls.wall(f(z, 0, a), f(z, 0, b), 6.36, true);
    const start = f(z, 6.32, a);
    m.face(start, f(z, 6.32, b), f(z, 8.36, -4.75), start, 0x928774, 0, "stone");
    for (const d of [a, b]) m.beam(f(z, 6.35, d), f(z, 8.4, -4.75), 0.18, pale);
    // Perforated lime-rendered gable vent above the salvaged grey brick.
    const dz = z === 4 ? -0.1 : 0.1;
    for (const dir of [-1, 1]) {
      const end = -4.75 + 3.8 * dir;
      m.beam(f(z + dz, 6.48, end), f(z + dz, 6.48, -4.75), 0.16, pale);
      for (let j = 0; j < 10; j++) {
        const d = -4.75 + dir * j * 0.343;
        const h = 7.96 - j * 0.139;
        const p = (y: number, s = 0) => f(z + dz, y, d + dir * s);
        detail.beam(p(6.55), p(h - 0.128, 0.31), 0.049, pale);
        detail.beam(p(6.55, 0.31), p(h), 0.049, pale);
      }
    }
  }
  walls.wall(f(55.36, 0, -9.5), f(4, 0, -9.5), 6.36, true);
}

export function entrance(m: Joinery, walls: Facades, detail: Joinery) {
  archway(m, walls);
  inn(m, walls, detail);
  const { center, z, halfWidth, rise } = bridges[2];
  const y = quay + rise + 0.17;
  for (const side of [-1, 1]) {
    const point = (dx: number) => p(center + side * dx, y, z + side * (halfWidth - 0.024));
    m.beam(point(-0.93), point(0.93), 0.16, carving);
    const a = point(-0.91),
      b = point(0.91);
    a.z += 0.109 * side;
    b.z += 0.109 * side;
    walls.panel(a, b, 0.54, 13, 0.12);
  }
}
