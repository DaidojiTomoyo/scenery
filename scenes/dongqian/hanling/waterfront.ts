import * as T from "three";
import { Joinery, lift, point as p } from "@/models/joinery";
import { paving } from "@/models/materials/paving";
import { randomSource } from "@/shared/random";
import {
  archHeight,
  banks,
  bridges,
  end,
  gardens,
  gate,
  landings,
  quay,
  range,
  riser,
  shore,
  street,
  tread,
  type Crossing,
} from "./layout";

const crown = 0xb1ad9d;
const slate = [0x999689, 0x918779, 0x82817a, 0xa59e8c, 0x958d80];
const blocks = [0x907568, 0x938170, 0xa48a76, 0x817369, 0x806a5b];

// A single slab top is shared by the promenade and the shops set into it.
// Keep the UV scale in metres across the narrow cross streets.
function pavingStones(night: { value: number }, lamps: T.Vector3[]) {
  const pos: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    pools: number[] = [];
  function plane(lines: (z: number) => number[], z0: number, z1: number) {
    const start = pos.length / 3;
    const segments = Math.ceil((z1 - z0) / 0.5);
    for (let j = 0; j < lines(z0).length; j++) {
      for (let i = 0; i <= segments; i++) {
        const z = z0 + (i * (z1 - z0)) / segments;
        const x = lines(z)[j];
        const lane = Math.abs(x - street(z));
        const d =
          lane < 10 && z > 40
            ? Math.abs(lane - 2.57)
            : Math.min(Math.abs(x - shore(1, z) - 4.5), Math.abs(x - shore(-1, z) + 4.5));
        const shade = bridges.some((bridge) => Math.abs(z - bridge.z) < 2.48) ? 0 : 0.6;
        const light = 0.83 - shade * Math.max(0, 1 - d / 1.52);
        let brightness = 0;
        for (const lamp of lamps) {
          const dist = (x - lamp.x) ** 2 + (z - lamp.z) ** 2;
          if (dist < 21)
            brightness += lamp.y < 2 ? 0.65 * Math.exp(-dist * 0.88) : 0.39 * Math.exp(-dist * 0.276);
        }
        pools.push(brightness);
        pos.push(x, quay, z);
        colors.push(light, light, light * 0.99);
        uv.push(x / 4.15, z / 8.3);
        const k = pos.length / 3 - 1,
          p = k - segments - 1;
        if (i > 0 && p > start) indices.push(p - 1, p, k - 1, p, k, k - 1);
      }
    }
  }
  const offsets = [0, 0.52, 1.3, 2.1, 2.8, 3.55, 4, 4.46, 5.3, 6.6];
  plane(
    (z) => [
      range.west,
      ...[-4, -2.6, -2, -1, 0, 1, 2, 2.6, 4].map((dx) => street(z) + dx),
      ...offsets.map((dx) => shore(-1, z) - dx).reverse(),
    ],
    0,
    end,
  );
  plane((z) => [...offsets.map((dx) => shore(1, z) + dx), range.east], 0, end);
  plane(() => [range.west, range.east], end, range.south);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("pools", new T.Float32BufferAttribute(pools, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, map: paving(true) }));
  // Bake spill onto the paving once. The rain pass wraps this same material.
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.vertexShader =
      "attribute float pools; varying float spill;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n spill = pools;");
    shader.fragmentShader =
      "uniform float night; varying float spill;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.36,.086) * spill * night;",
      );
  };
  mesh.receiveShadow = true;
  return mesh;
}

