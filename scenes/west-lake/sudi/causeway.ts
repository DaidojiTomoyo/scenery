import * as T from "three";
import { createWillow } from "@/models/vegetation/willow";
import { randomSource } from "@/shared/random";
import { bridgeZ } from "../config/waypoints";
import { createGarden } from "./garden";
import { createBridge } from "@/models/architecture/bridge";
import type { Pavilion } from "@/models/architecture/pavilion";
import { meadowDetails } from "./meadow";
import { paving } from "@/models/materials/paving";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { sedgeMap, turf } from "@/models/materials/ground";
import { bankBatch } from "@/shared/instances";

const westTrees = [-78, -67, -49, -12, 2.3, 13, 26, 35, 44];
const eastTrees = [-81, -73, -66, -54, -46, -11, -4, 6, 15, 26, 37, 46];

// Soil, grass roots and stones follow the same undulating bank profile.
function shore(z: number, side: number) {
  return 3.7 + 0.17 * Math.sin(z * 0.88 + side) + 0.08 * Math.cos(z * 2.6 - side);
}

function meadow(from: number, to: number) {
  const positions: number[] = [],
    uvs: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const rows = (to - from) * 2;
  for (const side of [-1, 1]) {
    const trees = side < 0 ? westTrees : eastTrees;
    for (let row = 0; row <= rows; row++) {
      const z = from + row / 2;
      const bank = shore(z, side);
      const tree = Math.min(...trees.map((t) => (t - z) ** 2));
      const section = [
        [2.47, 0.595, 0.25],
        [2.59, 0.598, 0.48],
        [2.77, 0.605, 1],
        [3.1, 0.608 + 0.014 * Math.cos(z * 4), 1],
        [bank - 0.19, 0.587, 0.88],
        [bank, 0.47, 0.52],
        [bank + 0.29, -0.17, 0.26],
      ];
      for (let i = 0; i < section.length; i++) {
        const [x, y, value] = section[i];
        const n = positions.length / 3;
        const ao = value * (1 - 0.72 * Math.exp(-3 * (tree + (x - 3.18) ** 2)));
        positions.push(side * x, y, z);
        colors.push(ao, ao, ao);
        uvs.push(i / (section.length - 1), z / 3);
        if (row && i) {
          const a = n - section.length;
          if (side > 0) indices.push(a - 1, n - 1, n, a - 1, n, a);
          else indices.push(a - 1, n, n - 1, a - 1, a, n);
        }
      }
    }
    // Close the soil at the two bridge abutments and both ends of the causeway.
    const stride = 7;
    const first = positions.length / 3 - (rows + 1) * stride;
    for (const row of [0, rows]) {
      const bottom = positions.length / 3;
      positions.push(side * 2.47, -0.17, row === 0 ? from : to);
      colors.push(0.24, 0.21, 0.16);
      uvs.push(0, 0);
      for (let i = 0; i < stride - 1; i++) {
        const a = first + row * stride + i;
        if ((row === 0) === side > 0) indices.push(bottom, a, a + 1);
        else indices.push(bottom, a + 1, a);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Give each edging stone a worn arris and a recessed joint at either end.
function edging(from: number, to: number, material: T.Material) {
  const random = randomSource(170 + from);
  const n = Math.ceil((to - from) / 0.92);
  const geometry = new T.BoxGeometry(0.165, 0.114, 1, 1, 2, 1);
  const pos = geometry.attributes.position;
  const { uv, normal } = geometry.attributes;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) === 0) pos.setY(i, 0.048);
    else if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * 0.89);
      pos.setZ(i, pos.getZ(i) * 0.98);
    }
    // One metre of stone per texture, regardless of which face is visible.
    const u = normal.getX(i) ? pos.getY(i) : pos.getX(i);
    const v = normal.getZ(i) ? pos.getY(i) : pos.getZ(i) * 0.92;
    uv.setXY(i, 0.47 + u, 0.5 + v);
  }
  geometry.computeVertexNormals();
  const blocks = new T.InstancedMesh(geometry, material, n * 2);
  const color = new T.Color(),
    obj = new T.Object3D();
  let index = 0;
  for (const x of [-2.5, 2.5]) {
    let start = from;
    for (let i = 1; i <= n; i++) {
      const end = i === n ? to : from + ((to - from) * i) / n + (random() - 0.5) * 0.21;
      obj.scale.set(1, 1, end - start - 0.007);
      obj.position.set(x, 0.608 + random() * 0.005, (start + end) / 2);
      obj.rotation.y = random() < 0.5 ? 0 : Math.PI;
      obj.updateMatrix();
      blocks.setMatrixAt(index, obj.matrix);
      blocks.setColorAt(index++, color.set(0xf9f6e9).multiplyScalar(0.78 + 0.5 * random()));
      start = end;
    }
  }
  blocks.receiveShadow = true;
  return blocks;
}

