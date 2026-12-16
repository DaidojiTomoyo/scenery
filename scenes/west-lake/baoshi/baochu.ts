import { randomSource } from "@/shared/random";
import * as T from "three";

const turn = Math.PI / 4;
const tangent = Math.tan(turn / 2);
const corner = Math.cos(turn / 2);
const stone = 0xb0a998;
const tile = 0x9e9589;
const iron = 0x675e52;

// One tile covers 2.72 by 2.2 metres. Red is the bump height, green the
// mineral grain of cut stone, blue the fired bricks, alpha the iron stains.
function masonry() {
  const n = 512;
  const pixels = new Uint8ClampedArray(n * n * 4);
  const noise = new Float32Array(n * n);
  const random = randomSource(1933);
  for (let cells = 4; cells <= 256; cells *= 2) {
    const lattice = Float32Array.from({ length: cells * cells }, () => random() - 0.5);
    const at = (x: number, y: number) => lattice[(y % cells) * cells + (x % cells)];
    for (let y = 0; y < n; y++) {
      const v = (y * cells) / n,
        j = Math.floor(v);
      for (let x = 0; x < n; x++) {
        const u = (x * cells) / n,
          i = Math.floor(u);
        const a = T.MathUtils.lerp(at(i, j), at(i + 1, j), u - i);
        const b = T.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), u - i);
        noise[y * n + x] += T.MathUtils.lerp(a, b, v - j) * (cells < 16 ? 1 : 0.56);
      }
    }
  }
  const bricks = Array.from({ length: 8 * 22 }, () => [random(), random()]);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const k = y * n + x;
      const age = noise[k];
      const fleck = random() - 0.5;
      const v = (y / n) * 22 + 22 + 0.074 * age + 0.017 * fleck;
      const row = Math.floor(v);
      const u = (x / n) * 8 + 8 + (row % 2) * 0.5 + 0.036 * noise[(k + 2501) % noise.length];
      const [tone, rust] = bricks[(row % 22) * 8 + (Math.floor(u) % 8)];
      const dx = Math.abs(u - Math.round(u)) * 340,
        dy = Math.abs(v - Math.round(v)) * 100;
      const joint = Math.min(dx, dy) - Math.max(-age, 0) * 3.4 - 1.7 * fleck;
      const lip = T.MathUtils.smoothstep(joint, 1, 8);
      const grit = 37 * age + fleck * 39 + (random() < 0.017 ? -67 : 0);
      const brick = 174 + 62 * tone + grit + 15 * Math.sin(u * 1.57 + v * 0.85);
      pixels[k * 4] = 39 + 156 * lip + 0.52 * grit;
      pixels[k * 4 + 1] = 207 + grit;
      pixels[k * 4 + 2] = T.MathUtils.lerp(102 + 0.68 * grit, brick, lip) + (joint > 6 && joint < 9 ? 29 : 0);
      pixels[k * 4 + 3] = 87 + 128 * rust - 56 * age;
    }
  }
  const map = new T.DataTexture(new Uint8Array(pixels.buffer), n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = map.needsUpdate = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  return map;
}

type Profile = [height: number, radius: number, shade?: number];
type Point = T.Vector3;

// Draw walls in coordinates local to each of the eight faces. Horizontal
// dimensions on these faces are apothems, not distances to the corners.
function frame(angle: number) {
  const s = Math.sin(angle),
    c = Math.cos(angle);
  return (x: number, y: number, z: number) => new T.Vector3(c * x + s * z, y, c * z - s * x);
}

