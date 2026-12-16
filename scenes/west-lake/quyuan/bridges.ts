import { randomSource } from "@/shared/random";
import * as T from "three";
import { bankStone } from "@/models/materials/stone";
import { lamplight } from "@/models/materials/lamplight";
import { archRise as rise } from "./layout";

type Point = [x: number, y: number, z: number];
type Ring = [Point, Point, Point, Point];
type Night = { value: number };
const floor = 0.65,
  half = 1.2;

function rectangle(l: number, r: number, n: number, s: number, y: number, curved = false): Ring {
  const a = y + (curved ? rise(n) : 0),
    b = y + (curved ? rise(s) : 0);
  return [
    [l, a, n],
    [l, b, s],
    [r, b, s],
    [r, a, n],
  ];
}

function mesh(
  position: number[],
  uv: number[],
  colors: number[],
  indices: number[],
  material: T.MeshLambertMaterial,
) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const result = new T.Mesh(geometry, material);
  result.castShadow = result.receiveShadow = true;
  return result;
}

// Four courses of cedar with individual knots, long fibres and worn edges.
// The atlas repeats across the floor, but each visible plank is cut separately.
function hallFloor(random: () => number, night: Night) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#39261d";
  ctx.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(0, i * 64);
    ctx.fillStyle = ["#80523a", "#81583f", "#714b37", "#8b6043"][i];
    ctx.fillRect(1, 1, 1022, 62);
    ctx.beginPath();
    ctx.rect(1, 1, 1022, 62);
    ctx.clip();
    const knot = 140 + random() * 725,
      center = 18 + random() * 28;
    for (let j = 0; j < 105; j++) {
      const y = random() * 64,
        d = y - center;
      const warp = Math.sign(d) * 13 * Math.exp(-Math.abs(d) * 0.095);
      ctx.beginPath();
      for (let x = 0; x <= 1024; x += 5) {
        const wave = Math.sin(x * 0.023 + y * 0.08) + 1.3 * Math.cos(x * 0.009 + y * 0.2);
        ctx.lineTo(x, y + wave + warp * Math.exp(-(((x - knot) / 43) ** 2)) + random() * 0.6);
      }
      ctx.lineWidth = 0.3 + 1.7 * random() ** 2;
      ctx.strokeStyle = random() < 0.54 ? "#3918114c" : "#f4c09525";
      ctx.stroke();
    }
    for (let j = 1; j < 6; j++) {
      ctx.beginPath();
      ctx.ellipse(knot, center, j * 5.3, j * 1.25, 0.026, 0, Math.PI * 2);
      ctx.strokeStyle = "#2e180d63";
      ctx.stroke();
    }
    for (const x of [19, 1005])
      for (const y of [14, 50]) {
        ctx.fillStyle = "#281e17";
        ctx.beginPath();
        ctx.arc(x, y, 1.85, 0, Math.PI * 2);
        ctx.fill();
      }
    ctx.fillStyle = "#f5c28c6e";
    ctx.fillRect(1, 1, 1022, 1.2);
    ctx.fillStyle = "#24150e80";
    ctx.fillRect(1, 61, 1022, 2.1);
    ctx.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.userData.deck = true;
  map.anisotropy = 8;
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let row = 0; row < 40; row++) {
    const z = -4 + row / 5;
    let x = -6;
    while (x < 6) {
      const width = x === -6 && row % 2 ? 1.7 : 3.2 + random() * 0.63;
      const end = x + width > 4.78 ? 6 : x + width;
      const first = positions.length / 3;
      const v = Math.floor(random() * 4) / 4;
      const light = 0.88 + 0.22 * random();
      for (const p of rectangle(x, end, z, z + 0.2, floor)) {
        const edge = Math.max(Math.abs(p[0]) / 6, Math.abs(p[2]) / 4);
        const ao = light * (0.68 + 0.32 * T.MathUtils.smoothstep(edge, 0.45, 1));
        positions.push(...p);
        colors.push(ao, ao, ao);
      }
      uv.push(0, v, 0, v + 0.25, 1, v + 0.25, 1, v);
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      x = end;
    }
  }
  const deck = mesh(
    positions,
    uv,
    colors,
    indices,
    new T.MeshLambertMaterial({ map, bumpMap: map, bumpScale: 0.32, vertexColors: true }),
  );
  const lamps: [number, number, number][] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      lamps.push([sx * 2.32, floor + 2.81, sz * 3.6], [sx * 5.47, floor + 2.81, sz * 2.55]);
    }
  lamplight(deck, lamps, night, 5);
  return deck;
}

