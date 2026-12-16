import * as T from "three";
import { randomSource } from "@/shared/random";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { Grove } from "@/models/vegetation/grove";
import { leifeng } from "@/scenes/west-lake/config/geography";

const { cos, sin, hypot, min, max } = Math;
const { smoothstep, lerp } = T.MathUtils;
const tau = 2 * Math.PI;

// The tower and gatehouses share a single transform in createPagoda(). These
// three footprints are relative to the centre of the hill, after that turn.
const terraces = [
  [0, 0, 15.6, 24.55],
  [11.67, -26.68, 7.3, 23.06],
  [-32.19, 20.1, 8.1, 21.57],
];

function fromShore(x: number, z: number) {
  return z + 80 - max(-0.364 * (x + 10), 0.064 * (x + 10));
}

function ground(x: number, z: number) {
  const r = hypot(x / 113, z / 73) + 0.035 * sin(0.1 * x + 0.11 * z) + 0.027 * cos(0.074 * x - 0.18 * z);
  const inland = fromShore(x, z);
  const warp =
    1.32 * sin(x * 0.139 + z * 0.076) +
    1.11 * cos(x * 0.073 - z * 0.19) +
    0.59 * sin(0.34 * x) * cos(0.27 * z) +
    0.24 * sin(0.87 * z + 0.41 * x);
  let y = (24.9 + warp) * (1 - smoothstep(r, 0.13, 1.03)) * smoothstep(inland, 6, 27);
  for (const [cx, cz, radius, level] of terraces) {
    const dist = hypot(x - cx, z - cz);
    y = lerp(level, y, smoothstep(dist, radius, radius + 11));
  }
  return y;
}

function clearance(x: number, z: number) {
  let gap = Infinity;
  for (const [cx, cz, r] of terraces) gap = min(gap, hypot(x - cx, z - cz) - r);
  return gap;
}

