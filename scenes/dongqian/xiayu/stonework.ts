import { Joinery, point as p, tau } from "@/models/joinery";
import { ash, box, dark, granite, pale } from "./roof";

const { sin, cos } = Math;
const sides = [-1, 1];

// Follow the centre line of the carving with two sloping cuts. The dark
// lip under the lower cut remains visible in the shade of the deep eaves.
export function scroll(m: Joinery, x: number, y: number, z: number, r: number, phase: number) {
  const count = r < 0.135 ? 8 : 13;
  const at = (i: number, k: number, d: number) => {
    i *= 13 / count;
    const a = phase + i * 0.467;
    const radius = r * (1 - i / 16 + k * (1 - i / 22));
    return p(x + radius * cos(a), y + radius * sin(a), z + d * r);
  };
  for (let i = 0; i < count; i++) {
    const j = i + 1;
    m.face(
      at(i, -0.23, 0.015),
      at(j, -0.23, 0.015),
      at(j, 0, 0.18),
      at(i, 0, 0.18),
      sin(phase + (i * 6.071) / count) > 0 ? ash : pale,
      undefined,
      "stone",
    );
    m.face(
      at(i, 0.23, 0.015),
      at(j, 0.23, 0.015),
      at(j, 0, 0.18),
      at(i, 0, 0.18),
      sin(phase + (i * 6.071) / count) > 0 ? pale : granite,
      undefined,
      "stone",
    );
    if (r > 0.134) m.face(at(i, 0.23, 0.015), at(j, 0.23, 0.015), at(j, 0.33, 0), at(i, 0.33, 0), 0x656866);
  }
}

export function panel(m: Joinery, x: number, y: number, z: number, w: number, h: number, index: number) {
  box(m, x, y, z, w, h, 0.078, ash);
  box(m, x, y, z + 0.039, w - 0.061, h - 0.056, 0.032, granite);
  // A coved border, with a recessed fillet between the outer and inner rim.
  const corner = (a: number, b: number, t: number, d: number) =>
    p(x + a * (w / 2 - t), y + b * (h / 2 - t), z + d);
  for (const s of sides) {
    m.face(
      corner(-1, s, 0, 0.058),
      corner(1, s, 0, 0.058),
      corner(1, s, 0.047, 0.063),
      corner(-1, s, 0.047, 0.063),
      s > 0 ? dark : pale,
    );
    m.face(
      corner(s, -1, 0, 0.058),
      corner(s, 1, 0, 0.058),
      corner(s, 1, 0.044, 0.063),
      corner(s, -1, 0.044, 0.063),
      ash,
    );
  }
  const r = Math.min(w, h) * 0.218;
  const cols = Math.max(1, Math.round((w / h) * 0.78)),
    rows = Math.max(1, Math.round((h / w) * 0.78));
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const u = x + ((i + 0.5) / cols - 0.5) * w,
        v = y + ((j + 0.5) / rows - 0.5) * h;
      const a = (index + i - j) * 0.713;
      for (const s of sides) {
        scroll(
          m,
          u + s * r * 0.937 * cos(a),
          v + s * r * 0.937 * sin(a),
          z + 0.057,
          r,
          a + (s < 0 ? Math.PI : 0) + 0.88,
        );
        if (h > 0.61)
          scroll(m, u + s * r * 1.13 * sin(a), v - s * r * 1.13 * cos(a), z + 0.057, r * 0.611, a + s);
      }
    }
}

