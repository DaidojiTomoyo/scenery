import * as T from "three";
import { Joinery, between, brass, dark, lift, point, radial, red, tau, timber } from "@/models/joinery";
import { roof } from "@/models/architecture/roof";

export type Pavilion = ReturnType<typeof createPavilion>;

export function createPavilion() {
  const m = new Joinery();
  const zero = point(0, 0, 0);
  m.turn(lift(zero, -0.6), 6, 0x77786f, [0, 3.26], [0.45, 3.26], [0.48, 3.35]);
  const radius = 3 / Math.cos(Math.PI / 6); // Three metres from center to the boardwalk.
  m.turn(lift(zero, -0.14), 6, 0xc6baa5, [0, 3.38], [0.04, radius], [0.14, radius]);
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6,
      b = (tau * (i + 1)) / 6;
    const p = radial(a, 2.7, 0),
      q = radial(b, 2.7, 0);
    m.turn(p, 12, 0xbcb7a5, [0, 0.24], [0.08, 0.24], [0.11, 0.19], [0.23, 0.21], [0.26, 0.16]);
    m.pole(lift(p, 0.24), lift(p, 3.6), 0.15, red, 16, 0.14);
    for (const h of [0.29, 2.93, 3.04]) m.turn(lift(p, h), 16, brass, [0, 0.153], [0.044, 0.153]);

    if (i !== 1 && i !== 4) {
      // Low, outward-sloping backs and seats leave an unobstructed lake view.
      const out = radial((a + b) / 2, 0.18, 0);
      for (const h of [0.2, 0.46, 0.97]) {
        const offset = out.clone().multiplyScalar(h > 0.5 ? 0.71 : 0);
        m.beam(lift(p, h).add(offset), lift(q, h).add(offset), 0.091, timber);
      }
      for (let j = 1; j < 10; j++) {
        const post = between(p, q, j / 10);
        m.beam(lift(post, 0.22), lift(post, 0.97).addScaledVector(out, 0.71), 0.057, red);
      }
      for (let j = 0; j < 4; j++) {
        const offset = out.clone().multiplyScalar(-0.36 - 0.52 * j);
        m.beam(lift(p, 0.425).add(offset), lift(q, 0.425).add(offset), 0.09, 0xa95631);
      }
    }
    for (const h of [3.03, 3.39]) m.beam(lift(p, h), lift(q, h), 0.17, timber);
    m.beam(lift(p, 3.21), lift(q, 3.21), 0.19, 0x316057);
    const trim = radial((a + b) / 2, 0.097, 0);
    for (let j = 0; j < 9; j++) {
      const start = between(p, q, j / 9).add(trim),
        end = between(p, q, (j + 1) / 9).add(trim);
      const mid = between(start, end, 0.5);
      m.beam(lift(start, 3.12), lift(mid, 3.31), 0.045, brass);
      m.beam(lift(mid, 3.31), lift(end, 3.12), 0.045, brass);
    }
    // Crossed brackets below the overhang and rafters exposed inside the ceiling.
    for (const dir of [-1, 1]) {
      const toward = radial(a + (dir * tau) / 6, 2.7, 3.05);
      m.beam(lift(p, 2.62), between(lift(p, 3.05), toward, 0.24), 0.12, dark);
    }
    m.beam(lift(p, 3.29), radial(a, 3.78, 4.12), 0.19, red);
    m.beam(lift(p, 3.38), lift(zero, 5.18), 0.135, timber);
    const u = radial(a, 1.53, 4.75),
      v = radial(b, 1.53, 4.75);
    m.pole(u, lift(u, 0.94), 0.114, red);
    for (const h of [0.12, 0.62, 0.79]) m.beam(lift(u, h), lift(v, h), 0.125, timber);
    for (let j = 1; j < 6; j++) {
      const slat = between(u, v, j / 6);
      m.beam(lift(slat, 0.12), lift(slat, 0.62), 0.055, brass);
    }
  }
  roof(m, 6, 3.63, 1.35, 4.05, 1.32, 0.85);
  roof(m, 6, 5.71, 0.13, 2.65, 1.77, 0.64);
  m.turn(lift(zero, 7.38), 12, 0xb69055, [0, 0.31], [0.14, 0.21], [0.32, 0.24], [0.49, 0.13], [0.8, 0.015]);
  return m.mesh(true, (x, y, z) => {
    const r = Math.hypot(x, z);
    const shelter = 1 - T.MathUtils.smoothstep(r, 1.8, 3.9);
    const shadow = T.MathUtils.smoothstep(y, 2.05, 3.6) * (1 - T.MathUtils.smoothstep(y, 3.75, 4.67));
    return 1 - shelter * (0.11 + shadow * 0.54) - 0.23 * (1 - T.MathUtils.smoothstep(y, 0, 0.36));
  });
}
