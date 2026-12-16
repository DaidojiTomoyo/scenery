import { randomSource } from "@/shared/random";
import * as THREE from "three";

export const willowTime = { value: 0 };

const tau = Math.PI * 2;
const V = THREE.Vector3;
const radial = (a: number, r: number, y: number) => new V(Math.cos(a) * r, y, Math.sin(a) * r);

function generator(seed: number) {
  const next = randomSource(seed);
  return (min = 0, max = 1) => min + (max - min) * next();
}

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

// Overlap tapered fissures at several scales, wrapping across the UV seam.
function barkTexture() {
  const ctx = surface(512, 512);
  const rand = generator(104);
  ctx.fillStyle = "#807668";
  ctx.fillRect(0, 0, 512, 512);
  // Wide ridges under the smaller cracks. Adjacent ridges wander together,
  // so the old bark reads as folded strips even from across the path.
  for (let i = 0; i < 72; i++) {
    const x = (i * 512) / 72;
    const ridge = new Path2D();
    for (let y = 0; y <= 512; y += 4) {
      const t = (y * tau) / 512;
      const bend = 7 * Math.sin(t * 2 + i * 0.19) + 1.9 * Math.cos(t * 7 + i * 0.56);
      ridge.lineTo(x + bend + rand(-1, 1), y);
    }
    ctx.strokeStyle = "#afa48f";
    ctx.lineWidth = rand(1, 3.5);
    ctx.stroke(ridge);
    ctx.translate(2, 0);
    ctx.strokeStyle = "#302c2489";
    ctx.lineWidth = rand(1.5, 4.5);
    ctx.stroke(ridge);
    ctx.translate(-2, 0);
  }
  for (let i = 0; i < 5600; i++) {
    const x = rand(0, 512);
    const y = rand(0, 512);
    const w = rand(0.5, 1.5) * (i < 460 ? 9 : i < 1600 ? 3 : 1);
    const length = w * rand(3, 15);
    const bend = rand(-w * 1.35, w * 1.35);
    const path = new Path2D();
    path.moveTo(0, 0);
    path.bezierCurveTo(w, length * 0.24, bend - w, length * 0.8, bend, length);
    path.bezierCurveTo(bend + w * 0.4, length * 0.7, w * 2, length * 0.4, 0, 0);
    ctx.globalAlpha = rand(0.16, 0.64);
    for (const dx of x > 480 ? [x, x - 512] : x < 32 ? [x, x + 512] : [x]) {
      for (const dy of y + length > 512 ? [y, y - 512] : [y]) {
        ctx.setTransform(1, 0, 0, 1, dx, dy);
        ctx.fillStyle = "#cfbea5";
        ctx.fill(path);
        ctx.translate(w * 0.45, -1);
        ctx.fillStyle = "#10130f";
        ctx.fill(path);
      }
    }
  }
  // Periodic grain breaks up the grooves at two scales. Green-grey lichen
  // gathers in patches rather than tinting the whole trunk.
  const grain = surface(512, 512);
  const noise = grain.createImageData(512, 512);
  for (let i = 0; i < noise.data.length; i += 4) {
    const v = rand(0, 255);
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = v;
    noise.data[i + 3] = 255;
  }
  grain.putImageData(noise, 0, 0);
  ctx.resetTransform();
  ctx.globalCompositeOperation = "overlay";
  for (const scale of [6, 2, 1]) {
    ctx.globalAlpha = scale === 1 ? 0.24 : 0.16;
    ctx.drawImage(grain.canvas, 0, 0, 512 * scale, 512 * scale);
  }
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < 85; i++) {
    const x = rand(0, 512),
      y = rand(0, 512);
    ctx.fillStyle = rand() < 0.4 ? "#bac0a1" : "#657141";
    for (let j = 0; j < 52; j++) {
      const r = rand(0, 21);
      ctx.globalAlpha = rand(0.14, 0.38);
      ctx.fillRect(
        (x + r * Math.cos(j * 2.4) + 512) % 512,
        (y + r * Math.sin(j * 2.4) + 512) % 512,
        rand(1, 5),
        rand(1, 6),
      );
    }
  }
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

