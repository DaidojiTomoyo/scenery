import * as T from "three";
import { Joinery, lift, point as p, tau } from "@/models/joinery";

import { guardian, panel, scroll } from "./stonework";
import { ash, box, dark, granite, pale, roof } from "./roof";

const gold = 0xe3b963,
  timber = 0x6b3729,
  deep = 0x401f18;
const silk = 0xe0250a;
const sides = [-1, 1] as const;
const { sin, cos } = Math;

function lantern(m: Joinery, x: number, y: number, z: number) {
  const c = p(x, y, z);
  m.turn(
    c,
    12,
    gold,
    [-0.723, 0.053],
    [-0.459, 0.041],
    [-0.386, 0.143],
    [-0.311, 0.174],
    [0.294, 0.194],
    [0.345, 0.153],
    [0.397, 0.062],
    [0.81, 0.019],
  );
  m.turn(
    c,
    32,
    silk,
    [-0.324, 0.173],
    [-0.242, 0.346],
    [-0.115, 0.428],
    [0.081, 0.437],
    [0.234, 0.362],
    [0.311, 0.174],
  );
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16;
    const rib = (r: number, h: number) => p(x + r * cos(a), y + h, z + r * sin(a));
    m.pole(rib(0.19, -0.325), rib(0.361, -0.249), 0.008, gold, 4);
    m.pole(rib(0.361, -0.249), rib(0.447, -0.108), 0.008, gold, 4);
    m.pole(rib(0.447, -0.108), rib(0.451, 0.093), 0.008, gold, 4);
    m.pole(rib(0.451, 0.093), rib(0.375, 0.234), 0.008, gold, 4);
    m.pole(rib(0.375, 0.234), rib(0.181, 0.317), 0.008, gold, 4);
    m.pole(rib(0.073, -0.409), rib(0.109, -0.699 + 0.041 * cos(a * 5)), 0.021, i % 2 ? 0xe7a232 : gold, 4);
  }
}

function grille(m: Joinery, x: number, y: number, z: number, r: number, n = 32) {
  const ring = (i: number, radius: number, d: number) => {
    const a = (tau * i) / n;
    return p(x + r * radius * cos(a), y + r * radius * sin(a), z + d);
  };
  m.pole(p(x, y, z), p(x, y, z + 0.062), r, 0x292e2e, n);
  for (let i = 0; i < n; i++) {
    for (const [a, b, depth, stone] of [
      [1, 0.93, 0.073, dark],
      [0.93, 0.819, 0.093, pale],
      [0.819, 0.772, 0.11, ash],
    ] as const)
      m.face(
        ring(i, a, depth),
        ring(i + 1, a, depth),
        ring(i + 1, b, depth),
        ring(i, b, depth),
        stone,
        undefined,
        "stone",
      );
    if (i % 2 === 0) m.beam(ring(i, 0.87, 0.113), ring(i + 1, 0.87, 0.113), 0.036 * r, granite);
  }
  m.pole(p(x, y, z + 0.062), p(x, y, z + 0.146), r * 0.226, granite, 12);
  if (n > 8) {
    scroll(m, x, y, z + 0.152, r * 0.183, 1.57);
    for (let i = 0; i < n; i++) {
      m.face(
        ring(i, 0.718, 0.101),
        ring(i + 1, 0.718, 0.101),
        ring(i + 1, 0.645, 0.119),
        ring(i, 0.645, 0.119),
        granite,
        undefined,
        "stone",
      );
      if (i % 2 === 0) m.pole(ring(i, 0.741, 0.104), ring(i, 0.741, 0.135), 0.024, ash, 5);
    }
  }
  for (let j = 0; j < 8; j++) {
    const k = (j * n) / 8;
    if (n > 8) {
      const inner = ring(k, 0.432, 0.084);
      scroll(m, inner.x, inner.y, inner.z, r * 0.196, (j * tau) / 8);
      const outer = ring(k + 2, 0.606, 0.077);
      scroll(m, outer.x, outer.y, outer.z, r * 0.145, (j * tau) / 8 + 1.99);
      continue;
    }
    m.beam(ring(k, 0.191, 0.085), ring(k + 1, 0.509, 0.085), r * 0.116, granite);
    m.beam(ring(k + 1, 0.509, 0.085), ring(k, 0.715, 0.085), r * 0.134, pale);
    m.beam(ring(k, 0.715, 0.085), ring(k - 1, 0.54, 0.085), r * 0.104, pale);
    m.beam(ring(k - 1, 0.54, 0.085), ring(k, 0.191, 0.085), r * 0.119, granite);
  }
}

