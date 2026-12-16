import * as T from "three";
import { Joinery, lift, point } from "@/models/joinery";
import { box, roof } from "../xiayu/roof";
import { library, galleries, galleryBays } from "../config/yuebo";
import { level, pond } from "../config/survey";

const wood = 0x603226,
  trim = 0x522b22,
  lacquer = 0x783f2c,
  grey = 0x999993;
const sides = [-1, 1];

// Local X runs down the gallery. Keep the centre clear at both elbows.
function gallerySpan(span: (typeof galleries)[number]) {
  const { width: length } = span;
  const m = new Joinery();
  const bays = galleryBays(span);
  for (const side of sides) {
    const z = side * 1.47;
    box(m, 0, 2.85, z, length, 0.24, 0.19, trim);
    box(m, 0, 3.09, z, length, 0.145, 0.32, wood);
    for (const [i, { x, step, junction, seat: hasSeat }] of bays.entries()) {
      if (!junction) {
        const foot = point(x, 0, z);
        m.turn(foot, 12, 0xaca18d, [0, 0.225], [0.096, 0.225], [0.17, 0.17], [0.255, 0.143]);
        m.pole(lift(foot, 0.252), lift(foot, 2.91), 0.137, wood, 12);
        box(m, x, 2.69, z, 0.41, 0.15, 0.27, wood);
      }
      if (side === 1) box(m, x, 3.12, 0, 0.19, 0.16, 3.81, wood);
      if (i === bays.length - 1) continue;
      for (const end of [-1, 1]) {
        if (end === 1 ? junction : bays[i + 1].junction) continue;
        const q = x + (end === 1 ? 0 : step);
        m.beam(point(q, 2.31, z), point(q + 0.45 * end, 2.78, z), 0.083, trim);
      }
      if (!hasSeat) continue;
      const seat = z - side * 0.18;
      box(m, x + step / 2, 0.451, seat, step, 0.13, 0.49, lacquer);
      box(m, x + step / 2, 1.035, z, step, 0.109, 0.166, lacquer);
      box(m, x + step / 2, 2.38, z, step, 0.076, 0.093, trim);
      const n = Math.floor(step / 0.164);
      for (let j = 1; j < n; j++) {
        const u = x + (step * j) / n;
        const mid = point(u, 0.795, z - side * 0.166);
        m.beam(point(u, 0.48, z - side * 0.25), mid, 0.053, wood);
        m.beam(mid, point(u, 1.03, z), 0.053, wood);
        const h = j % 2 === 0 ? 2.56 : 2.45;
        box(m, u, 2.56, z, 0.033, 0.354, 0.052, wood);
        box(m, u + step / n / 2, h, z, step / n, 0.034, 0.052, wood);
      }
      for (const t of [0.23, 0.77]) box(m, x + t * step, 0.215, seat, 0.13, 0.43, 0.409, trim);
    }
  }
  roof(m, 0, 3.25, length + 0.95, 4.1, 1.17, 0.42, false, true);
  box(m, 0, 3.91, 0, length - 1.8, 0.18, 0.18, wood);
  return m.mesh();
}

export function createGallery() {
  const group = new T.Group();
  group.rotation.y = library.angle;
  group.position.set(pond[0][0], level, pond[0][1]);
  const m = new Joinery();
  for (const span of galleries) {
    const { u: x, v: z, width: length, turn } = span;
    const mesh = gallerySpan(span);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = turn;
    group.add(mesh);
    const transverse = turn !== 0;
    box(m, x, -0.22, z, transverse ? 3.55 : length, 0.398, transverse ? length : 3.55, grey);
  }
  // The hall projects over the squared-off edge of the pond.
  box(m, -9, -0.23, 6, 17.65, 0.46, 24.46, grey);
  box(m, -2, -0.29, -18, 27.8, 0.58, 10.42, grey);
  for (let i = 0; i < 7; i++) box(m, -0.84, -0.63, -4.5 + i * 3.65, 1.65, 0.89, 0.6, 0x686963);
  for (let i = 0; i < 6; i++) box(m, 14.4 + i * 3.41, -0.58, -2.2, 0.45, 1.19, 2.06, 0x6d685c);
  for (let i = 0; i < 6; i++) {
    box(m, -14.6 + i * 4.9, -0.079, -32.96, 0.58, 0.163, 18, 0xd5d2bf);
    box(m, -2, -0.078, -24.34 - i * 3.45, 26.78, 0.165, 0.42, 0xc7c5b8);
  }
  group.add(m.mesh());
  return group;
}