function masonry(m: Joinery) {
  const rand = randomSource(7219);
  function wall(a: T.Vector3, b: T.Vector3) {
    const len = a.distanceTo(b);
    const edge = b.clone().sub(a).normalize();
    const normal = p(-edge.z, 0, edge.x);
    m.face(a, b, lift(b, -1.35), lift(a, -1.35), 0x4c443d, 0, "stone");
    for (let i = 0; i < 4; i++) {
      const cap = i === 3;
      const along = (t: number) => a.clone().addScaledVector(edge, t);
      for (let t = 0; t < len; ) {
        const end = Math.min(len, t + (0.65 + rand() * 0.61) * (cap ? 1.4 : 1));
        const color = cap ? crown : i === 0 ? 0x4b4f3f : blocks[Math.floor(rand() * blocks.length)];
        const offset = cap ? 0.085 : rand() * 0.041 + 0.013;
        const y = cap ? 0.009 : -0.22 - (2 - i) * 0.3;
        const u = lift(along(t), y).addScaledVector(normal, offset);
        const v = lift(along(end - 0.009), y).addScaledVector(normal, offset);
        const h = cap ? -0.218 : -0.29;
        m.face(u, v, lift(v, h), lift(u, h), color, 0, "stone");
        if (cap) {
          m.face(
            u,
            v,
            v.clone().addScaledVector(normal, -0.39),
            u.clone().addScaledVector(normal, -0.39),
            color,
            0,
            "stone",
          );
        }
        t = end;
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side > 0 ? range.east : range.west;
    const river = (z: number) => p(shore(side, z), quay, z);
    const edge = (z: number) => p(x, quay, z);
    if (side > 0) {
      wall(edge(0), river(0));
      wall(edge(range.south), edge(0));
    } else {
      wall(river(0), edge(0));
      wall(edge(0), edge(range.south));
    }
    for (let j = 1; j < banks.length; j++) {
      const a = river(banks[j - 1][0]),
        b = river(banks[j][0]);
      if (side > 0) wall(a, b);
      else wall(b, a);
      // Water-facing lighting recessed into the edge of the stone quay.
      const offset = p(-side * 0.086, -0.235, 0);
      const u = a.add(offset),
        v = b.add(offset);
      if (a.z < 94) {
        const count = Math.max(1, Math.round(a.distanceTo(b) / 3.15));
        for (let j = 0; j < count; j++) {
          const center = u.clone().lerp(v, (j + 0.5) / count);
          const q = center.clone().addScaledVector(v.clone().sub(u).normalize(), 0.175);
          m.face(center, q, lift(q, -0.069), lift(center, -0.069), 0x898379, 2.46, "stone");
        }
      } else m.face(u, v, lift(v, -0.033), lift(u, -0.033), 0x908478, 1.95, "stone");
    }
  }
  wall(p(shore(1, end), quay, end), p(shore(-1, end), quay, end));
  wall(p(range.west, quay, range.south), p(range.east, quay, range.south));
  for (const { side, z } of landings) {
    for (let i = 1; i <= 7; i++) {
      const y = quay - i * riser;
      const x = (v: number) => shore(side, v) - side * i * tread;
      const a = p(x(z - 1.6), y, z - 1.6),
        b = p(x(z + 1.6), y, z + 1.6);
      const shift = p(side * tread, 0, 0);
      const c = b.clone().add(shift),
        d = a.clone().add(shift);
      m.face(a, b, c, d, 0x504f48, 0, "stone");
      const slabs = i % 2 ? 3 : 2;
      for (let j = 0; j < slabs; j++) {
        const nosing = (t: number) => lift(a.clone().lerp(b, t), 0.016);
        const left = nosing(j / slabs + 0.003),
          right = nosing((j + 1) / slabs - 0.003);
        const color = i > 4 ? 0x64675c : slate[(i + j) % slate.length];
        m.face(left, right, right.clone().add(shift), left.clone().add(shift), color, 0, "stone");
        m.face(left, right, lift(right, -0.14), lift(left, -0.14), color, 0, "stone");
      }
      for (const [u, v] of [
        [b, c],
        [d, a],
      ])
        m.face(u, v, lift(v, -1), lift(u, -1), 0x786e5e, 0, "stone");
    }
    for (const end of [-1, 1]) {
      m.turn(
        p(shore(side, z + 1.47 * end) - side * 0.2, quay - 0.15, z + 1.47 * end),
        8,
        0x928774,
        [0, 0.14],
        [0.22, 0.12],
        [0.29, 0.085],
        [0.33, 0.125],
        [0.4, 0.125],
      );
    }
  }
}

// Project the voussoirs around the elliptic opening, leaving the centre open
// so the underside of the bridge and the water reflect each other.
function crossing(m: Joinery, bridge: Crossing) {
  const { z, rise, halfWidth: w, span, center } = bridge;
  const radius = 2.65;
  const crest = quay + rise - 0.45;
  const deck = (x: number, dz: number) => p(center + x, archHeight(x, bridge), z + dz);
  const arch = (t: number, dz: number, h = 0) =>
    p(center + (radius + h) * Math.sin(t), (crest + h) * Math.cos(t), z + dz);
  if (rise === 0) {
    for (const dz of [-w, w]) {
      const u = deck(-span, dz),
        v = deck(span, dz);
      m.face(u, v, lift(v, -0.29), lift(u, -0.29), 0x928774, 0, "stone");
    }
    m.face(
      lift(deck(-span, -w), -0.29),
      lift(deck(span, -w), -0.29),
      lift(deck(span, w), -0.29),
      lift(deck(-span, w), -0.29),
      0x4b4133,
    );
    for (const t of [-0.59, -0.2, 0.2, 0.59]) {
      for (const dz of [-w * 0.8, w * 0.8])
        m.turn(deck(t * span, dz), 4, 0x928774, [-1.3, 0.32], [-0.39, 0.32], [-0.29, 0.43]);
    }
  } else {
    const n = 35;
    for (let j = 0; j < n; j++) {
      const a = Math.PI * (j / n - 0.5);
      const b = a + Math.PI / n;
      m.face(arch(a, -w), arch(a, w), arch(b, w), arch(b, -w), 0x595144, 0, "stone");
      for (const s of [-1, 1]) {
        const dz = s * w;
        const u = arch(a, dz),
          v = arch(b, dz);
        m.face(u, v, deck(v.x - center, dz), deck(u.x - center, dz), 0x837d70, 0, "stone");
        const face = dz + s * 0.028;
        const h = j === (n - 1) / 2 ? 0.34 : 0.27;
        m.face(
          arch(a, face),
          arch(b - 0.002, face),
          arch(b - 0.002, face, h),
          arch(a, face, h),
          slate[j % slate.length],
          0,
          "stone",
        );
      }
    }
    for (const s of [-1, 1]) {
      for (const dz of [-w, w]) {
        const a = p(center + s * radius, -0.3, z + dz),
          b = p(center + s * span, -0.3, z + dz);
        m.face(a, b, deck(b.x - center, dz), deck(a.x - center, dz), 0x736858, 0, "stone");
        // Fit each masonry course between the round opening and the
        // parabolic deck. Set it just behind the radial arch stones.
        const edge = (y: number, t: number) => {
          const inner =
            (radius + 0.17) * Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / (crest + 0.17)) ** 2));
          const outer = span * Math.sqrt(Math.min(1, (rise + quay - y) / rise));
          return p(center + s * (inner + (outer - inner) * t), y, z + dz + Math.sign(dz) * 0.012);
        };
        for (let j = 0; j < 10; j++) {
          const y = 0.3 * j - 0.102,
            h = y + 0.289;
          const n = j % 2 ? 4 : 3;
          for (let i = 0; i < n; i++) {
            const l = (i + 0.013) / n,
              r = (i + 0.987) / n;
            m.face(
              edge(y, l),
              edge(y, r),
              edge(h, r),
              edge(h, l),
              slate[(i + 2 * j) % slate.length],
              0,
              "stone",
            );
          }
        }
      }
    }
  }
  for (let j = 0; j <= 36; j++) {
    const x = span * (j / 18 - 1);
    const end = x + span / 18;
    if (j < 36) {
      const color = slate[(j * 3) % slate.length];
      const step = (a: number, b: number, d: number) => deck(a, d).setY(archHeight((a + b) * 0.5, bridge));
      const a = step(x, end, -w),
        b = step(x, end, w);
      m.face(a, b, step(end, x, w), step(end, x, -w), color, 0, "stone");
      if (rise && j > 0)
        m.face(a, b, step(x, x - span / 18, w), step(x, x - span / 18, -w), 0x786f60, 0, "stone");
    }
    for (const dz of [w - 0.14, 0.14 - w]) {
      const base = deck(x, dz);
      if (rise ? j % 6 === 3 || j === 0 || j === 36 : j % 3 === 0) {
        m.turn(
          base,
          4,
          0xaca18d,
          [-0.07, 0.17],
          [0.13, 0.17],
          [0.16, 0.133],
          [0.78, 0.133],
          [0.82, 0.16],
          [0.87, 0.16],
          [0.98, 0.054],
        );
        if (rise && Math.abs(j - 18) === 3) {
          m.turn(
            base,
            8,
            0x867f6e,
            [0.86, 0.185],
            [0.94, 0.146],
            [1.08, 0.188],
            [1.2, 0.125],
            [1.27, 0.022],
          );
        }
      }
      if (j >= 36) continue;
      const next = deck(end, dz);
      if (rise > 0) {
        const skirt = (v: T.Vector3) => v.clone().setZ(z + Math.sign(dz) * (w + 0.042));
        const a = skirt(base),
          b = skirt(next);
        m.face(lift(a, -0.215), lift(b, -0.215), lift(b, 0.155), lift(a, 0.155), 0x999181, 0, "stone");
        m.face(
          lift(base, 0.14),
          lift(next, 0.14),
          lift(next, 0.68),
          lift(base, 0.68),
          0x908674,
          0,
          "stone",
        );
      }
      m.beam(lift(base, 0.055), lift(next, 0.055), 0.2, 0x918c7e);
      if (j % 3 === 0) {
        for (const h of [0.32, 0.71])
          m.beam(lift(base, h), lift(deck(x + span / 6, dz), h), h > 0.5 ? 0.134 : 0.078, crown);
      } else if (!rise) m.beam(lift(base, 0.34), lift(base, 0.71), 0.074, 0x99968a);
    }
  }
}

