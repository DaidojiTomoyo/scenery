import * as T from "three";
import { nextSeed } from "@/shared/random";

const tau = Math.PI * 2;

export type LotusPlant = {
  x: number;
  y: number;
  z: number;
  r: number;
  seed: number;
  type: "leaf" | "pod" | "bud" | "flower";
  cultivar: number;
  detailed: boolean;
};
type Pond = { plants: LotusPlant[]; level: 0 | 1 | 2 };
export type ShoreBed = {
  cx: number;
  cz: number;
  extent: number;
  count: number;
  flowers: number;
  bankX: number;
};

export function createLotusGeometry(site: ShoreBed | Pond) {
  const pond = "plants" in site;
  const far = pond && site.level === 2;
  const reduced = pond && site.level !== 0;
  let seed = pond ? 0 : Math.round(995 * site.cz);
  const rand = () => (seed = nextSeed(seed)) / 4294967296;
  const xyz: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const shadows: number[] = [],
    shade: number[] = [],
    shadowIndex: number[] = [];

  function contact(x: number, z: number, radius: number, height: number) {
    // Bake all contact shadows together on the pond's single distant pass.
    if (pond && !far) return;
    const start = shadows.length / 3;
    const alpha = height < 0.1 ? 0.55 : Math.max(0.11, 0.32 * (1 - height));
    shadows.push(x, 0.008, z);
    shade.push(1, 1, 1, alpha);
    const width = radius * (height < 0.1 ? 1.24 : 1.65);
    const sides = pond ? 7 : 10;
    for (let i = 0; i < sides; i++) {
      const t = (i * tau) / sides;
      shadows.push(x + width * Math.cos(t), 0.008, z - width * Math.sin(t));
      shade.push(1, 1, 1, 0);
      shadowIndex.push(start, start + i + 1, start + ((i + 1) % sides) + 1);
    }
  }
  function point(x: number, y: number, z: number, color: T.Color, u = 0, v = 0) {
    xyz.push(x, y, z);
    colors.push(color.r, color.g, color.b);
    uvs.push(u, v);
    return xyz.length / 3 - 1;
  }

  // Connect consecutive rings, or adjacent rows of an open petal.
  function stitch(a: number, b: number, n: number, open = false) {
    for (let i = 0; i < (open ? n - 1 : n); i++) {
      const j = (i + 1) % n;
      indices.push(a + i, b + i, b + j, a + i, b + j, a + j);
    }
  }

  function ring(x: number, y: number, z: number, r: number, n: number, tint: number) {
    const start = xyz.length / 3;
    const color = new T.Color(tint);
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      point(x + r * Math.cos(a), y, z - r * Math.sin(a), color);
    }
    return start;
  }

  function stalk(x: number, y: number, z: number) {
    const dx = (rand() - 0.5) * y * 0.47,
      dz = (rand() - 0.5) * y * 0.47;
    if (reduced) {
      const root = ring(x + dx, -0.04, z + dz, 0.013, 3, 0x274422);
      stitch(root, ring(x, y, z, 0.01, 3, 0x809c48), 3);
      return;
    }
    const root = ring(x + dx, -0.04, z + dz, 0.011, 5, 0x203c24);
    const mid = ring(x + dx * 0.64, y * 0.6, z + dz * 0.55, 0.009, 5, 0x627f48);
    stitch(root, mid, 5);
    stitch(mid, ring(x, y, z, 0.008, 5, 0x90a84a), 5);
  }

  function leaf(x: number, y: number, z: number, radius: number, detailed = false) {
    const floating = y < 0.1;
    if (!floating) stalk(x, y, z);
    contact(x, z, radius, y);
    const close = detailed && !reduced;
    const n = far ? 8 : reduced ? 10 : pond && !close ? (floating ? 16 : 21) : floating ? 21 : 30;
    const phase = tau * rand(),
      tilt = floating ? 0.014 : 0.09 + rand() * 0.49;
    const hue = pond
      ? new T.Color(0x145745).lerp(new T.Color(0x8db14d), rand() * (floating ? 0.64 : 0.96))
      : new T.Color(0x296454).lerp(new T.Color(0x94b44e), rand() * 0.91);
    const center = point(x, y, z, hue.clone().multiplyScalar(0.76), 0.5, 0.5);
    const cup = floating ? 0.012 : 0.13 + 0.1 * Math.cos(phase * 2);
    const crease = 0.16 + 0.13 * Math.sin(phase);
    const light = 0.72 + Math.min(y * 0.79, 0.44);
    const col = new T.Color();
    // Different orientations for each leaf; keep its veins aligned to the folds.
    const segments = Array.from({ length: n }, (_, i) => {
      const a = (i * tau) / n;
      const ripple =
        Math.sin(3 * a + phase) * 0.47 +
        Math.cos(5 * a - phase) * 0.29 +
        Math.sin(7 * a + phase * 3) * 0.16 +
        0.08 * Math.sin(11 * a);
      const curl = Math.max(0, Math.cos(a - phase * 2)) ** 14;
      const r = radius * (1 + 0.085 * ripple + 0.09 * Math.sin(2 * a) - crease * curl);
      return {
        r,
        ripple,
        curl,
        c: Math.cos(a + phase),
        s: Math.sin(a + phase),
        u: 0.46 * Math.cos(a),
        v: 0.46 * Math.sin(a),
      };
    });
    let prev = 0;
    // Flat floating leaves need fewer radial rows than the cupped aerial leaves.
    const rows = far || (reduced && floating) ? [1] : pond && !close ? [0.66, 1] : [0.27, 0.74, 1];
    for (const t of rows) {
      const start = xyz.length / 3;
      for (let i = 0; i < n; i++) {
        const { r, ripple, curl, c, s, u, v } = segments[i];
        const lift = cup * (1.95 - t) + tilt * (c * Math.cos(phase) + s * Math.sin(phase));
        const dy = r * t * (lift + t ** 3 * (ripple + curl) * (floating ? 0.044 : 0.235));
        col.copy(hue).multiplyScalar(light * (0.89 + t * 0.24 + 0.19 * ripple - 0.14 * curl));
        point(x + r * t * c, Math.max(0.012, y + dy), z - r * t * s, col, 0.5 + t * u, 0.5 - t * v);
        if (!prev) indices.push(center, start + i, start + ((i + 1) % n));
      }
      if (prev) stitch(prev, start, n);
      prev = start;
    }
  }

  function seedHead(x: number, y: number, z: number, mature: boolean) {
    const r = mature ? 0.058 : 0.029;
    const count = reduced ? 6 : 12;
    const stem = ring(x, y, z, 0.009, count, 0x869442);
    const lip = ring(x, y + r * 1.33, z, r, count, mature ? 0xa5b84e : 0xffbd24);
    stitch(stem, lip, count);
    const center = point(x, y + r * 1.51, z, new T.Color(mature ? 0x838c31 : 0xffdc44));
    for (let i = 0; i < count; i++) {
      indices.push(center, lip + i, lip + ((i + 1) % count));
      if (reduced) continue;
      const a = (tau * i) / 12;
      const d = mature ? (i % 2 ? 0.32 : 0.72) : 1.45;
      const sx = x + r * d * Math.cos(a),
        sz = z + r * d * Math.sin(a);
      const base = ring(sx, y + r * (mature ? 1.33 : 0.64), sz, r * 0.18, 4, mature ? 0x51571b : 0xed8a14);
      const tip = point(sx, y + r * (mature ? 1.55 : 1.81), sz, new T.Color(mature ? 0x737527 : 0xffe651));
      for (let j = 0; j < 4; j++) indices.push(base + j, base + ((j + 1) % 4), tip);
    }
  }

  function blossom(x: number, y: number, z: number, bud: boolean, cultivar = 0, detailed = false) {
    const size = 0.137 + rand() * 0.066;
    const base = new T.Color(bud ? 0x9aaf4b : 0xffdb9a);
    const middle = new T.Color(bud ? 0xf599a6 : 0xffebdf);
    const tip = new T.Color(0xdc3762).lerp(new T.Color(0xffb2ba), rand() * 0.74);
    if (cultivar === 1) {
      middle.set(bud ? 0xe56383 : 0xffa5bc);
      tip.lerp(new T.Color(0xb5094a), 0.78);
    } else if (cultivar === 2) {
      middle.set(bud ? 0xe6d7b4 : 0xfffbec);
      tip.set(0xe8f9ff);
    }
    const turn = tau * rand();
    const tint = new T.Color();
    const opening = 0.96 + 0.32 * Math.cos(turn);
    const layers = bud ? [reduced ? 4 : 6] : far ? [6] : reduced ? [7, 4] : [7, 6, 4];
    // Near the walkways use an odd number of cross sections to retain the
    // petal's central fold and round the shoulders on either side of the tip.
    const close = detailed && !reduced;
    const cols = far ? 2 : reduced ? 3 : close ? 5 : bud || pond ? 4 : 5;
    const rows = reduced ? 2 : close ? 6 : pond ? 4 : 5;
    layers.forEach((petals, layer) => {
      for (let i = 0; i < petals; i++) {
        const angle = turn + (tau * (i + rand() * 0.17)) / petals + layer * 0.54;
        const c = Math.cos(angle),
          s = Math.sin(angle);
        const rise = bud ? 1.16 : 0.24 + 0.28 * layer + rand() * 0.42;
        const scale = size * (0.91 + 0.14 * rand());
        let prev = 0;
        for (let row = 0; row <= rows; row++) {
          const t = row / rows;
          const start = xyz.length / 3;
          const curve = Math.sin(t * Math.PI);
          for (let k = 0; k < cols; k++) {
            const f = (k * 2) / (cols - 1) - 1;
            const breadth = f * (0.01 + curve ** (close ? 0.56 : 0.68)) * (bud ? 0.21 : 0.43 - layer * 0.05);
            const d = bud
              ? 0.02 + 0.27 * curve
              : opening * (t * (1 - layer * 0.29) + (0.15 + layer * 0.045 - 0.075 * f * f) * curve);
            const curl = bud ? 0 : t ** 4 * (0.17 - 0.08 * layer);
            const lift = rise * t + (0.16 * f * f - 0.074) * curve + t * 0.14 * Math.cos(turn + angle) - curl;
            tint
              .copy(base)
              .lerp(middle, Math.min(t * 2.8, 1))
              .lerp(tip, t ** 2.85)
              .multiplyScalar(0.5 + t * 0.82 + 0.16 * f * f - 0.06 * layer);
            point(
              x + scale * (d * c - breadth * s),
              y + scale * lift,
              z + scale * (d * s + breadth * c),
              tint,
              -1 - t,
              f,
            );
          }
          if (row > 0) stitch(prev, start, cols, true);
          prev = start;
        }
      }
    });
    if (!bud && !far) seedHead(x, y, z, false);
  }

  // Sample flowering stems and leaves separately. Overlap at different heights
  // lets sunlight through to the floating leaves without coincident surfaces.
  function distribute({ cx, cz, extent, bankX }: ShoreBed, total: number, flowering: boolean) {
    const used: { x: number; y: number; z: number; r: number }[] = [];
    for (let attempt = 0; attempt < total * 20 && used.length < total; attempt++) {
      const a = tau * rand(),
        d = Math.sqrt(rand()) * extent;
      const x = cx + d * Math.cos(a),
        z = cz + d * Math.sin(a);
      const r = flowering ? 0.4 : 0.22 + rand() * 0.28;
      if (x + r * 1.1 > bankX) continue;
      const y = flowering
        ? 0.54 + rand() * 0.58
        : rand() < 0.37
          ? 0.021 + rand() * 0.027
          : 0.19 + rand() * 0.46;
      if (
        used.some(
          (p) =>
            Math.abs(y - p.y) < (flowering ? 1 : 0.31) &&
            (x - p.x) ** 2 + (z - p.z) ** 2 < ((p.r + r) * 0.83) ** 2,
        )
      )
        continue;
      used.push({ x, y, z, r });
      if (!flowering) leaf(x, y, z, r);
      else {
        stalk(x, y, z);
        if (used.length % 7 === 0) seedHead(x, y, z, true);
        else blossom(x, y, z, used.length % 3 === 0);
      }
    }
  }
  if (pond) {
    for (const p of site.plants) {
      // Reset per plant so the same stem bends and leaf angles survive all LODs.
      seed = p.seed;
      const { x, y, z } = p;
      if (p.type === "leaf") leaf(x, y, z, p.r, p.detailed);
      else {
        stalk(x, y, z);
        contact(x, z, p.r * 0.75, y);
        if (p.type === "pod") seedHead(x, y, z, true);
        else blossom(x, y, z, p.type === "bud", p.cultivar, p.detailed);
      }
    }
  } else {
    distribute(site, site.count, false);
    distribute(site, site.flowers, true);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const shadow = new T.BufferGeometry();
  shadow.setAttribute("position", new T.Float32BufferAttribute(shadows, 3));
  shadow.setAttribute("color", new T.Float32BufferAttribute(shade, 4));
  shadow.setIndex(shadowIndex);
  return { geo, shadow };
}