// Each lion stands on a stepped pedestal. The smaller inner pair flank the
// threshold, while the two outer guardians wear a pleated silk rosette.
export function guardian(m: Joinery, side: number, small = false) {
  const x = side * (small ? 2.667 : 5.314),
    z = small ? 8.096 : 8.403;
  const k = small ? 0.555 : 1.126;
  const at = (u: number, h: number, d: number) => p(x + k * u, (small ? 0.52 : 0) + h * k, z + d * k);
  const stone = 0x888b80,
    highlight = 0xa1a195;
  if (!small) {
    box(m, x, 0.333, z, 0.842, 0.701, 0.904, ash);
    for (const [y, w, h, c] of [
      [0.071, 1.114, 0.178, ash],
      [0.215, 1.041, 0.126, granite],
      [0.312, 0.977, 0.087, dark],
      [0.658, 1.004, 0.097, granite],
      [0.727, 1.103, 0.082, ash],
      [0.803, 1.126, 0.098, pale],
    ])
      box(m, x, y, z, w, h, w * 0.986, c);
    for (const s of sides) {
      box(m, x + s * 0.352, 0.473, z + 0.487, 0.069, 0.278, 0.113, granite);
      scroll(m, x + s * 0.145, 0.471, z + 0.462, 0.104, s * 1.396);
    }
    scroll(m, x, 0.466, z + 0.462, 0.111, 0);
  }
  const orb = (u: number, h: number, d: number, r: number, color: number, scale = 1) => {
    const sides = small ? 6 : r < 0.1 ? 8 : 12;
    const rows = small ? 4 : r < 0.1 ? 5 : 7;
    const end = at(u, h - r * scale, d),
      top = at(u, h + r * scale, d);
    const v = (i: number, j: number) => {
      if (j === 0) return end;
      if (j === rows) return top;
      const t = (Math.PI * j) / rows,
        a = (tau * i) / sides;
      return at(u + r * sin(t) * cos(a), h - r * scale * cos(t), d + r * sin(t) * sin(a));
    };
    for (let i = 0; i < sides; i++)
      for (let j = 0; j < rows; j++) {
        const a = v(i, j),
          b = v(i, j + 1),
          c = v(i + 1, j + 1),
          q = v(i + 1, j);
        if (j === rows - 1) m.face(b, q, a, b, color, undefined, "stone");
        else m.face(a, b, c, q, color, undefined, "stone");
      }
  };
  const base = small ? 0 : 0.735;
  const ball = (u: number, h: number, d: number, r: number, color = stone, scale = 1) =>
    orb(u, base + h, d, r, color, scale);
  ball(0, 0.489, -0.108, 0.346, stone, 1.453);
  ball(0, 0.983, 0.061, 0.349, stone, 1.052);
  ball(0, 0.819, 0.337, 0.206, dark, 0.597);
  ball(0, 0.751, 0.335, 0.172, stone, 0.4);
  for (const s of sides) {
    ball(s * 0.229, 0.245, -0.122, 0.223);
    ball(s * 0.186, 0.12, 0.264, 0.14, highlight, 0.824);
    m.pole(
      at(s * 0.19, base + 0.133, 0.233),
      at(s * 0.209, base + 0.648, 0.106),
      k * 0.114,
      stone,
      7,
      k * 0.14,
    );
    if (!small) for (let j = -1; j <= 1; j++) ball(s * 0.188 + j * 0.075, 0.087, 0.375, 0.045, ash, 1.42);
    ball(s * 0.309, 1.194, 0.05, 0.104, ash, 1.173);
    ball(s * 0.16, 1.014, 0.303, 0.134, ash, 0.96);
    ball(s * 0.143, 1.009, 0.386, 0.078, highlight, 0.872);
    ball(s * 0.131, 1.002, 0.442, 0.034, ash);
    const brow = (i: number) =>
      at(s * (0.026 + i * 0.041), base + 1.055 + 0.05 * sin(i * 0.54), 0.431 - i * 0.022);
    for (let i = 0; i < 6; i++)
      m.pole(brow(i), brow(i + 1), k * (0.061 - i * 0.005), stone, 6, k * (0.056 - i * 0.005));
    ball(s * 0.24, 0.911, 0.286, 0.102, stone, 0.73);
    ball(s * 0.228, 0.843, 0.263, 0.078, ash, 0.67);
    ball(s * 0.203, 0.79, 0.278, 0.068, highlight, 0.85);
    ball(s * 0.078, 0.894, 0.412, 0.09, stone, 0.687);
    ball(s * 0.125, 0.838, 0.473, 0.026, pale, 1.429);
    for (let i = 0; i < 6; i++) {
      const a = 0.267 + i * 0.457;
      const u = s * 0.344 * sin(a),
        v = 1.012 + 0.348 * cos(a);
      ball(u, v, 0.155, 0.109, i % 2 === 0 ? highlight : stone);
      if (!small) {
        const a = at(u, v + base, 0.248);
        scroll(m, a.x, a.y, a.z, 0.069, s * i);
      }
    }
  }
  ball(0, 0.938, 0.462, 0.104, stone, 0.717);
  for (const s of sides) ball(s * 0.046, 0.921, 0.555, 0.021, dark, 0.721);
  if (small) return;
  for (const s of sides) {
    m.beam(at(0, 1.332, 0.401), at(s * 0.19, 0.895, 0.347), 0.059, 0xa1140b);
    m.beam(at(s * 0.362, 1.435, 0.047), at(s * 0.112, 1.29, 0.447), 0.079, 0xc5220c);
  }
  // Folded fabric loops overlap in three staggered rings.
  for (let row = 0; row < 3; row++) {
    const petal = (i: number, t: number) => {
      const a = (tau * (i + row * 0.283)) / 12;
      const radius = 0.307 - 0.083 * row + 0.028 * cos(a * 5) - 0.119 * t;
      return at(
        radius * cos(a),
        1.231 + radius * sin(a),
        0.504 + 0.076 * row + 0.047 * sin(a * 12) - 0.082 * t,
      );
    };
    for (let i = 0; i < 48; i++) {
      const a = i / 4,
        b = (i + 1) / 4;
      m.face(
        petal(a, 0),
        petal(b, 0),
        petal(b, 1),
        petal(a, 1),
        [0xd31c0d, 0xad0d08, 0xe82811, 0xf13c15][i % 4],
      );
    }
  }
  orb(0, 1.263, 0.56, 0.125, 0xc31208);
}
