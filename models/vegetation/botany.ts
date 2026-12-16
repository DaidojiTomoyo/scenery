import * as T from "three";
import { randomSource } from "@/shared/random";
import { bankStone, rockGeometry } from "@/models/materials/stone";

const tau = 2 * Math.PI;
const V = T.Vector3;
const radial = (a: number, r: number, h: number) => new V(r * Math.cos(a), h, r * Math.sin(a));

function surface(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas.getContext("2d")!;
}

// A forked spray, built up from overlapping individual leaves. Light and
// dark halves follow the midrib. Instance colours supply the actual hue.
function leafMap() {
  const c = surface(512);
  const random = randomSource(916);
  for (let stem = 0; stem < 12; stem++) {
    const y = stem ? 444 - stem * 29 : 505;
    const dx = stem ? (stem % 2 ? 1 : -1) * (142 + random() * 65 - stem * 4) : 0;
    const dy = stem ? -86 - random() * 53 : -424;
    c.strokeStyle = "#986b3a";
    c.lineWidth = stem ? 2.4 : 4.3;
    c.beginPath();
    c.moveTo(256, y);
    c.quadraticCurveTo(256 + dx * 0.62, y + dy * 0.34, 256 + dx, y + dy);
    c.stroke();
    const count = stem ? 14 : 23;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const length = 33 + 46 * random();
      const w = 9 + 11 * random();
      const light = 55 + 36 * random();
      c.save();
      c.translate(256 + dx * t * (1.24 - 0.24 * t), y + dy * t * (0.68 + 0.32 * t));
      c.rotate(Math.atan2(dy, dx) + (i % 2 ? -1 : 1) * (0.29 + random() * 1.15));
      const bend = random() * 19 - 9;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(length * 0.23, bend + w * side, length * 0.71, w * side, length, 0);
        c.quadraticCurveTo(0.47 * length, bend, 0, 0);
        const grad = c.createLinearGradient(0, 0, length, 0);
        grad.addColorStop(0, `hsl(70 9% ${light - 16}%)`);
        grad.addColorStop(0.65, `hsl(77 13% ${light + side * 7}%)`);
        grad.addColorStop(1, `hsl(64 26% ${light + 9}%)`);
        c.fillStyle = grad;
        c.fill();
      }
      c.strokeStyle = "#fafbdc88";
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(length * 0.47, bend, length, 0);
      c.stroke();
      c.restore();
    }
  }
  const map = new T.CanvasTexture(c.canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function spray(map: T.Texture) {
  const material = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaToCoverage: true,
    alphaTest: 0.18,
    emissive: 0x0d1809,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n diffuseColor.rgb /= mix(.2, 1., diffuseColor.a);",
      )
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\n normal *= faceDirection;",
      );
  };
  return material;
}

function branchlet(segments: number) {
  const geo = new T.PlaneGeometry(1, 1, segments, segments);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    pos.setZ(i, 0.16 - (x * x + y * y) * 0.52);
    geo.attributes.normal.setXYZ(i, x * 0.56, 0.68 + y * 0.22, 0.55);
  }
  return geo;
}

export function bark() {
  const c = surface(512);
  const rand = randomSource(3529);
  c.fillStyle = "#756350";
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5400; i++) {
    const x = rand() * 512,
      y = rand() * 512;
    const h = 6 + rand() ** 2 * 58;
    const w = 1 + rand() * 4;
    const bend = 14 * rand() - 7;
    c.globalAlpha = 0.16 + rand() * 0.47;
    for (const offset of [0, -512]) {
      c.beginPath();
      c.moveTo(x, y + offset);
      c.quadraticCurveTo(x + bend + w, y + offset + h / 2, x + 0.3 * bend, y + h + offset);
      c.quadraticCurveTo(x + bend - w, y + offset + h / 2, x, y + offset);
      c.fillStyle = i % 4 ? "#211d16" : "#c3b49e";
      c.fill();
    }
  }
  const map = new T.CanvasTexture(c.canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({ map, bumpMap: map, bumpScale: 0.009, vertexColors: true });
}

// Each bed has a single draw for the trunk, tapering branches and buttress roots.
export class Timber {
  xyz: number[] = [];
  uv: number[] = [];
  color: number[] = [];
  indices: number[] = [];