export function createLotusBridges(night: Night): T.Group {
  const random = randomSource(23179);
  const shade = (tint: number) => new T.Color(tint).multiplyScalar(0.88 + random() * 0.33);
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const joints: number[] = [],
    indices: number[] = [];
  const dist = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

  function face(a: Point, b: Point, c: Point, d: Point, color: T.Color, dressed = false) {
    const first = positions.length / 3;
    const w = dist(a, b),
      h = dist(a, d);
    const u = random(),
      v = random();
    uv.push(u, v, u + w, v, u + w, v + h, u, v + h);
    for (const p of [a, b, c, d]) {
      const dry = T.MathUtils.smoothstep(p[1], -0.06, 0.39);
      positions.push(...p);
      colors.push(
        color.r * (0.52 + 0.48 * dry),
        color.g * (0.69 + 0.31 * dry),
        color.b * (0.47 + 0.53 * dry),
      );
    }
    if (dressed) {
      const x = Math.round(w * 1000),
        y = Math.round(h * 1000);
      joints.push(0, x, 0, y, x, 0, 0, y, x, 0, y, 0, 0, x, y, 0);
    } else {
      for (let i = 0; i < 4; i++) joints.push(255, 255, 255, 255);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  function join(a: Point[], b: Point[], color: T.Color, dressed = false) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      face(a[i], a[j], b[j], b[i], color, dressed);
    }
  }

  function block(
    l: number,
    r: number,
    n: number,
    s: number,
    low: number,
    high: number,
    tint: number,
    bevel = 0,
    curved = false,
  ) {
    const color = shade(tint);
    const base = rectangle(l, r, n, s, low, curved);
    const lip = rectangle(l, r, n, s, high - bevel, curved);
    const top = bevel ? rectangle(l + bevel, r - bevel, n + bevel, s - bevel, high, curved) : lip;
    join(base, lip, color, true);
    if (bevel) join(lip, top, color.clone().multiplyScalar(1.08));
    face(...top, color, true);
    if (low > 0) face(base[3], base[2], base[1], base[0], color.clone().multiplyScalar(0.7));
  }

  // Low continuous coping on the exposed sides only. Junctions own their
  // whole square of paving so that neither slabs nor kerbs cross a through-route.
  function kerb(alongZ: boolean, x: number, from: number, to: number, curved = false) {
    const pieces = Math.ceil((to - from) / 1.27);
    for (let i = 0; i < pieces; i++) {
      const a = from + (i * (to - from)) / pieces,
        b = a + (to - from) / pieces;
      const top = 0.761 + random() * 0.012;
      if (alongZ) block(x - 0.068, x + 0.068, a, b, 0.627, top, 0xf4f2e4, 0.016, curved);
      else block(a, b, x - 0.068, x + 0.068, 0.627, top, 0xf4f2e4, 0.016);
    }
  }

  function pier(alongZ: boolean, axis: number, q: number) {
    for (const sign of [-1, 1]) {
      const a = axis + sign * 0.76;
      const x = alongZ ? a : q,
        z = alongZ ? q : a;
      block(x - 0.175, x + 0.175, z - 0.175, z + 0.175, -0.23, 0.39, 0xb4baa6);
    }
    if (alongZ) block(axis - 1.116, axis + 1.116, q - 0.235, q + 0.235, 0.314, 0.49, 0xdddcd1, 0.018);
    else block(q - 0.235, q + 0.235, axis - 1.116, axis + 1.116, 0.314, 0.49, 0xdddcd1, 0.018);
  }

  function path(alongZ: boolean, axis: number, from: number, to: number, curved = false) {
    const rows = curved ? 32 : Math.ceil((to - from) / 0.57);
    for (let i = 0; i < rows; i++) {
      const a = from + (i * (to - from)) / rows,
        b = a + (to - from) / rows;
      const split = axis + (random() - 0.5) * 0.84;
      let left = axis - half;
      for (const right of i % 3 === 1 ? [axis + half] : [split, axis + half]) {
        const tint = random() > 0.35 ? 0xedefee : 0xe5e8db;
        if (alongZ) block(left, right, a, b, 0.478, floor, tint, 0.006, curved);
        else block(a, b, left, right, 0.478, floor, tint, 0.006);
        left = right;
      }
    }
    for (const sign of [-1, 1]) kerb(alongZ, axis + sign * 1.121, from, to, curved);
    if (curved) return;
    const bays = Math.ceil((to - from) / 3.16);
    for (let i = 0; i < bays; i++) {
      const q = from + ((i + 0.5) * (to - from)) / bays;
      pier(alongZ, axis, q);
    }
  }

  // Only the listed sides of a landing meet open water.
  function landing(x: number, z: number, closed: string) {
    for (let i = 0; i < 4; i++) {
      const a = z - half + i * 0.6,
        split = x + (i % 2 ? 0.31 : -0.31);
      block(x - half, split, a, a + 0.6, 0.478, floor, 0xf3f1e7, 0.006);
      block(split, x + half, a, a + 0.6, 0.478, floor, 0xf3f1e7, 0.006);
    }
    const n = closed.includes("N"),
      s = closed.includes("S");
    if (n) kerb(false, z - 1.121, x - half, x + half);
    if (s) kerb(false, z + 1.121, x - half, x + half);
    for (const sign of [-1, 1])
      if (closed.includes(sign < 0 ? "W" : "E")) {
        kerb(true, x + sign * 1.121, z - half + (n ? 0.15 : 0), z + half - (s ? 0.15 : 0));
      }
    pier(true, x, z);
  }

  path(true, 0, 4, 7);
  path(true, 0, 7, 21, true);
  path(true, 0, 21, 25.8);
  path(true, 0, 28.2, 37.8);
  path(false, 0, 6, 13.8);
  path(true, 15, 1.2, 9.8);
  path(false, 11, 16.2, 20.8);
  path(true, 22, 12.2, 25.8);
  path(true, 22, 28.2, 37.8);
  path(false, 27, 1.2, 20.8);
  path(false, 39, 1.2, 20.8);
  path(false, 39, -7, -1.2);
  landing(15, 0, "NE");
  landing(15, 11, "SW");
  landing(22, 11, "NE");
  landing(22, 27, "E");
  landing(22, 39, "ES");
  landing(0, 27, "W");
  landing(0, 39, "S");
  // The end cut of the old timber pier is oblique. Tuck a recessed sill under it.
  block(-7.34, -7, 37.8, 40.2, 0.45, 0.632, 0xd8d8cc, 0.012);

  // The elliptical barrel passes all the way through the bridge. Build each
  // radial stone separately and bevel its two projecting faces toward the water.
  const arc = (x: number, a: number, r: number): Point => [
    x,
    -0.14 + (0.99 + r) * Math.sin(a),
    14 - (2.66 + r) * Math.cos(a),
  ];
  for (let i = 0; i < 25; i++) {
    const a = (i * Math.PI) / 25,
      b = ((i + 1) * Math.PI) / 25;
    const width = i === 12 ? 1.256 : 1.211 + random() * 0.014;
    const depth = i === 12 ? 0.288 : 0.251 + random() * 0.014;
    const color = shade(i === 12 ? 0xfff5db : 0xf2f1ea);
    const section = (x: number, trim = 0): Ring => [
      arc(x, a + trim * 0.6, depth - trim),
      arc(x, b - trim * 0.6, depth - trim),
      arc(x, b - trim * 0.6, trim),
      arc(x, a + trim * 0.6, trim),
    ];
    const lo = section(-width),
      hi = section(width);
    join(lo, hi, color, true);
    const left = section(-width - 0.017, 0.015),
      right = section(width + 0.017, 0.015);
    join(left, lo, color);
    join(hi, right, color);
    face(left[3], left[2], left[1], left[0], color, true);
    face(...right, color, true);
  }
  // Close the spandrels against the inner half of the cut-stone ring.
  for (let i = 0; i < 32; i++) {
    const a = 8.5 + (11 * i) / 32,
      b = a + 11 / 32;
    const bottom = (z: number) => -0.14 + 1.111 * Math.sqrt(Math.max(0, 1 - ((z - 14) / 2.78) ** 2));
    const section = (x: number): Ring => [
      [x, 0.515 + rise(a), a],
      [x, 0.515 + rise(b), b],
      [x, bottom(b), b],
      [x, bottom(a), a],
    ];
    const l = section(-1.119),
      r = section(1.119),
      tint = shade(0xc2c3b7);
    face(l[3], l[2], l[1], l[0], tint, true);
    face(...r, tint, true);
    if (!i) face(l[0], r[0], r[3], l[3], tint, true);
    if (i === 31) face(l[1], l[2], r[2], r[1], tint, true);
  }
  for (const z of [9.36, 18.64]) {
    block(-1.18, 1.18, z - 0.92, z + 0.92, -0.19, 0.232, 0xb5b9a8, 0.033);
    block(-1.145, 1.145, z - 0.85, z + 0.85, 0.221, 0.406, 0xd2d6c8, 0.016);
  }

  function post(x: number, z: number) {
    const y = floor + rise(z),
      tint = shade(0xf1f1e6);
    const square = (h: number, r: number) => rectangle(x - r, x + r, z - r, z + r, y + h);
    let prev = square(0.048, 0.127);
    for (const [h, r] of [
      [0.166, 0.127],
      [0.201, 0.09],
      [0.646, 0.09],
      [0.672, 0.112],
      [0.713, 0.112],
      [0.755, 0.068],
    ]) {
      const next = square(h, r);
      join(prev, next, tint);
      prev = next;
    }
    face(...prev, tint);
    // A small fluted lotus finial, kept below the eye line.
    let last: Point[] = [];
    for (const [h, r] of [
      [0.749, 0.053],
      [0.791, 0.087],
      [0.834, 0.077],
      [0.892, 0.004],
    ]) {
      const next = Array.from({ length: 12 }, (_, i): Point => {
        const a = (i * Math.PI) / 6,
          radius = i % 2 ? r * 0.8 : r;
        return [x + radius * Math.cos(a), y + h, z - radius * Math.sin(a)];
      });
      if (last.length) join(last, next, tint);
      last = next;
    }
  }

  // Open circular tracery with a recessed lip, flanked by two narrow uprights.
  function moon(x: number, z: number) {
    const tint = shade(0xe9e9da);
    const circle = (dx: number, r: number) =>
      Array.from({ length: 20 }, (_, i): Point => {
        const a = (i * Math.PI) / 10,
          q = z + r * Math.sin(a);
        return [x + dx, floor + rise(q) + 0.376 + r * Math.cos(a), q];
      });
    const back = circle(-0.051, 0.211),
      front = circle(0.051, 0.211);
    const a = circle(0.051, 0.156),
      b = circle(0.034, 0.138);
    const c = circle(-0.034, 0.138),
      d = circle(-0.051, 0.156);
    join(back, front, tint);
    join(front, a, tint);
    join(a, b, tint);
    join(b, c, tint.clone().multiplyScalar(0.72));
    join(c, d, tint);
    join(d, back, tint);
    for (const sign of [-1, 1]) {
      const p = z + sign * 0.557,
        q = z + sign * 0.192;
      block(x - 0.049, x + 0.049, p - 0.044, p + 0.044, 0.805, 1.228, 0xe6e9e0, 0, true);
      block(x - 0.038, x + 0.038, Math.min(p, q), Math.max(p, q), 0.995, 1.055, 0xebeee7, 0, true);
    }
  }
  for (const x of [-1.093, 1.093]) {
    for (let i = 0; i <= 6; i++) {
      const z = 8.3 + i * 1.9;
      post(x, z);
      if (i === 6) break;
      moon(x, z + 0.95);
      for (const a of [z, z + 0.95]) {
        block(x - 0.064, x + 0.064, a, a + 0.95, 0.755, 0.846, 0xe0e4db, 0.011, true);
        block(x - 0.08, x + 0.08, a, a + 0.95, 1.198, 1.286, 0xf6f2e4, 0.015, true);
      }
    }
  }

  // The hall above the planks and any barriers around it belong to the garden.
  // Two staggered courses of stone sit just inside the timber fascia.
  for (let course = 0; course < 2; course++) {
    const low = course ? 0.238 : -0.17,
      high = course ? 0.548 : 0.238;
    for (const sign of [-1, 1]) {
      const x = sign * 5.814,
        z = sign * 3.81;
      for (let i = 0; i < 10 + course; i++) {
        const a = -5.96 + (11.92 * i) / (10 + course);
        block(a, a + 11.92 / (10 + course), z - 0.15, z + 0.15, low, high, 0xb7bead, 0.011);
      }
      for (let i = 0; i < 6 + course; i++) {
        const a = -3.66 + (7.32 * i) / (6 + course);
        block(x - 0.144, x + 0.144, a, a + 7.32 / (6 + course), low, high, 0xb7bead, 0.011);
      }
    }
  }
  join(rectangle(-6, 6, -4, 4, 0.527), rectangle(-6, 6, -4, 4, floor), shade(0x6f4c37));

  const material = bankStone(random);
  material.map!.wrapS = material.map!.wrapT = T.RepeatWrapping;
  // Keep mineral flecks much finer than the bevels and recessed joints.
  material.bumpScale = 0.019;
  material.map!.userData = { bridge: true };
  const stone = mesh(positions, uv, colors, indices, material);
  stone.geometry.setAttribute("margins", new T.Uint16BufferAttribute(joints, 4));
  lamplight(
    stone,
    [
      [21.03, 2.51, 13.48],
      [22.97, 2.51, 19],
      [21.03, 2.51, 24.52],
    ],
    night,
    4,
  );
  const illuminate = material.onBeforeCompile.bind(material);
  // Distances to each slab edge are interpolated in millimetres. Break up the
  // joints with the existing mineral grain, preserving the rain shader hooks.
  material.onBeforeCompile = (shader, renderer) => {
    illuminate(shader, renderer);
    shader.vertexShader =
      "attribute vec4 margins; varying vec4 edgeDistance;\n" +
      shader.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\nedgeDistance=margins;");
    shader.fragmentShader =
      "varying vec4 edgeDistance;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        vec2 opposing = min(edgeDistance.xy, edgeDistance.zw);
        float grit = sampledDiffuseColor.g - .35;
        diffuseColor.rgb *= mix(vec3(1.), vec3(.345,.345,.33)/max(sampledDiffuseColor.rgb,.052), .71);
        float edge = min(opposing.x, opposing.y) + 15. * grit;
        float damp = 1. - smoothstep(0., 31., edge);
        diffuseColor.rgb *= 1. - .21 * damp - .42 * (1. - smoothstep(0., 5., edge));
        diffuseColor.rgb *= mix(vec3(1.),vec3(.72,.85,.49),damp*smoothstep(.04,.23,-grit));
      `,
      );
  };
  return new T.Group().add(stone, hallFloor(random, night));
}
