import * as T from "three";
import { Joinery, lift, point as p, radial, tau } from "@/models/joinery";
import { randomSource } from "@/shared/random";
import { level } from "../config/survey";

// The broad lower cornice, four narrow red bands, ship's wheels and two
// white galleries are visible in the same side elevation.
// https://intotravelchina.com/upload/1/resort/1752046251150.webp
// https://www.amap.com/place/B0FFKK4327
// Keep the original overall height. All intermediate measurements, the
// access hatch and the hidden faces are estimates, not surveyed dimensions.
const white = 0xf7f7ee,
  red = 0xb71820,
  shadow = 0x9b9a91;
const rail = 0xfafbf8,
  cap = 0xd31f25,
  iron = 0x453f3c;
const lens = 0xffeac0,
  deck = 0xbcb7a5;
const origin = p(0, 0, 0);
const sides = [-1, 1];

// An open profile avoids overlapping end caps between adjoining paint bands.
function shell(m: Joinery, color: number, ...rings: [number, number][]) {
  const count = 56;
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count,
      b = (tau * (i + 1)) / count;
    for (let j = 1; j < rings.length; j++) {
      const [y, r] = rings[j - 1],
        [h, t] = rings[j];
      m.face(radial(a, r, y), radial(a, t, h), radial(b, t, h), radial(b, r, y), color, undefined, "stone");
    }
  }
}

function foundation(m: Joinery) {
  shell(m, 0x5c5c53, [-0.915, 4.776], [0.059, 4.796], [0.479, 4.796]);
  const colors = [0x928774, 0x9c998e, 0x827f75, 0xaca18d, 0x999689];
  const random = randomSource(3347);
  // Staggered breakwater masonry, with chipped facets around each stone.
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 61; i++) {
      const a = (tau * (i + 0.5 * row)) / 61;
      const y = -0.026 + row * 0.199,
        r = 4.863 + 0.088 * random();
      const corner = (j: number, outer: boolean) => {
        const t = (tau * (j + 0.5)) / 6;
        const scale = outer ? 0.669 : 1;
        return radial(a + Math.sin(t) * 0.052 * scale, outer ? r : 4.777, y + scale * Math.cos(t) * 0.126);
      };
      const tint = colors[Math.floor(random() * colors.length)];
      const centre = radial(a, r + 0.031, y + 0.006);
      for (let j = 0; j < 6; j++) {
        const b = corner(j, true),
          c = corner(j + 1, true);
        m.face(corner(j, false), b, c, corner(j + 1, false), tint, undefined, "stone");
        m.face(b, c, centre, b, tint, undefined, "stone");
      }
    }
  shell(m, deck, [0.454, 4.814], [0.478, 4.99], [level - 0.044, 4.99], [level, 4.941]);
  for (let i = 0; i < 56; i++) {
    const a = (tau * i) / 56,
      b = (tau * (i + 1)) / 56;
    // The pontoon joins at the same elevation. A shallow fall away from
    // the edge keeps its timber deck from fighting with the paved apron.
    m.face(
      radial(a, 4.941, level),
      radial(a, 1.271, level - 0.021),
      radial(b, 1.271, level - 0.021),
      radial(b, 4.941, level),
      i % 3 ? 0xc2bfb4 : deck,
      undefined,
      "stone",
    );
  }
  m.turn(origin, 48, 0xaca18d, [level - 0.052, 1.416], [level + 0.047, 1.416], [level + 0.108, 1.339]);
}