function tower(night: { value: number }, map: T.Texture | null) {
  const close = map !== null;
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const color = new T.Color();
  const rand = randomSource(1933);

  function face(a: Point, b: Point, c: Point, d: Point, tint: number, shade = 1, scale = 0, offset = 0) {
    const k = positions.length / 3;
    color.setHex(tint).multiplyScalar(shade * (0.956 + rand() * 0.088));
    const top = a.y === b.y && a.y === d.y;
    const w = a.distanceTo(b);
    const u = scale ? offset : -8 + offset;
    const du = (w * (scale || 1)) / 2.72;
    for (const p of [a, b, c, d]) {
      positions.push(p.x, p.y, p.z);
      const foot = 0.43 + 0.57 * T.MathUtils.smoothstep(p.y, -0.07, 0.64);
      const light = foot * (p === a || p === b ? 0.94 : 1.03);
      colors.push(color.r * light, color.g * (0.1 + 0.9 * light), color.b * light);
      if (close) {
        if (top) uv.push(-8 + p.x * 0.58, p.z * 0.58);
        else uv.push(p === a || p === d ? u : u + du, (p.y * (scale || 1)) / 2.2);
      }
    }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  // Ring profiles are continuous, including the underside of each small
  // projecting band. There are no hidden horizontal disks inside the tower.
  function octagon(profile: Profile[], tint: number, scale = 0, westStairs = false) {
    for (let side = 0; side < 8; side++) {
      const p = frame(side * turn);
      for (let i = 1; i < profile.length; i++) {
        const [y, r] = profile[i - 1],
          [h, t, shade] = profile[i];
        if (westStairs && side === 6) {
          // Recess the treads into the west face, with masonry returns along
          // both cheeks. This keeps the lowest nosing inside the path edge.
          face(
            p(-r * tangent, y, r),
            p(-1.4, y, r),
            p(-1.4, h, t),
            p(-t * tangent, h, t),
            tint,
            shade,
            scale,
          );
          face(p(1.4, y, r), p(r * tangent, y, r), p(t * tangent, h, t), p(1.4, h, t), tint, shade, scale);
          if (h > y) {
            face(p(-1.4, y, r), p(-1.4, y, 4.38), p(-1.4, h, 4.38), p(-1.4, h, t), tint, 0.67, scale);
            face(p(1.4, y, 4.38), p(1.4, y, r), p(1.4, h, t), p(1.4, h, 4.38), tint, 0.67, scale);
          }
          continue;
        }
        face(
          p(-r * tangent, y, r),
          p(r * tangent, y, r),
          p(t * tangent, h, t),
          p(-t * tangent, h, t),
          tint,
          shade,
          scale,
          side * 0.53,
        );
      }
    }
  }

  // Rectangular relief, optionally flared at the top. The back is embedded in
  // the core. Sides and soffits darken under the little corbelled projections.
  function block(
    p: ReturnType<typeof frame>,
    x: number,
    bottom: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    tint: number,
    flare = 0,
    shade = 1,
  ) {
    const l = x - width / 2,
      r = x + width / 2;
    const h = bottom + height,
      front = z + depth;
    const a = p(l, bottom, front),
      b = p(r, bottom, front);
    const c = p(r + flare, h, front),
      d = p(l - flare, h, front);
    const e = p(l, bottom, z),
      f = p(r, bottom, z);
    const g = p(r + flare, h, z),
      j = p(l - flare, h, z);
    face(a, b, c, d, tint, shade);
    face(e, a, d, j, tint, 0.78 * shade);
    face(b, f, g, c, tint, 0.82 * shade);
    face(d, c, g, j, tint, shade);
    face(e, f, b, a, tint, 0.48 * shade);
  }

  function turned(center: Point, sides: number, profile: Profile[], tint: number, flutes = 0) {
    const point = (i: number, [y, r]: Profile) => {
      const a = i * ((2 * Math.PI) / sides);
      const radius = i % 2 ? r * (1 - flutes) : r;
      return new T.Vector3(center.x + Math.sin(a) * radius, center.y + y, center.z + Math.cos(a) * radius);
    };
    for (let i = 0; i < sides; i++) {
      for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1],
          b = profile[j];
        face(point(i, a), point(i + 1, a), point(i + 1, b), point(i, b), tint, b[2], 0, i * 0.24);
      }
    }
  }

  // Low plinth, cut stone tread ends and nine receding courses of brick.
  if (close) {
    octagon(
      [
        [-0.29, 4.91],
        [0.08, 4.91, 0.74],
        [0.14, 4.85],
        [0.79, 4.85],
        [0.83, 4.89, 0.56],
        [0.94, 4.89],
        [0.97, 4.86],
        [0.97, 4.41, 0.78],
      ],
      stone,
      0.36,
      true,
    );
    const courses: Profile[] = [[0.97, 4.53]];
    for (let i = 0; i < 9; i++) {
      const r = 4.53 - 0.055 * i,
        y = 0.97 + i * 0.1;
      courses.push([y + 0.088, r, 0.85], [y + 0.1, r - 0.012], [y + 0.1, r - 0.055, 0.91]);
    }
    courses.push([1.87, 3.89, 0.63]);
    octagon(courses, tile, 1);
    const west = frame(-Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const base = i === 0 ? -0.29 : i * 0.194;
      const top = (i + 1) * 0.194;
      const depth = 0.82 - i * 0.154;
      block(west, 0, base, 4.38, 2.8, top - base - 0.045, depth - 0.013, stone, 0, 0.76);
      block(west, 0, top - 0.045, 4.38, 2.8, 0.045, depth, stone);
    }
  } else
    octagon(
      [
        [-0.29, 4.9],
        [0.97, 4.9],
        [1.85, 4.03],
        [1.87, 3.89],
      ],
      stone,
    );

  // The surviving 1933 brickwork has one central dou supporting three sheng.
  // There is no broad timber roof hanging outside these bracket courses.
  function brackets(p: ReturnType<typeof frame>, x: number, z: number, y: number, s: number) {
    block(p, x, y, z - 0.046, 0.245 * s, 0.15 * s, 0.19 * s, stone, 0.055 * s, 0.82);
    block(p, x, y + 0.15 * s, z - 0.046, 0.54 * s, 0.13 * s, 0.24 * s, stone, 0.177 * s);
    block(p, x, y + 0.28 * s, z - 0.046, 0.94 * s, 0.089 * s, 0.25 * s, stone);
    for (const k of [-1, 0, 1]) {
      block(p, x + k * 0.35 * s, y + 0.369 * s, z - 0.046, 0.176 * s, 0.132 * s, 0.265 * s, stone, 0.039 * s);
    }
  }

  // The clear first-storey face measures 3.26 m. Taper accelerates above
  // the fifth tier. Narrow recessed brick panels form the blind windows.
  const heights = [1.87, 7.85, 12.55, 17.04, 21.36, 25.46, 29.4, 33.1];
  const radii = [3.26 / (2 * tangent), 3.73, 3.52, 3.29, 3.02, 2.67, 2.22, 2.14];
  for (let i = 0; i < 7; i++) {
    const low = heights[i],
      high = heights[i + 1];
    const r = radii[i],
      next = radii[i + 1];
    const s = r / radii[0];
    const sill = low + 0.83 * s,
      head = high - (i === 6 ? 0 : 0.97 * s);
    const wall: Profile[] = [
      [low, r],
      [low + 0.5 * s, r, 0.66],
      [low + 0.57 * s, r + 0.24 * s, 0.58],
      [sill - 0.09 * s, r + 0.24 * s],
      [sill, r, 0.81],
      [sill + 0.21, r, 0.68],
      [head - 0.37, r],
      [head, r, i === 6 ? 0.95 : 0.66],
    ];
    if (i < 6)
      wall.push(
        [head, r + 0.12 * s, 0.54],
        [head + 0.23 * s, r + 0.12 * s],
        [head + 0.24 * s, r, 0.8],
        [head + 0.74 * s, r, 0.58],
        [high - 0.18 * s, r + 0.26 * s, 0.52],
        [high - 0.07 * s, r + 0.26 * s],
        [high, r + 0.21 * s],
        [high, next, 0.83],
      );
    octagon(wall, tile, 1);
    if (!close) continue;

    for (let side = 0; side < 8; side++) {
      const p = frame(side * turn),
        q = frame((side + 0.5) * turn);
      const vertex = r / corner;
      const h = head - sill;
      turned(
        q(0, sill, vertex - 0.052 * s),
        12,
        [
          [-0.07, 0.217 * s],
          [0.1, 0.217 * s],
          [0.17, 0.174 * s],
          [h - 0.11, 0.15 * s],
          [h, 0.196 * s, 0.74],
        ],
        stone,
      );
      for (const y of i === 6 ? [low] : [low, head + 0.24 * s]) {
        brackets(p, 0, r, y, s);
        brackets(q, 0, vertex - 0.045 * s, y, s);
      }

      const w = 1.25 * s;
      const base = sill + 0.23 * h;
      const size = h * 0.61;
      if (i === 0 && side === 4) {
        block(p, 0, sill + 0.09, r - 0.01, 1.42, 2.15, 0.087, 0x827966);
        continue;
      }
      block(p, 0, base, r - 0.01, w, size, 0.031, 0x847a67, 0, 0.65);
      for (const sign of [-1, 1]) {
        block(p, (sign * w) / 2, base - 0.17 * s, r - 0.015, 0.113 * s, size + 0.34 * s, 0.151 * s, stone);
        const y = sign < 0 ? base : base + size;
        block(p, 0, y - 0.065 * s, r - 0.017, w + 0.48 * s, 0.13 * s, 0.19 * s, stone);
        block(p, (sign * w) / 6, base, r + 0.013, 0.056 * s, size, 0.065 * s, tile);
        block(p, 0, base + size * (0.5 + sign / 6), r + 0.014, w, 0.069 * s, 0.082 * s, tile);
      }
    }
  }

  // Rounded brick shoulder on the seventh tier. The finial starts at 35 m.
  octagon(
    [
      [33.1, 2.22],
      [33.65, 2.19],
      [34.04, 2.1],
      [34.43, 1.93],
      [34.76, 1.64],
      [34.96, 1.29],
      [35, 1.1],
      [35, 0.72],
    ],
    tile,
    1,
  );
  const origin = new T.Vector3(0, 35, 0);
  const segments = close ? 24 : 8;
  turned(
    origin,
    segments,
    [
      [-0.02, 1.03],
      [0.12, 1.03],
      [0.17, 0.91],
      [0.45, 0.84],
      [0.65, 0.61],
      [0.72, 0.34],
      [0.86, 0.48],
      [1.09, 0.54],
      [1.32, 0.45],
      [1.47, 0.29],
      [1.74, 0.45],
      [2.06, 0.4],
      [2.11, 0.24],
      [7.37, 0.155],
      [7.4, 0.72, 0.75],
      [7.53, 0.71],
      [7.77, 0.31],
      [7.98, 0.22],
      [8.18, 0.35],
      [8.41, 0.38],
      [8.62, 0.25],
      [8.81, 0.09],
      [9.07, 0.046],
      [10.3, 0.014],
    ],
    iron,
  );
  turned(
    origin,
    segments,
    [
      [1.49, 0.34],
      [1.69, 0.69],
      [1.99, 0.84],
      [1.9, 0.32],
    ],
    0x826e50,
    0.19,
  );
  // The five iron rings widen in the middle, forming an olive silhouette.
  for (const [i, r] of [0.76, 0.91, 1, 0.92, 0.73].entries()) {
    const y = 2.51 + i * 1.02;
    turned(
      origin,
      segments,
      [
        [y - 0.19, 0.15],
        [y - 0.1, r, 0.73],
        [y + 0.057, r],
        [y + 0.12, r * 0.72],
        [y + 0.18, 0.15],
      ],
      iron,
    );
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  if (close) geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new T.MeshLambertMaterial({ map, bumpMap: map, bumpScale: 0.16, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.vertexShader =
      "varying vec3 towerPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntowerPoint = position;",
      );
    shader.fragmentShader =
      "uniform float night; varying vec3 towerPoint;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        #ifdef USE_MAP
          vec4 masonry = texture2D(map, vMapUv);
          float brick = step(-0.5, vMapUv.x);
          float warmth = (masonry.a - .56) * brick * .22;
          diffuseColor.rgb *= mix(masonry.g, masonry.b, brick) * vec3(1. + warmth, 1., 1. - warmth);
        #else
          diffuseColor.rgb *= .74;
        #endif
      `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #ifdef USE_BUMPMAP
          vec3 flatNormal = normal;
          #include <normal_fragment_maps>
          normal = mix(flatNormal, normal, brick);
        #endif
      `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
        float height = towerPoint.y;
        float angle = atan(towerPoint.x, towerPoint.z);
        float wash = (.98 + .28 * cos(8. * angle)) * smoothstep(.04, 2.4, height);
        wash *= 1. + .64 * smoothstep(32., 36., height);
        totalEmissiveRadiance += night * wash * vec3(1.7, .94, .39) * diffuseColor.rgb;
      `,
        );
  };
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = close;
  mesh.receiveShadow = close;
  return mesh;
}

// North face, abbreviated dedicatory title and date of the 1933 restoration.
function tablet() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 576;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#494741";
  ctx.fillRect(0, 0, 384, 576);
  ctx.strokeStyle = "#8b8576";
  ctx.strokeRect(10, 10, 364, 556);
  ctx.fillStyle = "#c5b89c";
  ctx.textAlign = "center";
  const line = (title: string, x: number, y: number, size: number) => {
    ctx.font = size + 'px "Songti SC","Noto Serif CJK TC",serif';
    for (const c of title) {
      ctx.fillText(c, x, y);
      y += size * 1.16;
    }
  };
  line("重修寶石塔記", 192, 100, 70);
  line("中華民國二十二年二月立石", 57, 222, 23);
  const random = randomSource(1933);
  const data = ctx.getImageData(0, 0, 384, 576);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = (random() - 0.5) * 32 + (random() < 0.04 ? 49 : 0);
    for (let j = 0; j < 3; j++) data.data[i + j] += v;
  }
  ctx.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.PlaneGeometry(1.31, 2.04), new T.MeshLambertMaterial({ map }));
  mesh.receiveShadow = true;
  mesh.rotation.y = Math.PI;
  mesh.position.set(0, 3.865, -3.26 / (2 * tangent) - 0.081);
  return mesh;
}

export function createBaochu(night: { value: number }): T.Group {
  const lod = new T.LOD();
  lod.addLevel(new T.Group().add(tower(night, masonry()), tablet()), 0);
  const far = tower(night, null);
  far.visible = false;
  lod.addLevel(far, 195, 0.11);
  return new T.Group().add(lod);
}