class BankLOD extends T.LOD {
  override update(camera: T.Camera) {
    // The lake's mirrored camera has a different zoom. Reuse the main pass
    // selection so it cannot reset the hysteresis when the user zooms.
    if (camera.matrixWorld.elements[13] >= 0) super.update(camera);
  }
}

function plants(group: T.Group, stone: T.MeshLambertMaterial) {
  const rand = randomSource(4538);
  const color = new T.Color(),
    obj = new T.Object3D();
  const rough = rockGeometry(10, 7);
  const simple = rockGeometry(6, 4);
  const blades = new T.PlaneGeometry(1, 1);
  blades.translate(0, 0.5, 0);
  // Upward-facing normals keep adjoining planes evenly lit as the viewer turns.
  const normals = blades.attributes.normal;
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
  const grass = new T.MeshLambertMaterial({
    map: sedgeMap(rand),
    alphaToCoverage: true,
    alphaTest: 0.17,
    side: T.DoubleSide,
    emissive: 0x151b08,
  });
  // Both sides of an upright spray should sample light from the sky.
  grass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\nnormal *= faceDirection;",
    );
  };
  // Both banks share one batch per ~10 m stretch. Local origins let Three.js
  // select detail per camera (including zoom) and cull offscreen stretches.
  const banks = [
    [-84, -44],
    [-14, 48],
  ].map(([from, to]) => {
    const count = Math.round((to - from) / 10);
    const length = (to - from) / count;
    const sections = Array.from({ length: count }, (_, i) => ({
      center: from + (i + 0.5) * length,
      rocks: bankBatch(),
      dense: bankBatch(),
      sparse: bankBatch(),
    }));
    return { from, to, sections, at: (z: number) => sections[Math.floor((z - from) / length)] };
  });
  const green = new T.Color(0xc9ecd1);
  const onDock = (side: number, z: number) => side < 0 && Math.abs(z - 20) < 1.32;
  for (const side of [-1, 1]) {
    for (const { from, to, at } of banks) {
      for (let z = from + 0.15; z < to; z += 0.32 + rand() * 0.31) {
        if (onDock(side, z)) continue;
        const section = at(z);
        const r = 0.19 + rand() * 0.26;
        obj.position.set(side * (shore(z, side) + rand() * 0.39), 0.28 + rand() * 0.14, z - section.center);
        obj.scale.set(r * 1.32, r * (0.72 + rand() * 0.43), r * (1.21 + rand() * 0.69));
        obj.rotation.set((rand() - 0.5) * 0.52, rand() * Math.PI, (rand() - 0.5) * 0.33);
        obj.updateMatrix();
        section.rocks.push(obj.matrix, color.set(0xf5f3ed).multiplyScalar(0.58 + rand() * 0.57));
      }
      // Jittered rows keep the bank carpeted without isolated crossed cards.
      // Six strips span the verge, ten rows run along each metre of shoreline.
      const trees = side < 0 ? westTrees : eastTrees;
      for (let i = 0; i < (to - from) * 60; i++) {
        const z = from + (Math.floor(i / 6) + rand()) / 10;
        if (onDock(side, z)) continue;
        const section = at(z);
        const offset = ((i % 6) + rand()) / 6;
        const x = side * (2.57 + offset * (shore(z, side) - 2.7));
        const density = 0.66 + 0.2 * Math.sin(2 * z) + 0.2 * Math.cos(z * 1.1 + offset * 6);
        const h = 0.145 + density * (0.04 + 0.2 * rand()) * (0.5 + offset);
        const width = 0.4 + rand() * 0.19;
        const angle = rand() * Math.PI;
        let distance = Infinity;
        for (const tree of trees) distance = Math.min(distance, Math.abs(tree - z));
        const roots = T.MathUtils.smoothstep(distance + Math.abs(Math.abs(x) - 3.18), 0.16, 0.98);
        color
          .set(0xfff4da)
          .lerp(green, rand())
          .multiplyScalar((0.68 + rand() * 0.59) * (0.43 + 0.57 * roots));
        obj.position.set(x, 0.578 - 0.033 * offset ** 5, z - section.center);
        obj.scale.set(width, h * (0.65 + roots * 0.35), 1);
        obj.rotation.set(0, angle, 0);
        obj.updateMatrix();
        section.dense.push(obj.matrix, color);
        if ((i + Math.floor(i / 6)) % 4 === 0) section.sparse.push(obj.matrix, color);
      }
    }
  }
  function addLevels(z: number, near: T.InstancedMesh, mid: T.InstancedMesh, limit: number) {
    const lod = new BankLOD();
    lod.position.z = z;
    const hidden = new T.Group();
    mid.visible = hidden.visible = false;
    lod.addLevel(near, 0).addLevel(mid, 15, 0.08).addLevel(hidden, limit, 0.08);
    group.add(lod);
  }
  const accents = meadowDetails(shore);
  for (const { sections, from, to } of banks) {
    for (const { center, rocks, dense, sparse } of sections) {
      const near = rocks.mesh(rough, stone);
      near.castShadow = true;
      near.add(accents(center, (to - from) / sections.length));
      addLevels(center, near, rocks.mesh(simple, stone), 56);
      addLevels(center, dense.mesh(blades, grass), sparse.mesh(blades, grass), 32);
    }
  }
}