function hatch(m: Joinery) {
  // Raised white hood, shallow inset and a closed metal hatch facing +Z.
  for (const side of sides) {
    const x = side * 0.541;
    m.face(
      p(x, 0.732, 1.062),
      p(x, 0.732, 1.614),
      p(x, 2.322, 1.614),
      p(x, 2.322, 1.062),
      white,
      undefined,
      "stone",
    );
    m.beam(p(x, 0.742, 1.597), p(x, 2.319, 1.597), 0.097, white);
    m.beam(p(x * 0.868, 0.781, 1.526), p(x * 0.868, 2.307, 1.526), 0.042, iron);
  }
  m.face(
    p(-0.521, 0.743, 1.504),
    p(0.521, 0.743, 1.504),
    p(0.521, 2.327, 1.504),
    p(-0.521, 2.327, 1.504),
    0xe2e2d9,
    undefined,
    "stone",
  );
  const arc = (i: number, z: number) =>
    p(0.544 * Math.cos((i * Math.PI) / 20), 2.314 + 0.432 * Math.sin((i * Math.PI) / 20), z);
  for (let i = 0; i < 20; i++) {
    const a = arc(i, 1.643),
      b = arc(i + 1, 1.643);
    m.face(a, b, arc(i + 1, 1.057), arc(i, 1.057), white, undefined, "stone");
    m.face(a, b, p(0, 2.314, 1.643), a, white, undefined, "stone");
  }
  m.beam(p(-0.54, 2.312, 1.589), p(0.54, 2.312, 1.589), 0.084, white);
  m.beam(p(-0.604, 0.716, 1.676), p(0.604, 0.716, 1.676), 0.25, deck);
  m.beam(p(-0.664, 0.683, 1.915), p(0.664, 0.683, 1.915), 0.142, 0xaca18d);
  for (const h of [1.025, 1.566, 2.117]) m.beam(p(-0.459, h, 1.545), p(-0.36, h, 1.545), 0.042, shadow);
  m.pole(p(0.343, 1.549, 1.512), p(0.343, 1.549, 1.6), 0.036, iron);
  m.pole(p(0.206, 1.549, 1.605), p(0.369, 1.549, 1.605), 0.019, shadow);
}

function wheel(m: Joinery, a: number) {
  const at = (i: number, r: number, d = 1.264) =>
    radial(a, d, 5.578 + r * Math.sin((i * tau) / 32)).addScaledVector(
      radial(a + Math.PI / 2, 1, 0),
      r * Math.cos((i * tau) / 32),
    );
  m.pole(at(0, 0, 1.088), at(0, 0, 1.32), 0.071, 0x573625, 10);
  m.pole(at(0, 0, 1.319), at(0, 0, 1.35), 0.041, 0xb39763, 8);
  for (let i = 0; i < 32; i++) {
    m.pole(at(i, 0.296), at(i + 1, 0.296), 0.03, 0x96502c, 5);
    if (i % 4) continue;
    m.pole(at(i, 0.066), at(i, 0.401), 0.021, 0xb2774b, 5);
    m.pole(at(i, 0.369), at(i, 0.453), 0.028, 0x693e27, 6, 0.017);
  }
}

function gallery(m: Joinery, r: number, y: number, h: number, n: number) {
  const at = (i: number, height: number) => radial((tau * i) / n, r, y + height);
  for (let i = 0; i < n; i++) {
    m.pole(at(i, -0.018), at(i, h), i % 4 === 0 ? 0.033 : 0.023, rail, 5);
    for (const z of [h * 0.167, h]) m.pole(at(i, z), at(i + 1, z), 0.032, rail, 5);
  }
}

// Two small tilted dark panels on the lower balcony.
function panels(m: Joinery) {
  for (const s of sides) {
    const u = s * 0.208;
    for (const j of sides)
      m.pole(p(u + j * 0.143, 6.52, -1.407), p(u + j * 0.143, 7.356, -1.407), 0.018, shadow, 5);
    const cell = (x: number, t: number) => p(u + x, 7.239 + 0.207 * t, -1.602 + 0.355 * t);
    m.face(cell(-0.19, 0), cell(0.19, 0), cell(0.19, 1), cell(-0.19, 1), 0x1d2c36);
    for (const j of sides) m.beam(cell(j * 0.19, 0), cell(j * 0.19, 1), 0.019, iron);
    for (const t of [0, 1]) m.beam(cell(-0.19, t), cell(0.19, t), 0.019, iron);
  }
}