const tileWidth = 384;
const atlasWidth = tileWidth * 4 + 128;
function stemOffset(y: number, tile: number) {
  return (14 * Math.sin(y / 142 + tile) + 3 * Math.sin(y / 32 + tile * 6)) * Math.min(y / 140, 1);
}

// Each column contains one whiplike shoot and several shorter side shoots.
function leafTexture() {
  const rand = generator(34);
  const scale = matchMedia("(pointer: coarse)").matches ? 0.5 : 1;
  const ctx = surface(atlasWidth * scale, 2048 * scale);
  ctx.scale(scale, scale);
  // A solid strip for the folded leaves attached to the tips. Sharing this
  // map keeps both their wind response and the shadow pass on the same mesh.
  ctx.fillStyle = "#8fab57";
  ctx.fillRect(atlasWidth - 24, 0, 24, 2048);
  for (let tile = 0; tile < 4; tile++) {
    const center = (tile + 0.5) * tileWidth;
    const stem = (y: number) => center + stemOffset(y, tile);
    for (let s = 0; s < 5; s++) {
      const start = s === 0 ? 0 : (s - 1) * 255 + rand(38, 220);
      const reach = s === 0 ? 0 : (s % 2 ? 1 : -1) * rand(62, 96);
      const end = s === 0 ? 1940 : start + rand(310, 820);
      const x = (y: number) => stem(y) + reach * (1 - Math.exp((start - y) / 155));
      ctx.beginPath();
      ctx.moveTo(x(start), start);
      for (let y = start; y < end; y += 12) ctx.lineTo(x(y), y);
      ctx.strokeStyle = s === 0 ? "#584c2f" : "#676439";
      ctx.lineWidth = s === 0 ? 3.6 : 2.3;
      ctx.stroke();
      let side = 1;
      for (let y = start + 12; y < end; y += rand(9, 27)) {
        if (rand() > 0.18) side *= -1;
        const tip = Math.max(0, (y - end + 245) / 245);
        const dx = side * rand(9, 72) * (1 - 0.25 * tip);
        const dy = rand(44, 95) * (1 - 0.23 * tip) - Math.abs(dx) * 0.37;
        const width = rand(4, 13) * (1 - 0.27 * tip);
        const hue = rand(78, 107) + 7 * Math.sin(tile * 2.2);
        const light = rand(32, 47) + (y / end) * 6;
        const curl = side * rand(-10, 21);
        const base = dx * 0.53 + curl,
          bend = dx * 0.95 + curl;
        ctx.save();
        ctx.translate(x(y), y);
        // Paint each side of the curved midrib separately to suggest folding.
        for (const half of [-1, 1]) {
          const w = half * width;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(base + w, dy * 0.16, bend + w, dy * 0.57, dx, dy);
          ctx.bezierCurveTo(bend, dy * 0.57, base, dy * 0.16, 0, 0);
          const gradient = ctx.createLinearGradient(0, 0, dx, dy);
          const tone = light + half * 4;
          gradient.addColorStop(0, `hsl(${hue + 4} 31% ${tone - 12}%)`);
          gradient.addColorStop(0.68, `hsl(${hue} 39% ${tone + 3}%)`);
          gradient.addColorStop(1, `hsl(${hue - 7} 43% ${tone + 9}%)`);
          ctx.fillStyle = gradient;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(base, dy * 0.16, bend, dy * 0.57, dx, dy);
        ctx.strokeStyle = "rgba(196,213,130,0.55)";
        ctx.lineWidth = 1.35;
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function foliage(map: THREE.Texture, alphaTest: number) {
  const material = new THREE.MeshLambertMaterial({
    map,
    side: THREE.DoubleSide,
    vertexColors: true,
    alphaTest,
    alphaToCoverage: alphaTest > 0.2,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.willowTime = willowTime;
    shader.vertexShader =
      "uniform float willowTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       vec3 world = (modelMatrix * vec4(position, 1.0)).xyz;
       float bend = pow(1.0 - uv.y, 1.5);
       float gust = willowTime * 1.6 + dot(world.xz, vec2(.58, .34));
       float ripple = sin(3.1 * willowTime + world.y * 1.7 + world.z);
       transformed.x += bend * (.11 * sin(gust) + .034 * ripple);
       transformed.z += bend * .07 * cos(gust * .77 + world.y);
       transformed.y += bend * .022 * ripple;`,
      );
    // Both sides scatter light. Correct the dark fringes of transparent mipmaps.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\n normal *= faceDirection;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
         diffuseColor.rgb /= mix(.31, 1., diffuseColor.a);
         // Keep close hanging shoots from clipping through the walker's eyes.
         diffuseColor.a *= smoothstep(.94, 1.86, vViewPosition.z);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#if NUM_DIR_LIGHTS > 0
          vec3 sun = directionalLights[0].direction;
          float through = max(0., dot(-normalize(vViewPosition), sun));
          float scatter = through * through * (.18 + .36 * through * through);
          totalEmissiveRadiance += scatter * diffuseColor.rgb * vec3(1.25, 1., .54) * min(1.,directionalLights[0].color.r);
        #endif`,
      );
  };
  return material;
}

let shared: ReturnType<typeof createMaterials> | undefined;

function createMaterials() {
  const grain = barkTexture();
  const bark = new THREE.MeshLambertMaterial({
    map: grain,
    bumpMap: grain,
    bumpScale: 0.045,
    vertexColors: true,
  });
  const map = leafTexture();
  // The scene disposes its materials and maps together. Release the CPU canvases too.
  bark.addEventListener("dispose", () => {
    if (shared?.bark === bark) shared = undefined;
  });
  // Keep the fine tips visible as mipmaps average more transparent pixels.
  return { bark, sprays: [foliage(map, 0.24), foliage(map, 0.17), foliage(map, 0.115)] };
}

const distances = [0, 18, 42];

class WillowLOD extends THREE.LOD {
  override update(camera: THREE.Camera) {
    // The lake's reflected camera copies the projection, but not camera.zoom.
    // Keep the main pass's selection so shadows and reflections agree.
    if (camera.matrixWorld.elements[13] < 0) return;
    const scale = this.matrixWorld.getMaxScaleOnAxis();
    for (let i = 1; i < this.levels.length; i++) this.levels[i].distance = distances[i] * scale;
    super.update(camera);
  }
}

class Batch {
  positions: number[] = [];
  normals: number[] = [];
  colors: number[] = [];
  uvs: number[] = [];
  indices: number[][] = [[], [], []];

  vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, shade: number, warmth = 0) {
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.uvs.push(u, v);
    this.colors.push(shade * (1 + warmth), shade, shade * (1 - warmth));
  }

  // Reindex the same vertices at wider intervals, retaining both endpoints.
  grid(level: number, rows: number, cols: number, rowStep: number, colStep = 1) {
    const stride = cols + 1;
    const start = this.positions.length / 3 - (rows + 1) * stride;
    const indices = this.indices[level];
    for (let row = 0; row < rows;) {
      // A shoot curves most at the crown and hangs almost straight below it.
      const step = cols === 1 ? Math.min(rowStep, Math.max(row, 1)) : rowStep;
      const down = Math.min(step, rows - row) * stride;
      for (let col = 0; col < cols; col += colStep) {
        const a = start + row * stride + col;
        const b = a + Math.min(colStep, cols - col);
        indices.push(a, b, a + down, a + down, b, b + down);
      }
      row += step;
    }
  }

  meshes(materials: THREE.Material[]) {
    const positions = new THREE.Float32BufferAttribute(this.positions, 3);
    const normals = new THREE.Float32BufferAttribute(this.normals, 3);
    const uvs = new THREE.Float32BufferAttribute(this.uvs, 2);
    const colors = new THREE.Float32BufferAttribute(this.colors, 3);
    return this.indices.map((indices, level) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", positions);
      geometry.setAttribute("normal", normals);
      geometry.setAttribute("uv", uvs);
      geometry.setAttribute("color", colors);
      geometry.setIndex(indices);
      const mesh = new THREE.Mesh(geometry, materials[level]);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }
}

// Negative habit makes low, sun-seeking branches. Positive habit produces a
// taller, upright crown. Keep zero for the original garden specimens.
export function createWillow(seed: number, habit = 0): THREE.Group {
  const rand = generator(seed);
  // Keep branch detail and leaf variation independent of the crown layout.
  const detail = generator(seed ^ 0xbb4021);
  const growth = generator(seed ^ 0xc9e377);
  const wood = new Batch();
  const leaves = new Batch();

  // Callus around an old limb. Nest the outer edge in the bark, roll the lip
  // back in and close the recessed, darker centre like a healed pruning cut.
  function scar(p: THREE.Vector3, out: THREE.Vector3, up: THREE.Vector3, size: number) {
    const right = up.clone().cross(out).normalize();
    const stretch = detail(1.32, 1.94);
    const count = 14;
    const profile = [
      [1.35, -0.72, 0.52, 0.67],
      [1, 0.11, 0.52, 0.87],
      [0.78, 0.38, 0.2, 1.32],
      [0.61, 0.32, -0.52, 1.05],
      [0.45, 0.12, -0.38, 0.33],
    ];
    for (const [radius, depth, slope, shade] of profile) {
      for (let j = 0; j <= count; j++) {
        const a = (j * tau) / count;
        const x = Math.cos(a),
          y = Math.sin(a);
        const r = radius * size * (1 + 0.085 * Math.sin(3 * a) + 0.035 * Math.cos(6 * a));
        const v = p
          .clone()
          .addScaledVector(right, x * r)
          .addScaledVector(up, y * r * stretch);
        v.addScaledVector(out, size * (depth + 0.08 * y));
        const n = out
          .clone()
          .addScaledVector(right, slope * x)
          .addScaledVector(up, slope * y)
          .normalize();
        wood.vertex(v, n, 0.3 + r * x, 0.6 + r * y * stretch, shade, 0.08);
      }
    }
    wood.grid(0, profile.length - 1, count, 1);
    const center = wood.positions.length / 3;
    wood.vertex(p, out, 0.3, 0.6, 0.21, 0.15);
    for (let j = center - count - 1; j < center - 1; j++) wood.indices[0].push(j, j + 1, center);
  }

  function limb(points: THREE.Vector3[], base: number, tip: number, steps: number, sides: number) {
    const curve = new THREE.CatmullRomCurve3(points);
    curve.arcLengthDivisions = steps * 3;
    const frames = curve.computeFrenetFrames(steps, false);
    const density = Math.max(1, Math.round(base * 6));
    const offset = rand();
    const length = curve.getLength();
    const trunk = sides > 16;
    const bow = detail(-0.52, 0.52);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const center = curve.getPointAt(t);
      const collar = 0.42 * Math.exp(-t * 19) + 0.12 * Math.exp(-(((t - 0.105) * 19) ** 2));
      const swell = trunk
        ? 0.14 * Math.exp(-(((t - 0.43) * 10) ** 2)) + 0.12 * Math.exp(-(((t - 0.69) * 13) ** 2))
        : 0.064 * Math.sin(offset * tau + t * 14);
      const radius = THREE.MathUtils.lerp(base, tip, t) * (1 + collar + swell);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * tau;
        const n = frames.normals[i]
          .clone()
          .multiplyScalar(Math.cos(a))
          .addScaledVector(frames.binormals[i], Math.sin(a));
        const angle = a + offset * tau + bow * t;
        const fold = 5 * angle + 3 * t + 0.74 * Math.sin(8 * t);
        const furrow = Math.sin(fold) + 0.46 * Math.sin(9 * angle - 5 * t);
        const ridges = 1 + 0.063 * furrow + 0.096 * Math.cos(3 * angle - t * 5);
        const p = center.clone().addScaledVector(n, radius * ridges);
        // Cant the normals across longitudinal ridges so the grooves catch
        // light on just one edge even in the flat light of a rainy morning.
        n.applyAxisAngle(frames.tangents[i], -0.18 * Math.cos(fold) + 0.13 * Math.sin(3 * angle - t * 5));
        const moss = 0.28 * Math.exp(-Math.max(p.y, 0) * 1.7) * (0.7 + 0.3 * Math.sin(9 * angle + t * 3));
        const shade =
          (0.95 + 0.19 * n.y + 0.15 * furrow) *
          (1 - 0.61 * Math.exp(-Math.max(p.y, 0) * 2.6)) *
          (0.63 + 0.37 * Math.min(t * 9, 1));
        const u = (j / sides) * density + 0.023 * Math.sin(t * 18 + 2 * a) + bow * t * 0.28;
        wood.vertex(p, n, u, offset + t * length * 0.83, shade, 0.024 - moss);
      }
    }
    wood.grid(0, steps, sides, 1);
    wood.grid(1, steps, sides, 2, 2);
    wood.grid(2, steps, sides, 3, Math.min(4, Math.ceil(sides / 3)));
    if (trunk || (base > 0.14 && points[0].y > 1)) {
      const start = wood.positions.length / 3 - (steps + 1) * (sides + 1);
      const cuts = trunk ? [0.22, 0.32, 0.57] : [0.37];
      for (const t of cuts) {
        const i = Math.round((t + detail(-0.035, 0.035)) * steps);
        const up = frames.tangents[i];
        const dir = radial((t === 0.32 ? 1.44 : 0.11) + detail(-0.75, 0.75), 1, 0);
        const angle = Math.atan2(dir.dot(frames.binormals[i]), dir.dot(frames.normals[i]));
        const j = Math.round((1 + angle / tau) * sides) % sides;
        const p = new V().fromArray(wood.positions, 3 * (start + i * (sides + 1) + j));
        const out = p
          .clone()
          .sub(curve.getPointAt(i / steps))
          .normalize();
        scar(p, out, up, base * detail(0.116, 0.239));
      }
    }
    return curve;
  }

  // Fold individual leaves over their midribs at the tips of low shoots.
  // Their bases follow the exact stem on the last strip of the texture.
  function tipLeaves(tile: number, angle: number, brightness: number) {
    const first = leaves.positions.length / 3 - 4;
    const a = new V().fromArray(leaves.positions, first * 3);
    const b = new V().fromArray(leaves.positions, first * 3 + 3);
    const c = new V().fromArray(leaves.positions, first * 3 + 6);
    const d = new V().fromArray(leaves.positions, first * 3 + 9);
    const start = leaves.uvs[first * 2 + 1];
    const u = 1 - 12 / atlasWidth;
    for (let i = 0; i < 5; i++) {
      const y = 1772 + i * 41;
      const v = 1 - y / 2048;
      const f = 1 - v / start;
      const t = 0.5 + stemOffset(y, tile) / tileWidth;
      // Interpolate on the same triangle as the stem, accounting for twist.
      const root =
        f + t <= 1
          ? a
              .clone()
              .multiplyScalar(1 - f - t)
              .addScaledVector(b, t)
              .addScaledVector(c, f)
          : d
              .clone()
              .multiplyScalar(f + t - 1)
              .addScaledVector(b, 1 - f)
              .addScaledVector(c, 1 - t);
      const dir = angle + i * 2.4 + growth(-0.44, 0.44);
      const length = growth(0.09, 0.158);
      const mid = root.clone().add(radial(dir, length * 0.44, -length * 0.25));
      const end = root.clone().add(radial(dir + growth(-0.3, 0.3), length * 0.61, -length * 0.91));
      const span = radial(dir + Math.PI / 2, length * 0.082, growth(-0.006, 0.006));
      const normal = radial(dir, 1, growth(0.44, 1.12)).normalize();
      const shade = brightness * growth(0.74, 1.32);
      const k = leaves.positions.length / 3;
      leaves.vertex(root, normal, u, v, shade * 0.67);
      leaves.vertex(mid.clone().addScaledVector(normal, 0.006), normal, u, v, shade * 1.1);
      leaves.vertex(mid.clone().sub(span), normal, u, v, shade * 0.69);
      leaves.vertex(mid.add(span), normal, u, v, shade * 0.87);
      leaves.vertex(end, normal, u, v, shade * 1.23, 0.14);
      leaves.indices[0].push(k, k + 1, k + 2, k, k + 3, k + 1, k + 2, k + 1, k + 4, k + 1, k + 3, k + 4);
    }
  }

  function shoot(origin: THREE.Vector3, angle: number, long: boolean, index: number, droop: number) {
    const reach = rand(0.5, 1.46) * (1 - habit * 0.18);
    const drop = long
      ? origin.y - rand(1.63, 2.85)
      : rand(0.68, Math.min(3.6 - habit * 0.46, origin.y - 2.2));
    const liftAtBase = rand(0.35, 1.42);
    const tip = origin.clone().add(radial(angle + rand(-0.33, 0.33), reach * rand(0.85, 1.25), 0));
    // Each tree leans to local -X over water. Allow lake-facing boughs to dip
    // lower; keep the landward tips clear of the footpath and the camera.
    const landward = THREE.MathUtils.smoothstep(tip.x, -0.38, 1);
    const clearance = 1.29 + 1.61 * landward + growth(-0.13, 0.32);
    const fall = Math.min(origin.y - clearance, drop * (long ? 0.84 + droop * 0.16 : droop));
    tip.y -= fall;
    const arc = new THREE.CubicBezierCurve3(
      origin,
      origin.clone().add(radial(angle, reach * 0.65, liftAtBase)),
      origin.clone().add(radial(angle + growth(-0.22, 0.22), reach, -fall * growth(0.08, 0.53))),
      tip,
    );
    const tile = Math.floor(rand(0, 4));
    const width = rand(0.18, 0.32);
    const twist = rand(-1.9, 1.9);
    const brightness = rand(0.69, 1.32);
    const facing = angle + rand(-1.05, 1.05);
    const lift = rand(0.05, 1.24);
    const phase = angle * 3.1 + index;
    if (!long && index !== 14 && growth() < 0.12 + 0.13 * (1 - droop)) return;
    arc.arcLengthDivisions = 20;
    const length = arc.getLength();
    const halfWidth = width * THREE.MathUtils.clamp(length / 3, 0.68, 1.08);
    const steps = length < 2.3 ? 6 : 8;
    const drift = growth(-0.12, 0.12);
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) ** 1.2;
      const point = arc.getPointAt(t);
      const ripple = Math.sin(phase + t * 9.3);
      point.x += ripple * t * 0.064 + drift * Math.sin(t * Math.PI);
      point.z += Math.sin(phase * 3 + t * 7) * t * 0.064;
      const turn = twist * t + ripple * 0.22;
      const span = radial(
        angle + Math.PI / 2 + turn,
        halfWidth * (1 - 0.42 * t ** 3),
        ripple * halfWidth * 0.31,
      );
      // Inner foliage is screened from the sky. Vary exposure over whole boughs
      // before adding detail at the scale of an individual shoot.
      const radius = Math.hypot(point.x + 0.7, point.z);
      const exposure = THREE.MathUtils.smoothstep(radius + (point.y - 5) * 0.55, 1.3, 5.3);
      const shade =
        brightness *
        (0.39 + 0.68 * exposure + 0.21 * t) *
        (0.88 + 0.19 * Math.sin(point.x * 1.8 + point.z * 0.9 - point.y));
      const tilt = lift + 0.25 * ripple;
      const left = radial(facing + turn * 0.5 - 0.48, 1, tilt).normalize();
      const right = radial(facing + turn * 0.5 + 0.48, 1, tilt + 0.17).normalize();
      const warm = 0.31 * (exposure - 0.66) + 0.1 * habit + 0.12 * Math.sin(phase);
      leaves.vertex(point.clone().sub(span), left, (tile * tileWidth) / atlasWidth, 1 - t, shade, warm);
      leaves.vertex(point.add(span), right, ((tile + 1) * tileWidth) / atlasWidth, 1 - t, shade, warm);
    }
    // Keep the long silhouette strands and the last shoot of each fork at all distances.
    leaves.grid(0, steps, 1, 1);
    const rim = origin.y > 7.6;
    if (long || rim || index % 3 !== 1) leaves.grid(1, steps, 1, 2);
    if (long || index % 3 === 2 || (rim && index % 3 === 0)) leaves.grid(2, steps, 1, 4);
    if (tip.y < 3.2 && (long || growth() < 0.09)) tipLeaves(tile, angle, brightness);
  }

  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8 + rand(-0.26, 0.26);
    limb(
      [
        new V(-0.13, rand(0.38, 0.87), 0),
        radial(a, 0.45, 0.16),
        radial(a + 0.12, 0.7, 0.055),
        radial(a + rand(-0.35, 0.35), rand(0.88, 1.45), -0.1),
      ],
      0.19,
      0.025,
      6,
      8,
    );
  }
  const lean = 1 + 0.23 * Math.sin(seed * 1.86) - 0.41 * habit;
  const twist = 0.22 * Math.cos(seed * 5.13) + habit * 0.27;
  const crook = detail(-0.12, 0.1);
  const trunk = limb(
    [
      new V(0, -0.22, 0),
      new V(-0.035, 0.32, -0.03),
      new V(-0.15 + crook, 0.88, 0.07),
      new V(-0.41 * lean + crook, 1.44, 0.1 + twist * 0.6),
      new V(-0.54 * lean, 1.9, 0.13 + twist),
      new V(-0.49 * lean - crook, 2.44, twist),
      new V(-0.82 * lean, 3.15, -0.1),
      new V(-0.63 * lean, 4.05, 0.2 - twist),
      new V(-0.97 * lean, 4.85, 0.03),
    ],
    0.42 - habit * 0.066,
    0.11,
    36,
    24,
  );

  for (let i = 0; i < 9; i++) {
    const a = Math.PI + i * 2.4 + rand(-0.2, 0.2) + habit * 0.67;
    const at = i === 8 ? 1 : 0.4 + i * 0.075 + detail(-0.022, 0.022);
    const start = trunk.getPointAt(at);
    const radius = (rand(2.95, 3.55) - 0.038 * i * i) * (1 - habit * 0.17 + habit * 0.14 * Math.sin(a));
    const rise = 4.92 + i * 0.33 + rand(-0.4, 0.35) - start.y + habit * (0.57 + 0.62 * Math.sin(a * 2));
    const turn = detail(-0.26, 0.23);
    const y = detail(0.32, 0.44);
    // Follow the leader briefly before turning toward the light. The first
    // few rings merge into the swollen shoulders of the parent branch.
    const elbow = start.clone().addScaledVector(trunk.getTangentAt(at), 0.22);
    elbow.add(radial(a + turn, radius * 0.071, rise * 0.089));
    const branch = limb(
      [
        start,
        elbow,
        start.clone().add(radial(a + turn, radius * 0.24, rise * y)),
        start.clone().add(radial(a - turn * 0.48, radius * 0.53, rise * (y + 0.19))),
        start.clone().add(radial(a + rand(-0.2, 0.2), radius * 0.75, rise * 0.88)),
        start.clone().add(radial(a, radius, rise)),
      ],
      (0.179 - i * 0.009) * detail(0.91, 1.08),
      0.035,
      14,
      8,
    );

    for (let j = 0; j < 5; j++) {
      const origin = branch.getPointAt(j === 4 ? 1 : 0.44 + j * 0.14 + detail(-0.036, 0.036));
      const direction = a + (j === 4 ? 0 : (j % 2 ? 1 : -1) * rand(0.48, 1.47));
      const spread = rand(1.2, 1.95);
      const height = rand(0.7, 1.6);
      const droop = detail(0.71, 1.28);
      const fork = limb(
        [
          origin,
          origin.clone().add(radial(direction + detail(-0.23, 0.23), spread * 0.34, height * 0.62)),
          origin.clone().add(radial(direction + detail(-0.1, 0.1), spread * 0.69, height)),
          origin.clone().add(radial(direction, spread, height * (1.39 - 0.52 * droop))),
        ],
        detail(0.052, 0.067) * (1 - j * 0.089),
        0.009,
        6,
        5,
      );
      for (let k = 0; k < 15; k++) {
        const point = fork.getPointAt((k + 2) / 16);
        shoot(point, direction + rand(-1.9, 1.9), i < 6 && j >= 2 && rand() < 0.18, k, droop);
      }
    }
  }

  const { bark, sprays } = (shared ??= createMaterials());
  const branches = wood.meshes([bark, bark, bark]);
  const canopy = leaves.meshes(sprays);
  const lod = new WillowLOD();
  distances.forEach((distance, i) => {
    const level = new THREE.Group().add(branches[i], canopy[i]);
    level.visible = i === 0;
    lod.addLevel(level, distance, 0.1);
  });
  return new THREE.Group().add(lod);
}