export function pagodaHill(trees: T.Texture, turf: T.Texture) {
  const group = new T.Group();
  group.position.set(leifeng[0], 0, leifeng[1]);
  const rand = randomSource(699);
  const canopy = new Grove(ground);
  const matrix = new T.Object3D();
  const stone = bankStone(randomSource(23));
  const rocks = new T.InstancedMesh(rockGeometry(6, 4), stone, 380);
  const timber = new T.InstancedMesh(
    new T.CylinderGeometry(0.48, 1, 1, 5, 1, true),
    new T.MeshLambertMaterial({ color: 0x584733 }),
    410 * 4,
  );
  timber.count = rocks.count = 0;
  const soil = new T.PlaneGeometry(248, 168, 124, 84).rotateX(-Math.PI / 2);
  const { position, uv } = soil.attributes;
  const colors = new T.Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    const y = ground(x, z);
    const crest = 0.5 + 0.21 * sin(x * 0.18 + z * 0.13) + 0.18 * cos(z * 0.32) + 0.11 * rand();
    const ao = (0.45 + 0.63 * smoothstep(clearance(x, z), -1, 4)) * (0.82 + 0.28 * rand());
    position.setY(i, y);
    uv.setXY(i, x * 0.82, z * 0.82);
    colors.setXYZ(i, ao * (0.58 + 0.21 * crest), ao * (1.13 + 0.23 * crest), ao * (1.46 + 0.51 * crest));
  }
  // Bake short-range canopy and rock shadows into the vertices of the terrain.
  function shade(x: number, z: number, r: number) {
    const col = Math.round(62 + x * 0.5),
      row = Math.round(42 + z * 0.5),
      n = Math.ceil(r * 0.5);
    for (let j = max(0, row - n); j <= min(84, row + n); j++) {
      for (let k = max(0, col - n); k <= min(124, col + n); k++) {
        const index = j * 125 + k;
        const occlusion = 0.5 + 0.5 * smoothstep(hypot(k * 2 - 124 - x, j * 2 - 84 - z), 0, r);
        const base = index * 3;
        for (let c = 0; c < 3; c++) colors.array[base + c] = max(0.19, colors.array[base + c] * occlusion);
      }
    }
  }
  soil.setAttribute("color", colors);
  soil.computeVertexNormals();
  const surface = new T.Mesh(soil, new T.MeshLambertMaterial({ vertexColors: true, map: turf }));
  surface.receiveShadow = true;
  group.add(surface);

  const up = new T.Vector3(0, 1, 0);
  function branch(a: T.Vector3, b: T.Vector3, radius: number) {
    const axis = b.clone().sub(a);
    matrix.position.copy(a).lerp(b, 0.5);
    matrix.scale.set(radius, axis.length(), radius);
    matrix.quaternion.setFromUnitVectors(up, axis.normalize());
    matrix.updateMatrix();
    timber.setMatrixAt(timber.count++, matrix.matrix);
  }

  const palette = [0xcad6ac, 0xc6dbce, 0xeff1ba, 0xf9e9a7, 0xc3dfa4, 0xd9ecce];
  // Broken groups of broad-leaf trees, with taller pines at the outside.
  for (let i = 0; i < 410; i++) {
    const x = rand() * 214 - 107,
      z = rand() * 138 - 69;
    const y = ground(x, z);
    const gap = clearance(x, z);
    if (y < 0.65 || gap < 1.6) continue;
    const pine = rand() < 0.21;
    let h = min(3 + gap * 0.48, 4.7 + rand() * 6.1 + (pine ? 2.7 : 0));
    // Keep the two views from the pier and Su Causeway clear of tall crowns.
    if (z < 0 && Math.abs(x - z * 0.095) < 20) h = min(h, 2.6 + (z + 107) * 0.235 - y);
    if (x < 0 && z < 0 && Math.abs(x - z * 1.16) < 23) h = min(h, 28.1 - y);
    if (h < 2.1) continue;
    const width = h * (pine ? 0.57 : 0.74 + rand() * 0.36);
    const root = new T.Vector3(x, y - 1.25, z);
    const joint = new T.Vector3(x + 0.45 * rand(), y + h * 0.33, z + 0.43 * rand());
    const tint = palette[Math.floor(rand() * palette.length)];
    branch(root, joint, 0.038 * h);
    for (let j = 0; j < 3; j++) {
      const a = 2.4 * j + x;
      const spread = j === 0 ? 0 : width * (0.18 + rand() * 0.17);
      const px = x + cos(a) * spread,
        pz = z + sin(a) * spread;
      const height = h * (j === 0 ? 0.84 : 0.32 + rand() * 0.22);
      branch(joint, new T.Vector3(px, y + h * 0.47, pz), 0.017 * h);
      canopy.add(px, y + h * 0.115, pz, width * (j === 0 ? 1.05 : 0.73), height, tint, pine && !j);
    }
    shade(x, z, width * 0.72);
  }
  // Small outcrops emerge from the slope, surrounded by lower undergrowth.
  for (let i = 0; i < 165; i++) {
    const cx = rand() * 212 - 106,
      cz = rand() * 112 - 67;
    for (let j = 0; j < 7; j++) {
      const x = cx + rand() * 11 - 5.5,
        z = cz + rand() * 7 - 3.5;
      const y = ground(x, z);
      if (y < 0.53 || clearance(x, z) < -0.95) continue;
      const r = 0.8 + rand() * 1.98;
      if (j < 2) {
        matrix.position.set(x, y - 0.32 * r, z);
        matrix.scale.set(r, r * (0.31 + rand() * 0.42), r * 0.81);
        matrix.rotation.set(rand() * 0.42, rand() * tau, rand() * 0.21);
        matrix.updateMatrix();
        rocks.setMatrixAt(rocks.count, matrix.matrix);
        rocks.setColorAt(rocks.count++, new T.Color(0xb8b991).multiplyScalar(0.85 + rand() * 0.57));
      } else {
        canopy.add(x, y - r * 0.45, z, r * 2.32, r * 1.64, palette[j - 2], false, true);
      }
      shade(x, z, r * 1.22);
    }
  }

  // Stagger low evergreen cover between trunks. A jittered grid avoids the
  // large bare gaps left by independent random placement, especially below
  // the gatehouse on the steep, lake-facing slope.
  function thicket(x: number, z: number, width: number, height: number, pine: boolean) {
    const y = max(0.48, ground(x, z));
    const gap = clearance(x, z);
    const inland = fromShore(x, z);
    if (inland < 8 || gap < -0.9) return;
    const depth = z + 107;
    const tower = Math.abs(x - z * 0.095);
    const hall = Math.abs(x + 10 - depth * 0.27);
    let top = y + height;
    if (z < 0 && tower < 9 + 0.5 * width) top = min(top, 2.1 + depth * 0.245);
    if (z < -27 && hall < 5 + 0.38 * width) top = min(top, 2.15 + depth * 0.28);
    if (x < 0 && z < 0 && Math.abs(x - z * 1.16) < 18) top = min(top, 28.2);
    if (top < y + 0.4) return;
    const spread = min(width, 4.5 + 1.3 * gap, (inland - 4) * 1.7);
    const tint = palette[Math.floor(rand() * palette.length)];
    canopy.add(x, y - 1, z, spread, top - y + 1, tint, pine, true);
    shade(x, z, 0.56 * spread);
  }
  for (let row = -70; row < 17; row += 4.1) {
    for (let col = -104; col < 103; col += 4.5) {
      const x = col + rand() * 3.9,
        z = row + rand() * 3.8;
      const inland = fromShore(x, z);
      if (inland < 8 || (ground(x, z) < 0.48 && inland > 26)) continue;
      const pine = rand() < 0.17;
      const canopyDepth = 0.63 + 0.37 * smoothstep(inland, 8, 23);
      const height = (2.4 + rand() * 4.6 + (pine ? 3 : 0) + sin(x * 0.24 + z * 0.15)) * canopyDepth;
      thicket(x, z, (pine ? 4.6 : 7.1) + rand() * 3.6, height, pine);
    }
  }

  // Cove of smaller shrubs against the masonry, with taller pines around the sides.
  for (const [cx, cz, r] of terraces) {
    for (let i = 0; i < 36; i++) {
      const a = (tau * (i + rand() * 0.6)) / 36;
      const reach = r + rand() * 3.9;
      const x = cx + cos(a) * reach,
        z = cz + sin(a) * reach;
      const pine = sin(a) > -0.22 && i % 5 === 0;
      thicket(x, z, 3.5 + rand() * 3.5, pine ? 5.8 + rand() * 2.6 : 1.35 + rand() * 2.55, pine);
    }
  }
  for (const [x, z, h] of [
    [20, -24, 9],
    [24, -31, 10],
    [6, -21, 7],
    [-24, -14, 10],
    [-42, 13, 8],
  ]) {
    thicket(x, z, 6, h, true);
  }
  group.add(rocks, timber, canopy.mesh(trees));
  return group;
}