// The lowest courses of the canopy are visible even from the threshold.
// Give each drip tile a rounded end and leave a deep shadow behind it.
function tileLip(m: Joinery) {
  const profile = (i: number, t: number) =>
    p(i * 0.227, 4.814 + 0.598 * t + 0.288 * (i / 45) ** 4 * (1 - t * 0.577), 8.704 - 1.398 * t);
  for (let i = -44; i < 44; i++) {
    m.face(
      profile(i, 0),
      profile(i + 1, 0),
      profile(i + 1, 1),
      profile(i, 1),
      i % 2 ? 0x534e4a : 0x665f55,
      undefined,
      "tile",
    );
    const c = profile(i, 0);
    m.pole(c, profile(i, 1), 0.082, [0x76716a, 0x706962, 0x7c746c][(i + 48) % 3], 7);
    const end = c.clone().add(p(0, -0.029, 0.058));
    m.pole(c, end, 0.091, 0x4a4b4b, 8);
    m.pole(end, end.clone().add(p(0, 0, 0.019)), 0.062, 0x777770, 7, 0.041);
    if (i % 3 === 0) box(m, c.x, c.y - 0.241, 8.333, 0.128, 0.109, 0.738, 0x625044);
  }
}

function portico(m: Joinery) {
  // Ashlar lining, warm timber soffit and recessed lamps. Preserve the clear
  // width and the original floor so the same collision envelope still fits.
  for (const s of sides) {
    for (let i = -6; i < 6; i++)
      for (let j = 0; j < 5; j++) {
        const x = s * 2.074,
          z = -0.93 + 1.065 * i,
          y = 0.458 + j * 0.553;
        m.face(
          p(x, y, z),
          p(x, y, z + 1.051),
          p(x, y + 0.541, z + 1.051),
          p(x, y + 0.541, z),
          [0x7b8483, 0x929790, 0x858d88, 0x848b83][(i + 13 + j * 3) % 4],
          undefined,
          "stone",
        );
      }
    for (const h of [0.461, 3.183, 3.293]) box(m, s * 2.023, h, -1.078, 0.123, 0.098, 12.716, ash);
    for (const h of [0.372, 1.418, 2.874, 3.806]) box(m, s * 2.003, h, 6.511, 0.032, 0.088, 2.054, 0x814628);
    for (let j = 0; j < 4; j++) box(m, s * 2.003, 2.112, 5.746 + j * 0.512, 0.031, 3.476, 0.034, 0x633325);
    // Brass door rings and bosses are distinct from the lacquered panels.
    const ring = (i: number) =>
      p(s * 1.974, 1.672 + 0.143 * sin((i * tau) / 16), 5.863 + 0.143 * cos((i * tau) / 16));
    for (let i = 0; i < 16; i++) m.pole(ring(i), ring(i + 1), 0.019, gold, 5);
    m.pole(p(s * 2.038, 1.818, 5.863), p(s * 1.952, 1.818, 5.863), 0.128, 0xa47838, 10, 0.077);
    for (const u of [2.667, 7.978]) {
      for (const a of sides) {
        box(m, s * u + 0.227 * a, 2.421, 8.046, 0.014, 3.357, 0.011, granite);
        box(m, s * u, 2.421 + 1.681 * a, 8.046, 0.467, 0.014, 0.011, granite);
      }
      for (const h of [0.568, 4.205]) box(m, s * u, h, 7.899, 0.741, 0.111, 0.404, ash);
    }
    // The outer couplet is unclear in the reference. Keep a carved border
    // on these piers without inventing an inscription.
    for (let i = 0; i < 6; i++) {
      const h = 0.999 + i * 0.564;
      for (const j of sides) scroll(m, s * 7.978 + 0.051 * j, h + 0.093 * j, 8.042, 0.103, j * 1.684);
    }
    for (const h of [0.153, 0.263, 4.284]) box(m, s * 5.361, h, 7.811, 4.521, 0.071, 0.231, ash);
  }
  for (let i = -9; i <= 9; i++) box(m, i * 0.219, 4.108, 0, 0.214, 0.085, 15.32, 0x735843);
  for (const z of [-5.14, -0.725, 4.91]) {
    box(m, 0, 4.041, z, 0.441, 0.066, 0.446, dark);
    box(m, 0, 4.006, z, 0.293, 0.044, 0.293, 0xe4bc74);
  }
  for (let i = -9; i <= 9; i++) scroll(m, i * 0.208, 0.126, 8.006, 0.093, 1.64);
}