function boardwalk(group: T.Group, pavilion: Pavilion) {
  const wood = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 100);
  const plank = new T.Object3D();
  const rand = randomSource(577);
  let k = 0;
  function piece(x: number, y: number, z: number, w: number, h: number, d: number, hex: number) {
    plank.position.set(x, y, z);
    plank.scale.set(w, h, d);
    plank.updateMatrix();
    wood.setMatrixAt(k, plank.matrix);
    wood.setColorAt(k++, new T.Color(hex).multiplyScalar(0.61 + 0.45 * rand()));
  }
  for (let i = 0; i < 50; i++) piece(-2.625 - i * 0.25, 0.58, 20, 0.245, 0.14, 2.45, 0x936945);
  for (const z of [18.94, 21.06]) {
    piece(-9, 0.43, z, 12.9, 0.21, 0.22, 0x604830);
    piece(-9.38, 1.47, z, 11.65, 0.11, 0.12, 0x814124);
    piece(-9.38, 1.04, z, 11.65, 0.08, 0.08, 0x814124);
    for (let i = 0; i < 8; i++) {
      const x = -3.68 - i * 1.63;
      piece(x, 0.64, z, 0.16, 2.06, 0.16, 0x864629);
      piece(x, 1.69, z, 0.2, 0.08, 0.2, 0x403b36);
    }
  }
  wood.count = k;
  wood.castShadow = wood.receiveShadow = true;
  pavilion.position.set(-18, 0.65, 20);
  pavilion.rotation.y = Math.PI / 2;
  group.add(wood, pavilion);
}

export async function createCauseway(pavilion: Pavilion, yieldTask: () => Promise<void>) {
  const group = new T.Group();
  const pathMap = paving();
  const stone = new T.MeshLambertMaterial({ map: pathMap, bumpMap: pathMap, bumpScale: 0.009 });
  const earth = turf();
  const base = new T.MeshLambertMaterial({ color: 0x625f4e });
  const rocks = bankStone(randomSource(4538));
  const curb = new T.MeshLambertMaterial({
    color: 0xfffef8,
    map: rocks.map,
    bumpMap: rocks.map,
    bumpScale: 0.004,
  });
  for (const [from, to] of [
    [-84, -44],
    [-14, 48],
  ]) {
    const length = to - from;
    const center = (to + from) / 2;
    const ground = new T.Mesh(new T.BoxGeometry(5.03, 1, length), base);
    ground.position.set(0, 0.05, center);
    const verge = new T.Mesh(meadow(from, to), earth);
    const surface = new T.PlaneGeometry(5, length);
    const uv = surface.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) * length) / 10);
    const path = new T.Mesh(surface, stone);
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.65, center);
    group.add(edging(from, to, curb));
    ground.receiveShadow = path.receiveShadow = verge.receiveShadow = true;
    group.add(ground, verge, path);
  }
  const bridge = createBridge();
  bridge.position.z = bridgeZ;
  group.add(bridge);
  await yieldTask();
  plants(group, rocks);
  boardwalk(group, pavilion.clone());
  await yieldTask();
  const willows = [createWillow(49), createWillow(81), createWillow(365)];
  for (const [i, z] of eastTrees.entries()) {
    const tree = willows[i % 3].clone();
    tree.position.set(3.22, 0.58, z);
    tree.scale.setScalar(0.95 + 0.14 * Math.cos(i * 45));
    tree.rotation.y = Math.PI + 0.7 * Math.sin(i);
    group.add(tree);
  }
  for (const [i, z] of westTrees.entries()) {
    const tree = willows[(i + 1) % 3].clone();
    tree.position.set(-3.16, 0.57, z);
    tree.rotation.y = 0.5 * Math.cos(i);
    tree.scale.setScalar(0.98 + 0.08 * Math.sin(i));
    group.add(tree);
  }
  group.add(createGarden(willows, pathMap));
  return { group, willows, pathMap };
}
