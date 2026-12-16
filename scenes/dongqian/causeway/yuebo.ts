import * as T from "three";
import { Joinery, lift, point } from "@/models/joinery";
import { halls } from "../config/yuebo";

// Front doors and the lake-facing gable follow photographs 27, 32 and 33 in
// https://www.meipian.cn/54g3gdg3. Heights and the hidden sides are estimates.
type Night = { value: number };
const plaster = 0xe2decf,
  limestone = 0xb9b3a6,
  black = 0x29282a;
const lacquer = 0x392c27,
  timber = 0x583727,
  copper = 0xb48041;
const tile = 0x53514b,
  edge = 0x777166,
  blind = 0xb3b1a4;
const shade = 0x332e27,
  light = 0xf3cd89;
const sides = [-1, 1];

function hall(m: Joinery, panes: Joinery, water: boolean) {
  const site = halls[water ? 1 : 0];
  const w = (water ? site.depth : site.width) / 2,
    d = (water ? site.width : site.depth) / 2;
  // Both halls are drawn facing local +Z. Rotate the longer lakeside hall
  // into the north/south direction so its left gable looks over the pond.
  const p = (x: number, y: number, z: number) =>
    water ? point(site.u + z, y, site.v - x) : point(site.u - x, y, site.v - z);
  const slab = (u: number, v: number, lo: number, hi: number, color: number, threshold = false) => {
    for (const s of sides) {
      if (threshold && s === 1 && !water) {
        for (const k of sides)
          m.face(
            p(k * 1.787, lo, v),
            p(k * u, lo, v),
            p(k * u, hi, v),
            p(k * 1.787, hi, v),
            color,
            undefined,
            "stone",
          );
      } else
        m.face(
          p(-u, lo, v * s),
          p(u, lo, v * s),
          p(u, hi, v * s),
          p(-u, hi, v * s),
          color,
          undefined,
          "stone",
        );
      m.face(p(u * s, lo, -v), p(u * s, lo, v), p(u * s, hi, v), p(u * s, hi, -v), color, undefined, "stone");
    }
    if (!threshold || water)
      m.face(p(-u, hi, -v), p(u, hi, -v), p(u, hi, v), p(-u, hi, v), color, undefined, "stone");
  };

  // Two eaves, each flaring out from a narrower rectangle. On the upper
  // tier the inner edge meets the white gable below a separate pitched roof.
  function eaves(top: boolean, u: number, v: number, y: number) {
    const alongX = top ? 1.484 : w - u + 0.867,
      alongZ = top ? 1.484 : d - v + 0.867;
    const eave = y - (top ? 0.887 : 1.193);
    const flare = top ? 1.263 : 0.967;
    for (const side of [true, false])
      for (const s of sides) {
        const width = side ? v : u;
        const lip = side ? alongZ : alongX,
          projection = side ? alongX : alongZ;
        const count = Math.ceil(((width + lip) * 2) / 0.291);
        const at = (k: number, t: number, offset = 0) => {
          const f = k * (width + lip * t),
            g = s * ((side ? u : v) + projection * t);
          const h = eave + (y - eave) * (1 - t) ** 1.41 + flare * k ** 8 * t ** 3 + offset;
          return side ? p(g, h, f) : p(f, h, g);
        };
        for (let i = 0; i < count; i++) {
          const a = (2 * i) / count - 1,
            b = (2 * (i + 1)) / count - 1;
          const color = [tile, 0x595851, 0x494b47, 0x616057][i % 4];
          const mid = (a + b) * 0.5;
          // Raised tile courses and the exposed timber underside share the
          // same camber, including the four high corners.
          for (let row = 0; row < 2; row++) {
            const t = row / 2,
              f = (row + 1) / 2;
            m.face(at(a, t), at(a, f), at(mid, f, 0.063), at(mid, t, 0.063), color, undefined, "tile");
            m.face(at(mid, t, 0.063), at(mid, f, 0.063), at(b, f), at(b, t), edge, undefined, "tile");
            m.face(at(a, t, -0.154), at(a, f, -0.154), at(b, f, -0.154), at(b, t, -0.154), lacquer);
          }
          const end = at(mid, 1, -0.189);
          m.face(at(a, 1), at(b, 1), at(b, 1, -0.149), at(a, 1, -0.149), black);
          end.add(p(side ? 0.014 * s : 0, 0, side ? 0 : 0.014 * s)).sub(p(0, 0, 0));
          const drip = at(a, 1, -0.042);
          m.face(drip, at(b, 1, -0.042), end, drip, edge);
          if (i % 4 === 0) m.beam(at(mid, 0.05, -0.184), at(mid, 1, -0.173), 0.093, timber);
        }
        if (side) continue;
        for (const k of sides) {
          for (let i = 0; i < 6; i++) m.beam(at(k, i / 6, 0.077), at(k, (i + 1) / 6, 0.077), 0.181, edge);
          const end = at(k, 1, 0.086);
          m.pole(
            end,
            end
              .clone()
              .add(p(0.103 * k, 0.276, 0.103 * s))
              .sub(p(0, 0, 0)),
            0.105,
            tile,
            7,
            0.024,
          );
        }
      }
  }

  const upperW = w - (water ? 1.89 : 1.697),
    upperD = d - (water ? 2.214 : 1.346);
  const lowerH = water ? 3.95 : 4.043,
    upperH = 7.256;
  const cap = upperH + 0.864,
    peak = cap + upperD * 0.446;
  slab(w - 0.218, d - 0.218, -0.115, 0.174, limestone);
  slab(w - 0.333, d - 0.333, 0.174, 0.658, plaster, true);
  slab(w - 0.282, d - 0.282, 0.647, 0.724, black, true);
  slab(w - 0.332, d - 0.332, lowerH - 0.414, lowerH + 0.237, lacquer);
  slab(upperW, upperD, lowerH - 0.315, lowerH + 1.275, limestone);
  slab(upperW + 0.115, upperD + 0.115, lowerH + 1.084, lowerH + 1.192, black);
  slab(upperW + 0.106, upperD + 0.106, lowerH + 1.311, lowerH + 1.454, lacquer);
  slab(upperW + 0.122, upperD + 0.122, upperH - 0.272, upperH - 0.079, lacquer);
  slab(upperW, upperD, upperH - 0.105, cap, plaster);
  eaves(false, upperW, upperD, lowerH + 1.192);
  eaves(true, upperW, upperD, cap);
  for (const s of sides) {
    const apex = p(s * upperW, peak, 0);
    const left = p(s * upperW, cap, -upperD),
      right = p(s * upperW, cap, upperD);
    m.face(apex, left, right, apex, plaster, undefined, "stone");
    m.beam(apex, left, 0.198, edge);
    m.beam(apex, right, 0.198, edge);
    m.beam(left, right, 0.123, edge);
    // Low-relief foliage in the triangular white plaster tympanum.
    const ornament = (x: number, y: number) => p(s * (upperW + 0.045), cap + y, x);
    const scale = (peak - cap) * 0.409;
    for (const sign of sides) {
      const turn = (i: number) => {
        const a = i * 0.477,
          r = scale * (1 - i / 17) * 0.515;
        return ornament(sign * (scale * 0.715 + r * Math.cos(a)), scale * 0.69 + r * Math.sin(a));
      };
      for (let i = 0; i < 15; i++) m.beam(turn(i), turn(i + 1), 0.077, tile);
      for (let i = 0; i < 4; i++) {
        const y = scale * (1.079 + i * 0.114);
        m.pole(
          ornament(0, y),
          ornament(sign * scale * (0.927 - i * 0.204), y - 0.165),
          0.069,
          tile,
          5,
          0.026,
        );
      }
    }
    const n = Math.ceil((upperW * 2) / 0.256);
    for (let i = 0; i < n; i++) {
      const a = upperW * ((2 * i) / n - 1),
        b = upperW * ((2 * (i + 1)) / n - 1);
      const ridge = (x: number, y: number) => p(x, peak + y, 0);
      const base = (x: number, y: number) => p(x, cap + y, s * upperD);
      const mid = (a + b) * 0.5;
      m.face(ridge(a, 0), ridge(mid, 0.052), base(mid, 0.052), base(a, 0), tile, undefined, "tile");
      m.face(ridge(mid, 0.052), ridge(b, 0), base(b, 0), base(mid, 0.052), edge, undefined, "tile");
    }
  }
  m.beam(p(-upperW, peak + 0.053, 0), p(upperW, peak + 0.053, 0), 0.236, tile);

  function facade(side: boolean, sign: number, up: boolean) {
    const u = up ? upperW : w - 0.415,
      v = up ? upperD : d - 0.415;
    const width = side ? v : u;
    const lo = up ? lowerH + 1.413 : 0.694,
      hi = up ? upperH - 0.168 : lowerH - 0.287;
    const q = (x: number, h: number, offset = 0) =>
      side ? p(sign * (u + offset), h, x) : p(x, h, sign * (v + offset));
    const front = !water && !side && sign === 1 && !up;
    const bays = side ? (water ? 5 : 3) : 7;
    const at = (i: number) => width * ((2 * i) / bays - 1);
    for (let i = 0; i <= bays; i++) {
      const x = at(i);
      m.beam(q(x, lo), q(x, hi), up ? 0.122 : 0.215, black);
      if (!up) {
        m.pole(q(x, 0.244, 0.1), q(x, hi, 0.1), 0.107, lacquer, 8);
        m.pole(q(x, 0.254, 0.1), q(x, 0.71, 0.1), 0.128, black, 8);
      }
      if (i === bays) continue;
      const a = x + 0.051,
        b = at(i + 1) - 0.051;
      const door = front && i === 3;
      const sill = door ? 0.183 : lo;
      const clear = door ? hi - 0.682 : hi;
      const count = door ? 4 : up ? 4 : 2;
      const span = (b - a) / count;
      const opaque = water && side && sign === -1 && !up && i === bays - 1;
      const backing = up ? blind : shade;
      for (const x of [a, b]) m.face(q(x, sill), q(x, sill, -0.893), q(x, hi, -0.893), q(x, hi), lacquer);
      // A recessed lining keeps sight lines inside the closed building.
      m.face(q(a, sill, -0.893), q(b, sill, -0.893), q(b, hi, -0.893), q(a, hi, -0.893), backing);
      m.face(q(a, hi), q(b, hi), q(b, hi, -0.893), q(a, hi, -0.893), lacquer);
      m.face(q(a, sill), q(b, sill), q(b, sill, -0.893), q(a, sill, -0.893), timber);
      if (opaque) {
        m.face(q(a, sill), q(b, sill), q(b, hi), q(a, hi), plaster, undefined, "stone");
        continue;
      }
      panes.face(q(a, sill), q(b, sill), q(b, clear), q(a, clear), 0xaebbc0);
      for (let j = 1; j < count; j++)
        m.beam(
          q(a + j * span, sill, 0.024),
          q(a + j * span, clear, 0.024),
          door ? 0.126 : up ? 0.078 : 0.059,
          black,
        );
      for (const h of [sill, clear]) m.beam(q(a, h, 0.037), q(b, h, 0.037), 0.109, black);
      if (door) {
        m.face(q(a, clear), q(b, clear), q(b, hi), q(a, hi), black);
        for (const s of sides) {
          const start = q(s * 0.129, 0.955, 0.129);
          m.pole(start, lift(start, 0.752), 0.023, copper, 6);
          for (const h of [0.953, 1.694]) m.beam(q(s * 0.129, h), q(s * 0.129, h, 0.134), 0.029, copper);
        }
        continue;
      }
      if (up) {
        for (const h of [sill + 0.117, clear - 0.117]) m.beam(q(a, h, 0.031), q(b, h, 0.031), 0.026, lacquer);
        continue;
      }
      // Curtains and book spines sit behind the glazing, giving the
      // reflections some parallax at walking distance.
      if (i % 3 === 1) {
        for (let j = 0; j < 11; j++) {
          const x = a + ((b - a) * j) / 11,
            y = a + ((b - a) * (j + 1)) / 11;
          m.face(
            q(x, sill, -0.234),
            q(y, sill, -0.23),
            q(y, hi, -0.23),
            q(x, hi, -0.234),
            j % 2 ? 0xada38c : 0x777666,
          );
        }
      } else {
        for (let j = 0; j < 4; j++) {
          const h = lo + 0.16 + j * 0.533;
          m.beam(q(a, h, -0.454), q(b, h, -0.454), 0.068, timber);
          for (let k = 0; k < 16; k++) {
            const x = a + ((b - a) * k) / 16,
              y = x + (b - a) * 0.059;
            const size = 0.293 + 0.027 * ((k * 7 + j) % 6);
            const spine = [0x746150, 0x847969, 0x514637, 0x394d44, 0xa38661][(k + j * 7 + i) % 5];
            m.face(q(x, h, -0.481), q(y, h, -0.481), q(y, h + size, -0.481), q(x, h + size, -0.481), spine);
          }
        }
      }
      m.beam(q(a + 0.29, hi - 0.096, -0.125), q(b - 0.29, hi - 0.096, -0.125), 0.041, light);
    }
  }
  for (const s of sides)
    for (const side of [false, true]) for (const up of [false, true]) facade(side, s, up);
}