function lantern(m: Joinery) {
  shell(m, white, [8.099, 1.014], [8.208, 1.014], [8.371, 1.277], [8.521, 1.277], [8.535, 0.621]);
  gallery(m, 1.232, 8.521, 0.701, 32);
  m.turn(origin, 32, red, [8.475, 0.787], [8.596, 0.787], [8.663, 0.702]);
  m.turn(origin, 16, red, [8.66, 0.168], [9.083, 0.168], [9.118, 0.247], [9.17, 0.247]);
  m.turn(origin, 24, lens, [9.169, 0.216], [9.263, 0.263], [9.566, 0.263], [9.634, 0.194]);
  for (let i = 0; i < 6; i++) {
    const y = 9.208 + 0.069 * i;
    shell(m, 0xf3cd85, [y, 0.247], [y + 0.017, 0.281], [y + 0.035, 0.245]);
  }
  m.turn(origin, 16, red, [9.627, 0.246], [9.69, 0.246], [9.738, 0.159], [10.115, 0.159]);
  for (let i = 0; i < 8; i++) {
    const a = (tau * (i + 0.5)) / 8;
    m.pole(radial(a, 0.833, 8.605), radial(a, 0.833, 10.147), i % 2 === 0 ? 0.047 : 0.031, rail, 6);
  }
  m.turn(
    origin,
    48,
    cap,
    [10.091, 0.867],
    [10.13, 1.059],
    [10.211, 1.113],
    [10.264, 1.109],
    [10.293, 1.002],
    [10.524, 0.641],
    [10.622, 0.584],
    [10.648, 0.673],
    [10.693, 0.674],
    [10.707, 0.422],
    [10.814, 0.342],
    [10.856, 0.473],
    [10.916, 0.473],
    [11.054, 0.262],
    [11.277, 0.206],
    [11.33, 0.131],
  );
  m.pole(lift(origin, 11.321), lift(origin, 12.458), 0.032, iron, 8, 0.013);
}

export function beacon(night: { value: number }): T.Object3D {
  const m = new Joinery(night, (v, color) => {
    if (color === lens || color === 0xf3cd85) return color === lens ? 4.2 : 2.94;
    if (v.y < 8.075) return 0;
    return 0.495 / (1 + 1.435 * (v.x * v.x + v.z * v.z + (v.y - 9.42) ** 2));
  });
  foundation(m);
  shell(m, white, [0.696, 1.312], [0.781, 1.261], [2.338, 1.261]);
  shell(m, red, [2.338, 1.261], [2.858, 1.261]);
  shell(
    m,
    white,
    [2.858, 1.261],
    [2.946, 1.491],
    [3.053, 1.618],
    [3.133, 1.618],
    [3.319, 1.139],
    [3.877, 1.139],
  );
  shell(m, red, [3.877, 1.139], [4.391, 1.139]);
  shell(m, white, [4.391, 1.139], [5.319, 1.139]);
  shell(m, red, [5.319, 1.139], [5.837, 1.139]);
  shell(
    m,
    white,
    [5.837, 1.139],
    [6.041, 1.139],
    [6.396, 1.788],
    [6.527, 1.788],
    [6.527, 1.014],
    [7.611, 1.014],
  );
  shell(m, red, [7.611, 1.014], [8.099, 1.014]);
  hatch(m);
  for (let i = 0; i < 4; i++) wheel(m, (tau * i) / 4);
  gallery(m, 1.723, 6.516, 1.076, 44);
  panels(m);
  lantern(m);
  const tower = m.mesh(true, (_x, h) => {
    const base = Math.min(1, 0.46 + 0.543 * Math.max(0, h));
    const under = Math.min(Math.abs(h - 2.858), Math.abs(h - 6.041), Math.abs(h - 8.099));
    return base * (0.718 + 0.282 * Math.min(1, under / 0.276));
  });
  const glass = new T.Mesh(
    new T.CylinderGeometry(0.829, 0.829, 1.461, 32, 1, true),
    new T.MeshBasicMaterial({
      color: 0xb9d7e6,
      transparent: true,
      opacity: 0.165,
      depthWrite: false,
    }),
  );
  glass.position.y = 9.379;
  return new T.Group().add(tower, glass);
}