  limb(points: T.Vector3[], base: number, tip: number, steps: number, sides: number) {
    const curve = new T.CatmullRomCurve3(points);
    curve.arcLengthDivisions = steps * 3;
    const axes = curve.computeFrenetFrames(steps, false);
    const length = curve.getLength();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const center = curve.getPointAt(t);
      for (let j = 0; j <= sides; j++) {
        const a = (tau * j) / sides;
        const crease = Math.sin(6 * a + t * 4) * Math.cos(3 * a - t * 1.2);
        const r = (base + (tip - base) * t) * (1 + 0.14 * crease + 0.28 * Math.exp(-t * 13));
        const p = center
          .clone()
          .addScaledVector(axes.normals[i], r * Math.cos(a))
          .addScaledVector(axes.binormals[i], r * Math.sin(a));
        const n = this.xyz.length / 3;
        this.xyz.push(p.x, p.y, p.z);
        const light = (0.96 + crease * 0.28) * T.MathUtils.smoothstep(p.y + 0.28, 0, 0.9);
        this.color.push(light, light, light);
        this.uv.push((j / sides) * Math.ceil(base * 4), t * length * 0.77);
        if (i && j) this.indices.push(n - sides - 2, n - sides - 1, n, n - sides - 2, n, n - 1);
      }
    }
    return curve;
  }

  mesh(material: T.Material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.color, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    return new T.Mesh(geo, material);
  }
}

export function leafSprays(count: number, compact: boolean, sprig?: T.Texture) {
  return new T.InstancedMesh(branchlet(compact ? 1 : 2), spray(sprig ?? leafMap()), count);
}