// Low timber fencing at the broad reach, stone posts and thinner rails
// upstream. Break the railing at the washing steps and at the cross streets.
function fence(m: Joinery) {
  for (const side of [-1, 1]) {
    for (let j = 1; j < banks.length; j++) {
      const a = banks[j - 1][0],
        b = banks[j][0];
      const cuts = [a, b];
      for (const { z } of [...bridges, ...landings.filter((p) => p.side === side)]) {
        for (const q of [z - 2.5, z + 2.5]) if (a < q && q < b) cuts.push(q);
      }
      cuts.sort((a, b) => a - b);
      for (let i = 1; i < cuts.length; i++) {
        const lo = cuts[i - 1],
          hi = cuts[i],
          mid = (lo + hi) / 2;
        if (
          hi - lo < 0.6 ||
          mid > 128 ||
          bridges.some((p) => Math.abs(p.z - mid) < 2.5) ||
          landings.some((p) => p.side === side && Math.abs(p.z - mid) < 2.5)
        )
          continue;
        const n = Math.ceil((hi - lo) / 2.25);
        const wood = mid < 56;
        const post = (z: number, h: number) => p(shore(side, z) + side * 0.08, quay + h, z);
        for (let k = 0; k <= n; k++) {
          const z = lo + (k * (hi - lo)) / n;
          if (!k && i === 1 && j > 1 && !bridges.some((p) => Math.abs(p.z - z) < 2.5)) continue;
          m.beam(post(z, 0), post(z, 0.86), 0.127, wood ? 0x69472e : 0x928774);
          m.beam(post(z, 0.826), post(z, 0.921), 0.152, wood ? 0x543320 : 0x928774);
        }
        for (const h of [0.2, 0.75]) m.beam(post(lo, h), post(hi, h), 0.072, 0x58391f);
        if (wood)
          for (let i = 1; i < n * 9; i++) {
            const z = lo + (i * (hi - lo)) / (n * 9);
            if (i % 9) m.beam(post(z, 0.22), post(z, 0.73), 0.046, 0x5b341f);
          }
      }
    }
  }
}
function plazaLights(m: Joinery, lamps: T.Vector3[]) {
  for (const dx of [-5, 5]) {
    for (let z = 2; z <= 39; z += 3) {
      const c = p(gate.x + dx, quay, z);
      lamps.push(c);
      m.turn(c, 8, 0xf7b353, [0, 0.06], [0.012, 0.06]);
    }
  }
}