// The front has a single opening. The doors are folded back against
// the passage, leaving a view across the courtyard to the next hall.
function entry(m: Joinery) {
  box(m, 0, 0.037, 0, 18.76, 0.171, 15.537, granite);
  portico(m);
  box(m, 0, 0.102, 7.793, 4.289, 0.258, 0.406, dark);
  box(m, 0, 4.421, 0, 18.66, 0.588, 15.457, ash);
  for (let i = -5; i <= 5; i++) box(m, 0, 4.108, i * 1.395, 4.466, 0.171, 0.184, timber);
  for (const s of sides) {
    box(m, s * 5.693, 2.041, 0, 7.204, 4.162, 15.318, granite);
    box(m, s * 5.693, 0.211, 0, 7.402, 0.478, 15.473, dark);
    box(m, s * 5.693, 4.338, 0, 7.522, 0.17, 15.598, dark);
    // Each folded leaf is half the width of the entrance.
    box(m, s * 2.072, 2.097, 6.514, 0.119, 3.673, 2.054, deep);
    for (let k = 0; k < 8; k++) {
      const h = 0.486 + 0.461 * k;
      for (let j = -3; j <= 3; j++) {
        const u = 6.514 + j * 0.28;
        m.pole(p(s * 2.019, h, u), p(s * 1.951, h, u), 0.061, gold, 6, 0.036);
      }
    }
    for (let i = -3; i <= 2; i++) {
      const z = i * 2.119 - 0.227;
      box(m, s * 2.062, 2.177, z, 0.106, 3.699, 0.136, ash);
      box(m, s * 2.043, 3.622, z, 0.122, 0.694, 2.109, dark);
      for (let j = -3; j <= 3; j++) box(m, s * 1.949, 3.622, z + j * 0.296, 0.083, 0.687, 0.074, timber);
    }
    for (let j = 0; j < 11; j++) {
      const z = (j - 5) * 1.425;
      box(m, s * 9.306, 2.207, z, 0.116, 3.54, 1.391, j % 2 === 0 ? granite : 0x8d9392);
      box(m, s * 9.348, 2.365, z, 0.123, 1.832, 1.117, dark);
      for (const u of [-0.38, -0.19, 0, 0.19, 0.38])
        box(m, 9.427 * s, 2.363, z + u, 0.075, 1.844, 0.051, timber);
    }
    // Bas-relief surround and outer wall panels.
    box(m, s * 5.351, 2.321, 7.682, 4.561, 3.911, 0.129, dark);
    for (const u of [2.667, 7.978]) {
      box(m, s * u, 2.304, 7.807, 0.693, 4.523, 0.387, ash);
      box(m, s * u, 2.419, 8.003, 0.527, 3.434, 0.075, dark);
      box(m, s * u, 0.225, 7.921, 0.808, 0.461, 0.565, dark);
      box(m, s * u, 0.495, 7.931, 0.768, 0.088, 0.572, granite);
    }
    box(m, s * 2.211, 2.145, 7.803, 0.314, 4.296, 0.375, dark);
    panel(m, s * 5.33, 3.836, 7.782, 4.357, 0.472, 1);
    panel(m, s * 5.33, 1.553, 7.782, 4.357, 0.301, 2);
    for (let i = -1; i <= 1; i++) panel(m, s * (5.33 + i * 1.443), 0.933, 7.782, 1.397, 0.826, 2 * i + s);
    for (const d of sides) panel(m, s * (5.33 + d * 1.641), 2.628, 7.782, 1.083, 1.717, d + s);
    box(m, s * 5.33, 2.629, 7.777, 2.033, 1.799, 0.109, granite);
    grille(m, s * 5.33, 2.627, 7.826, 0.885);
    box(m, s * 8.805, 2.258, 7.706, 0.919, 3.759, 0.118, ash);
    for (const j of [0, 1, 2]) panel(m, s * 8.802, 1.146 + j * 1.088, 7.795, 0.841, 1.023, j + s);
    guardian(m, s);
    guardian(m, s, true);
    for (const u of [1.803, 7.103]) lantern(m, s * u, 4.204, 8.369);
  }
  for (const y of [4.414, 4.577]) box(m, 0, y, 7.913, 19.145, 0.121, 0.545, dark);
  tileLip(m);
  roof(m, 0, 4.818, 20.86, 17.44, 0.928, 0.294, true);
}