export function treeBeds(parent: T.Group, compact: boolean, sprig?: T.Texture) {
  const foliage = spray(sprig ?? leafMap());
  const flat = branchlet(1);
  const curved = compact ? flat : branchlet(2);
  const wood = bark();
  const stone = bankStone(randomSource(890));
  const rock = rockGeometry(11, 8);
  const transform = new T.Object3D();
  const tint = new T.Color();

  function bed(
    x: number,
    y: number,
    z: number,
    scale: number,
    seed: number,
    rear: boolean,
    lean: -1 | 1 = -1,
    rockery = true,
  ) {
    const rand = randomSource(seed);
    const detail = !compact && !rear;
    const group = new T.Group();
    const timber = new Timber();
    const leaves = new T.InstancedMesh(detail ? curved : flat, foliage, detail ? 1820 : 920);
    leaves.count = 0;
    const deep = new T.Color(0x3d774f);
    const light = new T.Color(seed % 2 ? 0xb5ca55 : 0x92be62);
    if (sprig) {
      // The photographic leaves already contain pigment. Tint mostly for
      // skylight and occlusion rather than multiplying by a second green.
      deep.setRGB(0.28, 0.38, 0.64);
      light.setRGB(seed % 2 ? 1.18 : 0.93, 1.26, 1.35);
    }

    // Loose ellipsoids of shoots, shaded by their position in the crown.
    function cluster(center: T.Vector3, radius: number, count: number, shrub = false) {
      for (let j = 0; j < count; j++) {
        const a = tau * rand();
        const v = rand() * 1.85 - 0.88;
        const extent = radius * (0.28 + 0.68 * Math.sqrt(rand()));
        const dy = extent * v * 0.66;
        const r = extent * Math.sqrt(1 - v * v);
        const width = radius * (0.72 + rand() * 0.49);
        transform.position.copy(center).add(radial(a, r, dy));
        transform.rotation.set(-0.24 - rand() * 0.84, Math.PI / 2 - a, rand() - 0.5, "YXZ");
        transform.scale.set(width, width * (0.7 + 0.4 * rand()), width);
        transform.updateMatrix();
        const sun = T.MathUtils.clamp(0.33 + v * 0.32 + (shrub ? 0.06 : (center.y - 6.4) * 0.074), 0, 1);
        tint
          .copy(deep)
          .lerp(light, sun)
          .multiplyScalar((0.61 + rand() * 0.67) * (1 + v * 0.28));
        leaves.setMatrixAt(leaves.count, transform.matrix);
        leaves.setColorAt(leaves.count++, tint);
      }
    }

    const trunk = timber.limb(
      [
        new V(0, -0.19, 0),
        new V(0, 0.56, 0.07),
        new V(lean * 0.23, 1.74, 0.17),
        new V(lean * 0.14, 2.94, -0.11),
        new V(-lean * 0.24, 4.47, 0.11),
        new V(lean * 0.32, 6.45, -0.42),
        new V(lean * 0.21, 8.65, 0.23),
      ],
      0.48,
      0.075,
      28,
      detail ? 19 : 12,
    );
    for (let j = 0; j < 9; j++) {
      const a = (j * tau) / 9;
      timber.limb(
        [new V(0, 0.77, 0), radial(a, 0.46, 0.22), radial(a + 0.3, 1.27, -0.11)],
        0.19,
        0.035,
        5,
        6,
      );
    }
    const phase = rand() * tau;
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + phase + rand() * 0.34;
      const fork = trunk.getPointAt(0.27 + i * 0.056);
      const reach = (4.6 - i * 0.24) * (0.86 + 0.25 * rand());
      const end = radial(a, reach, 4.96 + i * 0.38 + rand() * 0.72);
      const limb = timber.limb(
        [
          fork,
          fork
            .clone()
            .lerp(end, 0.31)
            .add(radial(a + 1.2, 0.34, 0.02)),
          fork
            .clone()
            .lerp(end, 0.64)
            .add(radial(a - 0.8, 0.21, 0.38)),
          end,
        ],
        0.21 - 0.01 * i,
        0.031,
        detail ? 10 : 6,
        detail ? 9 : 6,
      );
      for (let j = 0; j < 4; j++) {
        const root = limb.getPointAt(0.38 + 0.15 * j);
        const direction = j === 3 ? a : a + (j % 2 ? 1 : -1) * (1.03 + rand() * 0.53);
        const tip = root.clone().add(radial(direction, 0.94 + rand() * 0.72, 0.84 + rand() * 0.73));
        timber.limb(
          [
            root,
            root
              .clone()
              .lerp(tip, 0.6)
              .add(radial(a, 0.18, 0.23)),
            tip,
          ],
          0.065,
          0.014,
          4,
          5,
        );
        cluster(tip, 1.01 + rand() * 0.47, detail ? 24 : 13);
      }
    }
    cluster(new V(0.1, 9.46, 0.11), 1.49, 24);

    // Group stones by their strata and bury their lower faces in the soil.
    group.add(timber.mesh(wood), leaves);
    if (rockery) {
      const stones = new T.InstancedMesh(rock, stone, 14);
      stones.count = 0;
      for (let i = 0; i < (rear ? 5 : 14); i++) {
        const large = i < 3;
        const width = large ? 0.56 - i * 0.09 : 0.16 + rand() * 0.21;
        const h = large ? 1.2 - i * 0.29 : width * (0.46 + rand() * 0.62);
        transform.position.set(
          large ? lean * (0.66 - i * 0.4) : (rand() - 0.5) * 2.54,
          0.23 * h,
          large ? 1.21 + i * 0.51 : (rand() - 0.5) * 4.62,
        );
        transform.scale.set(width, h, width * 0.78);
        transform.rotation.set(-0.14, rand() * 0.45, lean * 0.29);
        transform.updateMatrix();
        stones.setMatrixAt(stones.count, transform.matrix);
        stones.setColorAt(stones.count++, tint.set(0xd2d8c9).multiplyScalar(0.63 + rand() * 0.39));
      }
      group.add(stones);
    }
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4;
      const r = 0.54 + 0.41 * rand();
      const radius = 0.26 + 0.42 * rand();
      cluster(new V(r * Math.cos(a), radius * 0.54, 2.05 * r * Math.sin(a)), radius, detail ? 21 : 9, true);
    }
    for (let i = 0; i < (detail ? 180 : 75); i++) {
      cluster(new V(2.8 * rand() - 1.4, 0.103, 5 * rand() - 2.5), 0.24, 1, true);
    }
    for (const m of group.children) m.castShadow = m.receiveShadow = true;
    const lod = new T.LOD();
    lod.position.set(x, y, z);
    group.scale.setScalar(scale);
    lod.addLevel(group, 0).addLevel(new T.Group(), rear ? 360 : 465, 0.08);
    parent.add(lod);
    return lod;
  }

  return bed;
}