// Low timber planters and life rings hang on the water side of the rail.
function railside(m: Joinery) {
  const rand = randomSource(2707);
  for (const [side, z] of [
    [1, 67],
    [-1, 82],
    [1, 109],
    [-1, 115],
    [1, 127],
  ]) {
    const at = (u: number, y: number, d: number) => p(shore(side, z + u) - side * d, quay + y, z + u);
    for (const d of [-0.075, 0.295]) m.beam(at(-1.26, 0.46, d), at(1.26, 0.46, d), 0.296, 0x66503b);
    for (const u of [-1.13, 1.13]) {
      m.beam(at(u, 0.06, -0.08), at(u, 0.52, -0.08), 0.17, 0x52412e);
      m.beam(at(u, 0.08, -0.12), at(u, 0.36, 0.36), 0.087, 0x483325);
    }
    for (let i = 0; i < 118; i++) {
      const x = (rand() - 0.5) * 2.35,
        d = rand() * 0.53 - 0.13;
      const base = at(x, 0.54, d),
        tip = at(x + rand() * 0.27 - 0.135, 0.69 + rand() * 0.223, d + rand() * 0.24 - 0.12);
      const root = base.clone().lerp(tip, 0.46);
      const wing = p((rand() - 0.5) * 0.146, 0.031, rand() * 0.142);
      m.face(
        base,
        root.clone().add(wing),
        tip,
        root.clone().sub(wing),
        [0x496137, 0x374c28, 0x7a8748, 0x5b702d][i % 4],
      );
    }
  }
  for (const { side, z } of landings.slice(2)) {
    const c = z - 3.16;
    const rim = (a: number) => {
      const v = c + 0.314 * Math.sin(a);
      return p(shore(side, v) - side * 0.067, quay + 0.458 + 0.314 * Math.cos(a), v);
    };
    for (let j = 0; j < 20; j++)
      m.pole(
        rim((j * Math.PI) / 10),
        rim(((j + 1) * Math.PI) / 10),
        0.062,
        j % 5 === 0 ? 0xe9e1cb : 0xb64b27,
        6,
      );
    const a = rim(0);
    m.beam(a, a.clone().add(p(side * 0.211, 0, 0)), 0.083, 0x766353);
  }
}

