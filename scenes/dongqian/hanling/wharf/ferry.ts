import * as T from "three";
import { Joinery, between, lift, point as p, tau } from "@/models/joinery";
import { box } from "../../xiayu/roof";

const teak = 0x995734,
  rail = 0xaa653a,
  dark = 0x40261d,
  rubber = 0x282627;
const cream = 0xffdd9b,
  gold = 0xd9a03c,
  white = 0xe6e4d9;

// Sweep a tyre or life ring in a vertical plane. Its axis is perpendicular
// to the edge of the dock, even on the tight return at the landing.
export function ring(m: Joinery, center: T.Vector3, tangent: T.Vector3, rescue = false) {
  const n = rescue ? 20 : 12;
  const outside = rescue ? 0.36 : 0.328;
  const radius = rescue ? 0.066 : 0.088;
  const rim = (i: number) => {
    const a = (tau * i) / n;
    return Array.from({ length: 6 }, (_, j) => {
      const d = outside - radius + radius * Math.cos((j * tau) / 6);
      const depth = radius * 1.42 * Math.sin((j * tau) / 6);
      return lift(center, d * Math.sin(a))
        .addScaledVector(tangent, d * Math.cos(a))
        .add(p(-tangent.z * depth, 0, tangent.x * depth));
    });
  };
  let prev = rim(0);
  for (let i = 1; i <= n; i++) {
    const curr = rim(i);
    const color = rescue ? (i % 5 === 0 ? white : 0xf26320) : rubber;
    for (let j = 0; j < 6; j++) {
      const k = (j + 1) % 6;
      m.face(prev[j], prev[k], curr[k], curr[j], color);
    }
    prev = curr;
  }
}