export function createLotusMaterials(clock: { value: number }, leafMap: T.Texture) {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    map: leafMap,
    side: T.DoubleSide,
    shininess: 37,
    specular: 0x242d28,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lakeTime = clock;
    shader.vertexShader =
      "uniform float lakeTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float wind = sin(1.6*lakeTime + dot(position.xz,vec2(.58,.34)));
        float flex = max(position.y,0.);
        transformed.xz += vec2(.034,.019) * flex * flex * wind;
        transformed.y += .008 * sin(lakeTime*2.2 + position.x*3. + position.z);
      `,
      );
    // Positive U covers the leaf, negative U marks petal rows. Stems and
    // seed heads use (0,0), keeping all three surfaces in one draw call.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `if (vMapUv.x > .001) {
        vec3 pigment = texture2D(map,vMapUv).rgb;
        vec3 veins = (pigment - vec3(.42,.65,.36))*2.65;
        diffuseColor.rgb *= clamp(veins + vec3(.71,.76,.77),.27,1.68);
      } else if (vMapUv.x < -.5) {
        float row = -vMapUv.x - 1.;
        float fiber = sin(vMapUv.y*49.+sin(3.*row+vMapUv.y*9.));
        diffuseColor.gb *= 1. - (.08+.07*fiber)*row;
      }`,
    );
    // Thin petals and leaf blades transmit warm light when viewed against the sun.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#if NUM_DIR_LIGHTS > 0
        vec3 light = directionalLights[0].direction;
        float backlight = max(0.,dot(-normalize(vViewPosition),light));
        float petal = smoothstep(.15,.58,diffuseColor.r);
        float transmission = mix(.13,.26,petal) * (.32+backlight*backlight);
        totalEmissiveRadiance += transmission * diffuseColor.rgb * directionalLights[0].color * .39;
      #endif`,
    );
  };
  const waterShade = new T.MeshBasicMaterial({
    color: 0x0b2c21,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
  });
  return { plants: material, shadow: waterShade };
}

export type LotusMaterials = ReturnType<typeof createLotusMaterials>;