// The river berth at the hotel has an open working skiff, with exposed
// ribs and transverse seats. The mooring line ends at the head of the steps.
function washingBerth(m: Joinery, side: number, z: number) {
  const centre = z - 3.63;
  const x = shore(side, centre) - side * 2.98;
  const at = (t: number, u: number, y: number) => p(x + side * (u + 0.18 * t), y, centre + t);
  const rib = (t: number, s: number) => {
    const w = 0.686 - 0.065 * t * t;
    const height = 0.387 + 0.052 * t * t;
    return [at(t, s * w * 0.58, -0.14), at(t, s * w * 0.84, 0.074), at(t, s * w, height)];
  };
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 10; j++) {
      const t = -2.25 + j * 0.45;
      const a = rib(t, sign),
        b = rib(t + 0.45, sign);
      m.face(a[0], b[0], b[1], a[1], 0x524236);
      m.face(a[1], b[1], b[2], a[2], j % 3 ? 0x937756 : 0x897052);
      m.beam(a[2], b[2], 0.064, 0xbda080);
      if (j % 2 !== 0) m.beam(at(t, 0, 0.023), a[2], 0.068, 0xa08a6b);
    }
    const l = rib(sign * 2.25, -1),
      r = rib(sign * 2.25, 1);
    m.face(l[0], r[0], r[2], l[2], 0x7f5d42);
    m.beam(l[2], r[2], 0.062, 0xbea17c);
  }
  for (let j = 0; j < 4; j++) {
    const x = j * 0.18 - 0.36;
    m.face(
      at(-1.85, x, 0.038),
      at(1.85, x, 0.038),
      at(1.85, x + 0.171, 0.038),
      at(-1.85, x + 0.171, 0.038),
      0x70543b,
    );
  }
  for (const t of [-1.39, 0.31, 1.56]) {
    const w = 0.61 - 0.062 * t * t;
    for (const d of [0, 0.124]) m.beam(at(t + d, -w, 0.28), at(t + d, w, 0.28), 0.116, 0xb1946e);
  }
  m.pole(at(-1.78, -0.21, 0.38), at(1.48, 0.28, 0.365), 0.037, 0xb89064, 6);
  const bollard = p(shore(side, z - 1.47) - side * 0.2, quay + 0.133, z - 1.47);
  const bend = at(2.28, 1.09, 0.444);
  m.pole(at(2.25, 0, 0.66), bend, 0.022, 0xb1a68c, 5);
  m.pole(bend, bollard, 0.022, 0xb1a68c, 5);
}

export function waterfront(night: { value: number }, lamps: T.Vector3[]) {
  const m = new Joinery(night, (_, color) => (color === 0xf7b353 ? 1.18 : 0));
  masonry(m);
  for (const { side, z } of landings.slice(0, 3)) washingBerth(m, side, z);
  for (const { side, z, scale } of gardens) {
    const edge = (u: number, d: number) => {
      const v = z + 2.3 * scale * u;
      return p(shore(side, v) - side * d, quay + 0.012, v);
    };
    const corners = [edge(-1, -0.2), edge(-1, 2.14), edge(1, 2.14), edge(1, -0.2)] as const;
    m.face(...corners, 0x5c5135, 0, "stone");
    for (let i = 0; i < 3; i++) {
      const a = corners[i],
        b = corners[i + 1];
      m.face(a, b, lift(b, -1.35), lift(a, -1.35), 0x806a5b, 0, "stone");
      m.beam(a, b, 0.17, 0x928774);
    }
  }
  fence(m);
  railside(m);
  plazaLights(m, lamps);
  for (const bridge of bridges) crossing(m, bridge);
  const walls = m.mesh(true, (_x, y) => 0.52 + 0.48 * T.MathUtils.smoothstep(y, -0.12, quay));
  return new T.Group().add(pavingStones(night, lamps), walls);
}