// Carved balcony, paired relief columns, projecting tablet and tiled hood.
function upperStorey(m: Joinery) {
  box(m, 0, 6.69, 0, 10.783, 3.893, 10.517, ash);
  for (let i = -5; i <= 5; i++)
    for (let j = 0; j < 6; j++) {
      const color = [0x939e9f, 0x97a1a5, 0x8d9596, 0x919a9d][(j + i * 5 + 36) % 4];
      const x = i * 0.971,
        y = 5.593 + j * 0.511;
      m.face(
        p(x - 0.478, y, 5.263),
        p(x + 0.478, y, 5.263),
        p(x + 0.478, y + 0.502, 5.263),
        p(x - 0.478, y + 0.502, 5.263),
        color,
        undefined,
        "stone",
      );
    }
  for (const side of sides) {
    for (const z of [-5.18, 5.18]) {
      grille(m, side * 3.895, 6.966, z + 0.097, 0.461, 8);
      for (const j of [-1, 1]) box(m, side * 4.636, 7.1, z + j * 0.098, 0.186, 3.167, 0.181, ash);
    }
    for (const z of [-3.179, 0, 3.179]) {
      box(m, 5.459 * side, 7.073, z, 0.121, 1.237, 1.273, dark);
      for (let k = -2; k <= 2; k++) box(m, 5.56 * side, 7.073, z + k * 0.194, 0.082, 1.183, 0.077, timber);
    }
    for (let j = 0; j <= 3; j++) {
      const x = side * (3.281 + j * 1.812);
      box(m, x, 5.696, 6.446, 0.176, 1.078, 0.214, ash);
      box(m, x, 6.268, 6.446, 0.212, 0.177, 0.251, pale);
      if (j === 3) continue;
      const center = x + side * 0.906;
      panel(m, center, 5.608, 6.452, 1.654, 0.436, j);
      box(m, center, 6.057, 6.455, 1.803, 0.102, 0.214, dark);
    }
    const x = side * 2.992;
    box(m, x, 5.121, 6.514, 0.644, 0.299, 0.733, ash);
    m.turn(
      p(x, 5.034, 6.514),
      14,
      ash,
      [0, 0.311],
      [0.101, 0.321],
      [0.176, 0.204],
      [2.623, 0.204],
      [2.684, 0.289],
      [2.733, 0.296],
    );
    const vine = (i: number) =>
      p(x + 0.217 * sin(i * 0.478), 5.213 + i * 0.063, 6.514 + 0.217 * cos(i * 0.478));
    for (let i = 0; i < 39; i++) {
      m.pole(vine(i), vine(i + 1), 0.063, granite, 6);
      if (i % 4 === 0) m.pole(vine(i), lift(vine(i + 2), 0.087), 0.046, pale, 5, 0.013);
    }
    for (let j = 0; j < 7; j++) {
      const u = x + 0.094 * sin(j * 1.69),
        h = 5.479 + j * 0.328;
      scroll(m, u, h, 6.735, 0.154, j);
      scroll(m, 2 * x - u, h + 0.072, 6.691, 0.109, j + 1.13);
    }
    box(m, side * 2.021, 6.359, 6.337, 0.858, 2.029, 0.364, granite);
    // Shallow guardian reliefs frame the raised temple name tablet.
    const torso = p(side * 2.021, 5.984, 6.526);
    m.turn(
      torso,
      10,
      pale,
      [-0.421, 0.28],
      [-0.337, 0.284],
      [0.126, 0.124],
      [0.456, 0.189],
      [0.657, 0.119],
      [0.723, 0.064],
      [0.854, 0.121],
      [0.968, 0.083],
      [1.054, 0.049],
    );
    for (const s of sides) {
      const a = p(torso.x, 6.506, 6.592);
      const b = p(torso.x + s * 0.276, 6.604, 6.56);
      m.pole(a, b, 0.073, pale, 6);
      m.pole(b, lift(b, 0.219), 0.075, pale, 6, 0.051);
      scroll(m, torso.x + s * 0.224, 6.945, 6.536, 0.179, s);
      scroll(m, torso.x + s * 0.21, 5.683, 6.531, 0.173, s);
      m.beam(p(torso.x, 6.116, 6.683), p(torso.x + s * 0.294, 5.746, 6.64), 0.047, ash);
    }
    panel(m, 0, 6.348 + side * 0.757, 6.516, 3.052, 0.534, side);
  }
  box(m, 0, 6.359, 5.818, 4.889, 2.14, 1.201, ash);
  box(m, 0, 6.373, 6.523, 2.995, 0.884, 0.258, dark);
  box(m, 0, 6.373, 6.668, 2.873, 0.766, 0.069, pale);
  for (const side of sides) {
    box(m, 0, 6.361 + side * 1.067, 6.338, 5.081, 0.145, 0.569, dark);
    box(m, 2.445 * side, 6.361, 6.338, 0.118, 2.212, 0.519, dark);
  }
  box(m, 0, 7.752, 6.363, 6.703, 0.262, 1.292, dark);
  box(m, 0, 8.346, 0, 11.372, 0.413, 10.977, ash);
  box(m, 0, 8.561, 0, 11.647, 0.311, 11.481, dark);
  for (let i = -2; i <= 2; i++)
    for (let j = 0; j < 3; j++)
      box(m, i * 1.361, 7.796 + 0.144 * j, 6.69, 0.231 + j * 0.066, 0.148, 0.866 + j * 0.331, ash);
  roof(m, 6.172, 8.374, 7.651, 2.799, 0.544, 0.211, false, true);
  roof(m, 0, 8.701, 12.968, 12.012, 1.627, 1.053);
  // The title canopy has a sun disc and a pair of sinuous ridge ornaments.
  m.pole(p(0, 9.062, 6.251), p(0, 9.062, 6.394), 0.358, dark, 18);
  m.pole(p(0, 9.062, 6.394), p(0, 9.062, 6.418), 0.269, granite, 18);
  for (let i = 0; i <= 12; i++) {
    const a = (Math.PI * i) / 12;
    m.pole(
      p(0.335 * cos(a), 9.062 + 0.335 * sin(a), 6.318),
      p(0.482 * cos(a + 0.096), 9.062 + 0.482 * sin(a + 0.096), 6.318),
      0.053,
      0x865446,
      5,
      0.009,
    );
  }
  for (const s of sides) {
    const spine = (i: number) => p(s * (0.245 + i * 0.114), 9.056 + 0.139 * sin(i * 0.632), 6.455);
    for (let i = 0; i < 17; i++) {
      m.pole(spine(i), spine(i + 1), 0.076, 0x93805e, 6);
      m.pole(spine(i), lift(spine(i + 1), 0.105), 0.055, 0xac9974, 5, 0.015);
    }
    scroll(m, 2.177 * s, 9.081, 6.352, 0.191, s + 0.2);
  }
}