function plaque() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#322923";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = "#ab8653";
  ctx.lineWidth = 4;
  ctx.strokeRect(11, 10, 1002, 236);
  ctx.fillStyle = "#e5bc74";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'bold 192px "Kaiti SC",STKaiti,KaiTi,serif';
  [..."樓書波月"].forEach((letter, i) => ctx.fillText(letter, 161 + 234 * i, 139));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const name = new T.Mesh(new T.PlaneGeometry(2.708, 0.671), new T.MeshLambertMaterial({ map }));
  const front = halls[0];
  name.position.set(front.u, 3.417, front.v - front.depth / 2 + 0.184);
  name.rotation.y = Math.PI;
  return name;
}

export function createYuebo(night: Night): T.Group {
  const m = new Joinery(night, (_p, c) =>
    c === light ? 1.61 : c === blind ? 0.224 : c === shade ? 0.057 : 0,
  );
  const panes = new Joinery();
  hall(m, panes, false);
  hall(m, panes, true);
  const frame = m.mesh(true, (_x, y) => Math.min(1, 0.68 + Math.max(y, 0) * 0.501));
  const glass = panes.mesh(false);
  glass.castShadow = glass.receiveShadow = false;
  glass.material.transparent = true;
  glass.material.depthWrite = false;
  glass.material.forceSinglePass = true;
  glass.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      float sky=smoothstep(-.08,.48,transformDirectionByInverseViewMatrix(ray,viewMatrix).y);
      float fresnel=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      outgoingLight=mix(vec3(.053,.087,.077),vec3(.476,.631,.741),sky)*(1.-.857*night);
      diffuseColor.a=clamp(.47+.232*sky+.273*fresnel-.183*night,.28,.91);
      #include <opaque_fragment>
    `,
      );
  };
  return new T.Group().add(frame, glass, plaque());
}
