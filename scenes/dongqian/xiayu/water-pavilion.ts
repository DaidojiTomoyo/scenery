import * as T from "three";
import { Joinery, point as p, tau } from "@/models/joinery";
import { box, plaster as white, roof } from "./roof";

const timber = 0x692e20;
const red = 0x90321f;
const slate = 0x4d4c46;

function moonWindow(m: Joinery) {
  // The lake is visible through the back wall, including in the reflection.
  const z = -2.55;
  const ring = (i: number, r: number, offset: number) => {
    const a = (tau * i) / 48;
    return p(Math.cos(a) * r, 1.58 + Math.sin(a) * r, z + offset);
  };
  const edge = (i: number, offset: number) => {
    const a = (tau * i) / 48;
    return ring(i, 1.58 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))), offset);
  };
  for (let i = 0; i < 48; i++) {
    const j = i + 1;
    for (const side of [-1, 1]) {
      const d = side * 0.14;
      m.face(edge(i, d), edge(j, d), ring(j, 1.16, d), ring(i, 1.16, d), white, undefined, "stone");
      m.face(ring(i, 1.16, d), ring(j, 1.16, d), ring(j, 1.01, d), ring(i, 1.01, d), slate);
      if (i % 2 === 0) m.beam(ring(i, 1.085, d), ring(j, 1.085, d), 0.038, 0xb4a692);
    }
    m.face(ring(i, 1.01, 0.14), ring(j, 1.01, 0.14), ring(j, 1.01, -0.14), ring(i, 1.01, -0.14), slate);
  }
  for (const s of [-1, 1]) box(m, s * 3.045, 1.58, z, 2.93, 3.16, 0.28, white);
}

function screen(m: Joinery, x: number) {
  const z = 2.54;
  for (const side of [-1, 1]) {
    box(m, x + side * 0.69, 1.58, z, 0.31, 3.16, 0.27, white);
    box(m, x + side * 0.494, 1.59, z, 0.104, 2.24, 0.18, timber);
  }
  for (const h of [0.24, 2.925]) box(m, x, h, z, 1.1, 0.48, 0.27, white);
  for (const h of [0.52, 2.64]) box(m, x, h, z, 1.1, 0.13, 0.23, red);
  for (let col = -1; col <= 1; col++) {
    const u = x + col * 0.29;
    for (let row = 0; row < 5; row++) {
      const v = 0.599 + row * 0.394;
      for (const s of [-1, 1]) {
        const q = p(u + s * 0.145, v + 0.197, z);
        m.beam(p(u, v, z), q, 0.032, timber);
        m.beam(q, p(u, v + 0.394, z), 0.032, timber);
      }
    }
  }
}

// Approximate the white moon-window pavilion on the long stone pier.
// https://you.ctrip.com/sight/ningbo83/25870.html
// Take the local x axis through the two open ends. Floor top is y = 0.
export function createWaterPavilion(night: { value: number }) {
  const m = new Joinery(night, (_v, color) => (color === 0xfec97a ? 2.1 : 0));
  box(m, 0, -0.15, 0, 10.4, 0.3, 6.5, 0x928774);
  moonWindow(m);
  for (const s of [-1, 1]) {
    screen(m, s * 3.69);
    for (const z of [-2.66, 2.66]) {
      const x = s * 4.61;
      box(m, x, 1.558, z, 0.34, 3.15, 0.34, white);
      box(m, x, 0.134, z, 0.426, 0.268, 0.426, slate);
      for (let j = 0; j < 3; j++)
        box(m, x, 2.955 + 0.148 * j, z, 0.49 + j * 0.27, 0.161, 0.48 + j * 0.26, timber);
    }
    box(m, 0, 3.098, s * 2.631, 9.602, 0.366, 0.365, timber);
    box(m, 0, 2.92, s * 2.637, 9.715, 0.058, 0.408, red);
    box(m, s * 4.61, 3.073, 0, 0.36, 0.31, 5.42, timber);
    // Benches leave the centre crossing clear.
    const width = s < 0 ? 8.55 : 5.76;
    const z = s * 2.18;
    box(m, 0, 0.447, z, width, 0.104, 0.55, timber);
    box(m, 0, 0.934, s * 2.391, width, 0.089, 0.092, red);
    for (let i = 0; i <= 36; i++) {
      const x = (i / 36 - 0.5) * (width - 0.105);
      m.beam(p(x, 0.47, z), p(x, 0.91, s * 2.391), 0.052, timber);
      if (i % 6 === 0) box(m, x, 0.209, z, 0.111, 0.419, 0.418, timber);
    }
    box(m, s * 2.11, 3.189, 0, 0.38, 0.124, 0.38, 0xfec97a);
  }
  box(m, 0, 3.279, 0, 9.862, 0.17, 5.783, 0x452818);
  roof(m, 0, 3.528, 12.24, 7.981, 1.397, 0.782, false, true);
  return new T.Group().add(m.mesh(true, (_x, y, z) => (Math.abs(z) < 2.8 && y < 3.3 ? 0.79 : 1)));
}
