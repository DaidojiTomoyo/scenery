import * as T from "three";
import { Joinery, between, lift, point } from "@/models/joinery";
import type { Point } from "../config/layout";
import { Surface } from "../paving";

// The OSM polygon 1460815998 describes the site, not a building footprint.
// Estimate the folded plan and rooflights from the lake-facing panorama:
// https://www.vrqjcs.com/p/de576b6fa8f56274
// https://www.cpanet.org.cn/detail_news_85180.html describes a gallery below
// grade with one storey above it. The existing slope buries the uphill side.
const lake: Point[] = [
  [-1879, 3177],
  [-1870, 3219],
  [-1828, 3237],
  [-1819, 3266],
  [-1802, 3297],
];
const rear: Point[] = [
  [-1901, 3182],
  [-1890, 3234],
  [-1845, 3252],
  [-1839, 3275],
  [-1817, 3307],
];
const sill = 5.38,
  eaves = 9.38;
const brick = 0x693932,
  shadow = 0x432c29,
  coping = 0xa99c8d,
  frame = 0x29363a,
  interior = 0xffd09b;
const at = ([x, z]: Point, h: number) => point(x + 1850, h, z - 3240);

export function createArtCenter(night: { value: number }, grass: T.Material): T.Object3D {
  const m = new Joinery(night, (_p, hex) => (hex === interior ? 1.7 : 0));
  const glass = new Joinery();
  function panel(a: T.Vector3, b: T.Vector3, height: number, tint: number) {
    m.face(a, b, lift(b, height), lift(a, height), tint, 0, "stone");
  }
  function cap(ring: Point[], h: number, tint: number) {
    const top = ring.map((p) => at(p, h));
    const contour = top.map((p) => new T.Vector2(p.x, p.z));
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(contour, []))
      m.face(top[a], top[c], top[b], top[a], tint, 0, "stone");
  }
  function block(ring: Point[], lo: number, hi: number, tint: number, roof?: number) {
    if (roof !== undefined) cap(ring, hi, roof);
    ring.forEach((p, i) => panel(at(p, lo), at(ring[(i + 1) % ring.length], lo), hi - lo, tint));
  }

  // The lower gallery extends beneath the pale terrace. Its outer edge rises
  // out of the lawn as a dark plinth, with a narrow, broken line of skylights.
  const terrace: Point[] = [
    [-1870, 3174],
    [-1854, 3198],
    [-1850, 3214],
    [-1815, 3228],
    [-1807, 3260],
    [-1794, 3292],
  ];
  block([...terrace, ...rear.slice().reverse()], -0.55, sill, 0x574640, 0xbbb7ad);
  // The gallery is cut into the hill. Blend the terrace down to the lakeside
  // footpath, keeping the glass wing and the level paving clear.
  const toe: Point[] = [
    [-1861, 3170],
    [-1837, 3188],
    [-1830, 3201],
    [-1800, 3217],
    [-1792, 3257],
    [-1789, 3293],
  ];
  const berm = new Surface();
  for (const [i, p] of terrace.entries()) {
    const a = at(p, sill - 0.53),
      b = at(toe[i], 0.39);
    for (const v of [a, b]) {
      berm.positions.push(v.x, v.y, v.z);
      berm.uv.push(v.x / 2, v.z / 4);
    }
    if (i) {
      const k = 2 * i;
      berm.index.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  for (let i = 1; i < terrace.length; i++) {
    const a = at(terrace[i - 1], sill),
      b = at(terrace[i], sill);
    m.beam(a, b, 0.184, coping);
    m.beam(lift(a, -0.35), lift(b, -0.35), 0.104, shadow);
    // Thin joints break up the long retaining wall down to the grass.
    const bays = Math.ceil(a.distanceTo(b) / 3.2);
    for (let j = 0; j < bays; j++) {
      const seam = between(a, b, j / bays);
      m.beam(lift(seam, -0.4), lift(seam, -5.1), 0.037, shadow);
    }
  }

  // Each strip terminates at a shared mitre. Keep the black mullions and
  // projecting red fascia continuous where the facade turns.
  for (let k = 0; k < lake.length - 1; k++) {
    const outline = [lake[k], lake[k + 1], rear[k + 1], rear[k]];
    const a = at(lake[k], sill),
      b = at(lake[k + 1], sill);
    const c = at(rear[k], sill),
      d = at(rear[k + 1], sill);
    const n = Math.round(a.distanceTo(b) / 1.67);
    const along = b.clone().sub(a).normalize();
    const out = point(along.z, 0, -along.x);
    const edge = (t: number, h: number, advance = 0) =>
      lift(between(a, b, t), h).addScaledVector(out, advance);
    const height = eaves - sill;
    panel(c, d, height, brick);
    if (!k) panel(c, a, height, brick);
    if (k === lake.length - 2) panel(b, d, height, brick);
    block(outline, eaves, eaves + 0.48, brick, 0x655650);
    const top = outline.map((p) => at(p, eaves + 0.5));
    for (let j = 0; j < (k === 0 ? 4 : 3); j++) {
      const u = top[j],
        v = top[(j + 1) % 4];
      m.beam(u, v, 0.165, coping);
      m.beam(lift(u, 0.12), lift(v, 0.12), 0.07, frame);
    }
    // Inset bays alternate dark glass and warm exhibition lighting.
    for (let i = 0; i < n; i++) {
      const l = i / n,
        r = (i + 1) / n;
      const left = edge(l, 0.13),
        right = edge(r, 0.13),
        h = height - 0.45;
      glass.face(left, right, lift(right, h), lift(left, h), i % 5 === 0 ? 0x456069 : 0x283d44);
      m.beam(left, lift(left, h), i % 4 === 0 ? 0.122 : 0.058, frame);
      if (i % 4 === 2) m.beam(edge(l, 3.15, 0.022), edge(r, 3.15, 0.022), 0.064, interior);
    }
    for (const y of [0.11, 2.93, height - 0.32]) m.beam(edge(0, y), edge(1, y), 0.101, frame);
    panel(a, b, 0.13, frame);
    panel(edge(0, height - 0.32), edge(1, height - 0.32), 0.32, shadow);
    m.face(edge(0, height), edge(1, height), edge(1, height, 0.84), edge(0, height, 0.84), shadow);
    m.face(
      edge(0, height + 0.35),
      edge(1, height + 0.35),
      edge(1, height + 0.35, 0.84),
      edge(0, height + 0.35, 0.84),
      coping,
    );
    panel(edge(0, height, 0.84), edge(1, height, 0.84), 0.35, brick);
    m.beam(edge(0, height + 0.36, 0.84), edge(1, height + 0.36, 0.84), 0.075, coping);
    for (const t of [0, 1]) {
      panel(edge(t, height), edge(t, height, 0.84), 0.35, brick);
      m.beam(edge(t, 0.04), edge(t, height), 0.184, frame);
    }

    if (k !== 1) continue;
    for (const t of [0.2, 0.43, 0.66]) {
      const base = edge(t, 0.12, 6.2);
      const corner = (u: number, v: number) => base.clone().addScaledVector(along, u).addScaledVector(out, v);
      const rim = [corner(-2.1, -1.57), corner(2.1, -1.57), corner(2.1, 1.57), corner(-2.1, 1.57)];
      glass.face(rim[0], rim[1], rim[2], rim[3], 0x82a0a8);
      for (let j = 0; j < 4; j++) m.beam(rim[j], rim[(j + 1) % 4], 0.24, coping);
      for (const u of [-1, 0, 1]) m.beam(corner(u, -1.57), corner(u, 1.57), 0.068, frame);
      m.beam(corner(-2.1, 0), corner(2.1, 0), 0.075, frame);
    }
  }

  // A lower glazed wedge projects towards the marina at the eastern elbow.
  const atrium: Point[] = [
    [-1827, 3243],
    [-1807, 3253],
    [-1791, 3285],
    [-1810, 3294],
  ];
  // A single inclined plane keeps both diagonals of the skewed window grid
  // flush with the glass.
  const roof = atrium.map((p) => at(p, 9.76 - 0.075 * (p[0] - atrium[0][0] - (p[1] - atrium[0][1]) / 3)));
  const base = atrium.map((p) => at(p, sill));
  block(atrium, -0.55, sill, brick);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    glass.face(base[i], base[j], roof[j], roof[i], 0x34474c);
    m.beam(roof[i], roof[j], 0.236, frame);
    m.beam(base[i], base[j], 0.189, frame);
    const count = Math.ceil(roof[i].distanceTo(roof[j]) / 1.63);
    for (let t = 0; t < count; t++)
      m.beam(between(base[i], base[j], t / count), between(roof[i], roof[j], t / count), 0.097, frame);
  }
  glass.face(roof[0], roof[1], roof[2], roof[3], 0x7398a6);
  for (let i = 1; i < 16; i++) {
    m.beam(
      between(roof[0], roof[3], i / 16),
      between(roof[1], roof[2], i / 16),
      i % 4 ? 0.085 : 0.225,
      frame,
    );
    m.beam(between(roof[0], roof[1], i / 16), between(roof[3], roof[2], i / 16), 0.058, frame);
  }

  const body = m.mesh();
  const panes = glass.mesh(false);
  panes.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 ray = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec3 sky = mix(vec3(.028,.054,.047), vec3(.29,.46,.52),smoothstep(-.07,.39,ray.y));
      outgoingLight = mix(outgoingLight,sky,.4*(1.-night)) + night*vec3(.12,.069,.032);
      #include <opaque_fragment>
    `,
      );
  };
  const group = new T.Group().add(body, panes, berm.mesh(grass));
  group.name = "宁波美术馆东钱湖馆区";
  group.position.set(-1850, 0, 3240);
  return group;
}