// A representative moored passenger launch, based on the wooden cabin boat
// photographed on the Hanling service. Dimensions are estimated from the berth.
// https://news.cnnb.com.cn/system/2022/03/18/030338574.shtml
export function passengerLaunch(night: { value: number }) {
  const m = new Joinery(night, (_p, color) => (color === cream ? 2.45 : 0));
  const windows = new Joinery();
  // Transverse sections, from the flat transom to the narrower raised prow.
  const sections = [
    [-10, 1.99, 1.08],
    [-9.6, 2.36, 1],
    [-8.4, 2.51, 0.945],
    [-6, 2.56, 0.895],
    [0, 2.59, 0.88],
    [5.8, 2.56, 0.91],
    [7.4, 2.48, 0.962],
    [8.8, 2.31, 1.02],
    [9.6, 1.88, 1.12],
    [10, 1.45, 1.18],
  ];
  const cut = (i: number, sign: number) => {
    const [x, w, h] = sections[i];
    return [
      p(x * 0.97, -0.45, w * sign * 0.84),
      p(x, 0.12, w * sign * 0.935),
      p(x, h - 0.235, w * sign),
      p(x, h, w * sign),
    ];
  };
  for (let i = 1; i < sections.length; i++) {
    const a = cut(i - 1, -1),
      b = cut(i, -1),
      c = cut(i, 1),
      d = cut(i - 1, 1);
    m.face(a[3], b[3], c[3], d[3], teak);
    for (const [l, r] of [
      [a, b],
      [d, c],
    ]) {
      for (let j = 0; j < 3; j++) m.face(l[j], r[j], r[j + 1], l[j + 1], [0x402020, 0x7e2e24, 0x5e3429][j]);
      m.beam(l[2], r[2], 0.108, rubber);
      m.beam(l[3], r[3], 0.078, rail);
      if (i > 3 && i < 6) continue;
      const posts = Math.ceil(l[3].distanceTo(r[3]) / 0.69);
      for (let j = 0; j <= posts; j++) {
        const foot = between(l[3], r[3], j / posts);
        m.beam(foot, lift(foot, 0.9), 0.049, teak);
      }
      for (const h of [0.15, 0.37, 0.88]) m.beam(lift(l[3], h), lift(r[3], h), h > 0.8 ? 0.088 : 0.043, rail);
    }
  }
  for (const i of [0, sections.length - 1]) {
    const a = cut(i, -1),
      b = cut(i, 1);
    for (let j = 0; j < 3; j++) m.face(a[j], b[j], b[j + 1], a[j + 1], 0x6f2e20);
    for (const h of [0, 0.39, 0.88]) m.beam(lift(a[3], h), lift(b[3], h), 0.073, rail);
    for (let j = 0; j <= 7; j++) {
      const q = between(a[3], b[3], j / 7);
      m.beam(q, lift(q, 0.9), 0.058, teak);
    }
  }

  // Glazed saloon with deep sills, a slim ochre canopy and a white radar mast.
  box(m, 0, 1.14, 0, 13.8, 0.52, 4.44, teak);
  box(m, 0, 3.315, 0, 14.52, 0.177, 4.98, dark);
  box(m, 0, 3.435, 0, 14.76, 0.105, 5.12, gold);
  box(m, 0, 3.517, 0, 13.92, 0.075, 4.56, 0xb68c54);
  for (const sign of [-1, 1]) {
    const z = sign * 2.192;
    for (const h of [1.353, 3.066, 3.2]) box(m, 0, h, z, 13.88, 0.106, 0.144, rail);
    for (let j = 0; j <= 6; j++) {
      const x = -6.83 + (13.66 * j) / 6;
      box(m, x, 2.246, z, 0.145, 1.76, 0.141, teak);
      if (j === 6) continue;
      const r = x + 13.66 / 6;
      windows.face(p(x, 1.34, z), p(r, 1.34, z), p(r, 3.22, z), p(x, 3.22, z), j === 0 ? 0x658188 : 0x2b494b);
      m.beam(p(x + 0.27, 2.94, z), p(r - 0.27, 2.94, z), 0.033, cream);
      m.beam(p(r - 0.28, 1.4, z), p(r - 0.28, 3.12, z), 0.033, dark);
    }
    const x = 6.84 * sign;
    windows.face(p(x, 1.36, -2.2), p(x, 1.36, 2.2), p(x, 3.24, 2.2), p(x, 3.24, -2.2), 0x375155);
    for (const u of [-1.71, -0.62, 0.62, 1.71]) box(m, x, 2.24, u, 0.112, 1.81, 0.1, rail);
    for (const u of [-7.6, -4.1, 1.8, 6.1]) {
      const q = p(u, 0.56, sign * 2.58);
      m.pole(lift(q, 0.18), p(u + 0.17, 1, sign * 2.44), 0.018, 0x958578, 5);
      ring(m, q, p(1, 0, 0));
    }
    ring(m, p(-7.63, 1.91, sign * 2.49), p(1, 0, 0), true);
    box(m, 0, 3.31, sign * 2.5, 14.48, 0.065, 0.04, rail);
  }
  for (const x of [-5.55, 5.5]) {
    box(m, x, 3.67, 0, 1.72, 0.248, 1.56, 0xdcb767);
    for (let i = 0; i < 6; i++) box(m, x - 0.59 + i * 0.24, 3.8, 0, 0.058, 0.018, 1.19, 0x896e48);
  }
  m.pole(p(2.2, 3.552, 0), p(1.87, 4.64, 0), 0.086, white, 8, 0.049);
  m.pole(p(1.9, 4.51, -0.64), p(1.9, 4.51, 0.64), 0.044, white, 6);
  m.pole(p(1.87, 4.64, 0), p(1.79, 5.21, 0), 0.018, dark, 5);
  m.turn(p(4.15, 3.55, 0), 10, white, [0, 0.16], [0.23, 0.16], [0.29, 0.315], [0.45, 0.315], [0.51, 0.18]);

  const glass = windows.mesh(false);
  glass.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 ray=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec3 lake = mix(vec3(.025,.057,.059), vec3(.34,.56,.64), smoothstep(-.1,.42,ray.y));
      outgoingLight=mix(outgoingLight,lake,.54*(1.-night))+night*vec3(.32,.144,.052);
      #include <opaque_fragment>
    `,
      );
  };
  const launch = new T.Group().add(m.mesh(), glass);
  launch.name = "韩岭游舫";
  launch.position.set(-494.77, 0, 3170.51);
  launch.rotation.y = Math.atan2(2, -1);
  return launch;
}
