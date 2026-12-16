import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { forestMaterial } from "@/models/materials/forest";
import { turf } from "@/models/materials/ground";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { ridgeForest } from "@/models/vegetation/ridge";
import { assetUrl } from "@/shared/assets";
import { randomSource } from "@/shared/random";
import { islands, landmarks, water, type Point } from "../config/layout";
import { buildRelief, loadGrid } from "./relief";

function createStoneBanks() {
  const rand = randomSource(1751);
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  function addRing(ring: readonly Point[], topY: number, botY: number) {
    let dist = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const start = positions.length / 3;
      positions.push(a[0], botY, a[1], b[0], botY, b[1], b[0], topY, b[1], a[0], topY, a[1]);
      uvs.push(dist * 0.25, 0, (dist + seg) * 0.25, 0, (dist + seg) * 0.25, 0.8, dist * 0.25, 0.8);
      // Natural waterline darkening at base of granite embankment
      colors.push(0.62, 0.62, 0.6, 0.62, 0.62, 0.6, 0.96, 0.95, 0.92, 0.96, 0.95, 0.92);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      dist += seg;
    }
  }

  addRing(water.kunmingNorth, 0.95, -1.5);
  addRing(water.kunmingSouth, 0.95, -1.5);
  addRing(islands.zhichun, 1.02, -1.5);
  addRing(islands.zhichunWest, 0.94, -1.5);
  for (const seg of islands.westCauseway) addRing(seg, 0.95, -1.5);

  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const stoneMat = bankStone(rand);
  stoneMat.side = T.DoubleSide;
  if (stoneMat.map) {
    stoneMat.map.wrapS = stoneMat.map.wrapT = T.RepeatWrapping;
  }
  const wallMesh = new T.Mesh(geom, stoneMat);
  wallMesh.receiveShadow = true;

  const group = new T.Group();
  group.add(wallMesh);

  // Painterly textured turf caps for islands
  const turfMat = turf();
  if (turfMat.map) turfMat.map.wrapS = turfMat.map.wrapT = T.RepeatWrapping;
  for (const ring of [islands.zhichun, islands.zhichunWest, ...islands.westCauseway]) {
    if (ring.length < 3) continue;
    const shape = new T.Shape();
    shape.moveTo(ring[0][0], -ring[0][1]);
    for (let i = 1; i < ring.length; i++) shape.lineTo(ring[i][0], -ring[i][1]);
    shape.closePath();
    const g = new T.ShapeGeometry(shape);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as T.BufferAttribute;
    const uv = g.attributes.uv as T.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) * 0.08, pos.getZ(i) * 0.08);
      const v = 0.84 + 0.14 * Math.sin(pos.getX(i) * 0.17 + pos.getZ(i) * 0.13);
      col[i * 3] = v;
      col[i * 3 + 1] = v * 1.02;
      col[i * 3 + 2] = v * 0.94;
    }
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    const cap = new T.Mesh(g, turfMat);
    cap.position.y = 0.95;
    cap.receiveShadow = true;
    group.add(cap);
  }

  // Natural decorative Taihu / lakeside rocks lining Zhichun islands
  const rockGeo = rockGeometry(8, 6);
  const rockSpots: [number, number][] = [];
  for (const ring of [islands.zhichun, islands.zhichunWest]) {
    for (let i = 0; i < ring.length; i += 2) rockSpots.push([ring[i][0], ring[i][1]]);
  }
  const rocks = new T.InstancedMesh(rockGeo, stoneMat, rockSpots.length);
  const dummy = new T.Object3D();
  for (let i = 0; i < rockSpots.length; i++) {
    const [rx, rz] = rockSpots[i];
    dummy.position.set(rx, 0.62 + rand() * 0.28, rz);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(0.9 + rand() * 1.1, 0.55 + rand() * 0.5, 0.8 + rand() * 1.0);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.castShadow = rocks.receiveShadow = true;
  group.add(rocks);

  return group;
}

export async function createTerrain(environment: Environment, signal: AbortSignal) {
  const data = await loadGrid(signal);
  signal.throwIfAborted();
  const { patches, height, sampleRaw } = buildRelief(data);
  const terrain = new T.Group();
  const surface = forestMaterial(environment, "terrain");
  for (const patch of patches) terrain.add(new T.Mesh(patch, surface));

  if (data) {
    const stand = ridgeForest(height, randomSource(816), [-3200, -2400, 1200, 1000]);
    const crown = forestMaterial(environment, "crest");
    crown.side = T.DoubleSide;
    terrain.add(new T.Mesh(stand, crown));
  }

  terrain.add(createStoneBanks());

  // Borrowed-scenery landmark: Yufeng Pagoda atop Jade Spring Hill (玉泉山玉峰塔)
  void import("three/addons/loaders/GLTFLoader.js")
    .then(async ({ GLTFLoader }) => {
      const res = await fetch(assetUrl("/summer-palace/models/yufeng-pagoda.glb"), { signal });
      if (!res.ok) return;
      const { scene } = await new GLTFLoader().parseAsync(await res.arrayBuffer(), "");
      signal.throwIfAborted();
      const [yx, yz] = landmarks.yufengPagoda;
      const peakY = Math.max(85, sampleRaw(yx, yz) - 1.5);
      scene.position.set(yx, peakY, yz);
      terrain.add(scene);
    })
    .catch(() => undefined);

  return { terrain, height, sampleRaw };
}