function inscription(text: string, x: number, y: number, z: number, w: number, h: number) {
  const canvas = document.createElement("canvas");
  const vertical = h > w;
  canvas.width = vertical ? 96 : 128 * text.length;
  canvas.height = vertical ? 96 * text.length : 128;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "bold " + (vertical ? 84 : 116) + 'px "Kaiti SC", STKaiti, KaiTi, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = vertical ? "#ccc9b9" : "#3a3f42";
  ctx.shadowColor = vertical ? "#17191a" : "#f8eed8";
  ctx.shadowOffsetY = 2;
  ctx.shadowBlur = 2;
  [...text].forEach((letter, i) =>
    ctx.fillText(letter, vertical ? 48 : 128 * i + 64, vertical ? 96 * i + 51 : 69),
  );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const sign = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false }),
  );
  sign.position.set(x, y, z);
  return sign;
}

// Reuse Joinery's packed stone grain at two scales, in local metres so that
// the colour and wear continue across adjoining blocks and carved surfaces.
function finishStone(material: T.MeshLambertMaterial) {
  const joinery = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    joinery.call(material, shader, renderer);
    shader.vertexShader =
      "varying vec3 gatePosition;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n gatePosition=position;",
      );
    shader.fragmentShader =
      "varying vec3 gatePosition;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec3 pt = gatePosition;
      float ax = abs(pt.x);
      float y = pt.y;
      float stone = 1.0 - smoothstep(.026,.072,abs(vColor.r - vColor.b));
      vec2 q = vec2(pt.x + pt.z*.736, y + pt.z*.384);
      float fine = texture2D(map,q*.97).a;
      float stain = texture2D(map,q*.183).a;
      float mottling = clamp(.986 + (fine-.814)*1.365 + (stain-.814)*1.24,.51,1.48);
      vec3 rock = vec3(.908,.997,1.043)*mottling;
      float damp = 1.0-smoothstep(.064,.873,y + (stain-.834)*1.36);
      rock*=mix(vec3(1.),vec3(.674,.691,.632),damp);
      float underEave = smoothstep(3.57,4.47,y)*(1.-smoothstep(4.57,4.85,y))*(1.-smoothstep(7.88,8.48,pt.z));
      float underTablet = smoothstep(6.68,7.85,y)*(1.-smoothstep(8.09,8.56,y));
      rock*=1.-.495*underEave-.328*underTablet;
      // Small recessed areas under the carvings and beside each projecting pier.
      if(pt.z>7.577 && pt.z<8.24 && y<4.34) {
        float edge = min(abs(ax-2.667),abs(ax-7.978));
        rock*=mix(.61,1.,smoothstep(.263,.682,edge))*mix(.82,1.15,smoothstep(7.801,7.931,pt.z));
      }
      if(ax<2.14 && abs(pt.z)<7.725 && y<4.22) {
        float openEnd = smoothstep(3.7,8.,abs(pt.z));
        float bounce = 1.-smoothstep(1.61,2.055,ax);
        rock*=vec3(.46,.448,.443)+openEnd*.469+.114*bounce;
        if(y<.131){
          vec2 cell = abs(fract(pt.xz / vec2(.679,.947)) - .5);
          rock*=1.-.425*smoothstep(.482,.498,max(cell.x,cell.y));
        }
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*.827*rock,stone);
      if(pt.z>8.26 && y>3.82 && y<4.59) {
        float red = smoothstep(.26,.63,vColor.r-vColor.g);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.219,1.33,1.09),red);
      }
    `,
        )
        .replace(
          "#include <lights_lambert_fragment>",
          `
        #include <lights_lambert_fragment>
        // Keep the fabric red when lit, while the surrounding stone catches the warm spill.
        if (pt.z>7.9 && y>3.821 && y<4.59 && vColor.r-vColor.g>.49) {
          totalEmissiveRadiance*=vec3(.94,.126,.157)*(1.-.57*smoothstep(.0,.352,abs(y-4.204)));
        }
      `,
        );
  };
}

// North gate of Xiayu Temple. The footprint follows OSM way 1481178584.
// Profile, openings and relief are interpreted from public visitor photographs.
// https://gs.ctrip.com/html5/you/sight/ningbo83/1481104.html
// https://you.ctrip.com/travels/479/3980952.html
export function createTemple(night: { value: number }) {
  const m = new Joinery(night, (v, color) => {
    if (color === silk) return 1.561;
    if (color === 0xe4bc74) return 2.16;
    if (Math.abs(v.x) < 2.23 && Math.abs(v.z) < 7.66) {
      const d = Math.min(Math.abs(v.z + 5.14), Math.abs(v.z + 0.725), Math.abs(v.z - 4.91));
      return 0.237 / (1 + 0.47 * (d * d + (4 - v.y) ** 2));
    }
    if (v.z < 5) return 0;
    const x = Math.abs(v.x);
    const d = Math.min((x - 1.803) ** 2, (x - 7.103) ** 2) + (v.y - 4.204) ** 2 + (v.z - 8.369) ** 2;
    return 0.44 / (1 + 2 * d);
  });
  entry(m);
  upperStorey(m);
  const shell = m.mesh(
    true,
    (_x, y, z) => Math.min(1, 0.723 + Math.max(0, y) * 0.712) * (z < 7.6 && y < 4.2 ? 0.796 : 1),
  );
  finishStone(shell.material);
  return new T.Group().add(
    shell,
    inscription("寺禪嶼霞", 0, 6.373, 6.712, 2.496, 0.597),
    inscription("補陀山色松青柳翠蔽禪天", -2.667, 2.697, 8.051, 0.314, 2.566),
    inscription("東錢湖光水月流星環佛地", 2.667, 2.697, 8.051, 0.314, 2.566),
  );
}
