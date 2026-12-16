import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { forestMaterial } from "@/models/materials/forest";
import { sedgeMap, turf } from "@/models/materials/ground";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { ridgeForest } from "@/models/vegetation/ridge";
import { assetUrl } from "@/shared/assets";
import { bankBatch } from "@/shared/instances";
import { randomSource } from "@/shared/random";
import { islands, landmarks, water, type Point } from "../config/layout";
import { applyArchitecturalWeathering, enhanceImperialModel, type ImperialTextures } from "../core/materials";
import { buildRelief, loadGrid } from "./relief";

function createStoneBanks(tex: ImperialTextures) {
  const rand = randomSource(1751);
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const capPos: number[] = [];
  const capUv: number[] = [];
  const capIdx: number[] = [];
  const bollardSpots: [number, number][] = [];

  function addRing(
    ring: readonly Point[],
    topY: number,
    botY: number,
    copingWidth: number,
    addBollards = false,
    skipSeg?: (ax: number, az: number, bx: number, bz: number) => boolean,
  ) {
    let dist = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (seg < 0.2) continue;
      if (skipSeg?.(a[0], a[1], b[0], b[1])) {
        dist += seg;
        continue;
      }
      const ux = (b[0] - a[0]) / seg;
      const uz = (b[1] - a[1]) / seg;
      const nx = -uz;
      const nz = ux;

      // Vertical Beijing granite ashlar embankment wall with damp waterline darkening
      const start = positions.length / 3;
      positions.push(a[0], botY, a[1], b[0], botY, b[1], b[0], topY, b[1], a[0], topY, a[1]);
      uvs.push(dist * 0.28, 0, (dist + seg) * 0.28, 0, (dist + seg) * 0.28, 0.72, dist * 0.28, 0.72);
      colors.push(0.42, 0.46, 0.4, 0.42, 0.46, 0.4, 0.98, 0.97, 0.94, 0.98, 0.97, 0.94);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);

      // Thick weathered granite coping curb (条石压顶)
      const cw = copingWidth;
      const cStart = capPos.length / 3;
      const cy = topY + 0.045;
      capPos.push(
        a[0] - nx * cw * 0.5,
        cy,
        a[1] - nz * cw * 0.5,
        b[0] - nx * cw * 0.5,
        cy,
        b[1] - nz * cw * 0.5,
        b[0] + nx * cw * 0.5,
        cy,
        b[1] + nz * cw * 0.5,
        a[0] + nx * cw * 0.5,
        cy,
        a[1] + nz * cw * 0.5,
      );
      capUv.push(dist * 0.34, 0, (dist + seg) * 0.34, 0, (dist + seg) * 0.34, 0.24, dist * 0.34, 0.24);
      capIdx.push(cStart, cStart + 1, cStart + 2, cStart, cStart + 2, cStart + 3);

      if (addBollards && seg > 4) {
        const n = Math.floor(seg / 5.5);
        for (let k = 1; k < n; k++) {
          const t = k / n;
          bollardSpots.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      dist += seg;
    }
  }

  // Skip the OSM cutout of the Marble Boat hull so its white marble hull meets open water cleanly
  const isMarbleBoatHull = (ax: number, az: number, bx: number, bz: number) => {
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    return mx > -379 && mx < -364 && mz > -550 && mz < -515;
  };
  // Skip rigid coping inside the tight 2.8m reed creek between zhichun & zhichunWest so it reads as a natural reed-lined garden cove
  const isZhichunCreek = (ax: number, az: number, bx: number, bz: number) => {
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    return mx > 426 && mx < 439 && mz > -406 && mz < -371;
  };

  addRing(water.kunmingNorth, 0.96, -1.5, 0.55, false, isMarbleBoatHull);
  addRing(water.kunmingSouth, 0.96, -1.5, 0.55);
  addRing(islands.zhichun, 0.96, -1.5, 0.45, true, isZhichunCreek);
  addRing(islands.zhichunWest, 0.92, -1.5, 0.34, false, isZhichunCreek);
  for (const seg of islands.westCauseway) addRing(seg, 0.95, -1.5, 0.45);

  const wallGeom = new T.BufferGeometry();
  wallGeom.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  wallGeom.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  wallGeom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  wallGeom.setIndex(indices);
  wallGeom.computeVertexNormals();

  const ashlarMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.ashlarMap,
    bumpMap: tex.ashlarMap,
    bumpScale: 0.044,
    roughness: 0.9,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(ashlarMat, { waterline: true, patinaStrength: 0.16 });
  const wallMesh = new T.Mesh(wallGeom, ashlarMat);
  wallMesh.receiveShadow = true;

  const capGeom = new T.BufferGeometry();
  capGeom.setAttribute("position", new T.Float32BufferAttribute(capPos, 3));
  capGeom.setAttribute("uv", new T.Float32BufferAttribute(capUv, 2));
  capGeom.setIndex(capIdx);
  capGeom.computeVertexNormals();

  const copingMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.ashlarMap,
    bumpMap: tex.ashlarMap,
    bumpScale: 0.032,
    roughness: 0.86,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(copingMat, { waterline: true, patinaStrength: 0.15 });
  const capMesh = new T.Mesh(capGeom, copingMat);
  capMesh.receiveShadow = true;

  const group = new T.Group();
  group.add(wallMesh, capMesh);

  // Low Beijing stone mooring bollards lining Zhichun Island embankment
  if (bollardSpots.length) {
    const postGeo = new T.CylinderGeometry(0.11, 0.135, 0.74, 8);
    postGeo.translate(0, 0.37, 0);
    const posts = new T.InstancedMesh(postGeo, copingMat, bollardSpots.length);
    const dummy = new T.Object3D();
    for (let i = 0; i < bollardSpots.length; i++) {
      dummy.position.set(bollardSpots[i][0], 1.02, bollardSpots[i][1]);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    }
    posts.castShadow = posts.receiveShadow = true;
    group.add(posts);
  }

  // Crisp, fine-grained turf caps for islands
  const turfMat = turf();
  turfMat.map!.wrapS = turfMat.map!.wrapT = T.RepeatWrapping;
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
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      uv.setXY(i, px * 0.44, pz * 0.22);
      const v = 0.82 + 0.15 * Math.sin(px * 0.13 + pz * 0.11);
      col[i * 3] = v * 0.96;
      col[i * 3 + 1] = v;
      col[i * 3 + 2] = v * 0.9;
    }
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    const cap = new T.Mesh(g, turfMat);
    cap.position.y = 0.94;
    cap.receiveShadow = true;
    group.add(cap);
  }

  // Natural shoreline boulders & dense swaying lakeside reeds/sedge softening all island rims & Zhichun creek
  const rocks = bankBatch();
  const reeds = bankBatch();
  const dummy = new T.Object3D();
  const tint = new T.Color();

  function dressShore(ring: readonly Point[], stepDist: number, reedChance: number, rockScale: number) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.5) continue;
      const ux = (b[0] - a[0]) / len;
      const uz = (b[1] - a[1]) / len;
      const turn = Math.atan2(ux, uz);
      for (let d = 0; d < len; d += stepDist) {
        const x = a[0] + ux * d + (rand() - 0.5) * 0.7;
        const z = a[1] + uz * d + (rand() - 0.5) * 0.7;
        // Skip rocks along the clean granite north-west viewing rim of Zhichun
        if (x > 437 && x < 452 && z < -405) continue;

        dummy.position.set(x, 0.08 + rand() * 0.26, z);
        dummy.rotation.set(rand() * 0.4, turn + rand() * 1.4, rand() * 0.35);
        dummy.scale.set(
          (0.55 + rand() * 0.8) * rockScale,
          (0.32 + rand() * 0.38) * rockScale,
          (0.55 + rand() * 0.75) * rockScale,
        );
        dummy.updateMatrix();
        rocks.push(dummy.matrix, tint.setScalar(0.54 + rand() * 0.42));

        if (rand() < reedChance) {
          dummy.position.set(x + (rand() - 0.5) * 0.9, 0.56 + rand() * 0.18, z + (rand() - 0.5) * 0.9);
          dummy.rotation.set(0, turn + (rand() - 0.5) * 1.8, 0);
          dummy.scale.set(1.4 + rand() * 1.2, 0.75 + rand() * 0.82, 1);
          dummy.updateMatrix();
          reeds.push(dummy.matrix, tint.setScalar(0.76 + rand() * 0.42));
        }
      }
    }
  }

  dressShore(islands.zhichun, 2.0, 0.9, 0.9);
  dressShore(islands.zhichunWest, 1.35, 0.96, 0.92);
  for (const seg of islands.westCauseway) dressShore(seg, 6.0, 0.65, 0.92);

  // Fill the narrow reed creek between zhichun & zhichunWest with lush overlapping water reeds
  for (let i = 0; i < 42; i++) {
    const cx = 429.5 + rand() * 6.5;
    const cz = -404 + rand() * 30;
    dummy.position.set(cx, 0.52 + rand() * 0.2, cz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(1.6 + rand() * 1.4, 0.9 + rand() * 0.85, 1);
    dummy.updateMatrix();
    reeds.push(dummy.matrix, tint.setScalar(0.72 + rand() * 0.4));
  }

  const rockMat = bankStone(rand);
  const reedMat = new T.MeshLambertMaterial({
    map: sedgeMap(rand),
    side: T.DoubleSide,
    alphaTest: 0.36,
  });
  const rockMesh = rocks.mesh(rockGeometry(9, 7), rockMat);
  rockMesh.castShadow = rockMesh.receiveShadow = true;
  const reedMesh = reeds.mesh(new T.PlaneGeometry(1, 1), reedMat);
  group.add(rockMesh, reedMesh);

  return group;
}

export async function createTerrain(
  environment: Environment,
  tex: ImperialTextures,
  night: { value: number },
  signal: AbortSignal,
) {
  const data = await loadGrid(signal);
  signal.throwIfAborted();
  const { patches, height, sampleRaw } = buildRelief(data);
  const terrain = new T.Group();
  const surface = forestMaterial(environment, "terrain");
  for (const patch of patches) terrain.add(new T.Mesh(patch, surface));

  if (data) {
    // Distant ridge silhouette trees ONLY on Jade Spring Hill & Western Hills —
    // EXCLUDE Longevity Hill so pale far-field ridge billboards NEVER poke through our near-field pine Grove!
    const stand = ridgeForest(
      height,
      randomSource(816),
      [-3200, -2400, 1200, 1000],
      (x, z) => x > -560 && x < 640 && z > -1100 && z < -420,
    );
    const crown = forestMaterial(environment, "crest");
    crown.side = T.DoubleSide;
    terrain.add(new T.Mesh(stand, crown));
  }

  terrain.add(createStoneBanks(tex));

  // Borrowed-scenery landmark: Yufeng Pagoda atop Jade Spring Hill (玉泉山玉峰塔)
  void import("three/addons/loaders/GLTFLoader.js")
    .then(async ({ GLTFLoader }) => {
      const res = await fetch(assetUrl("/summer-palace/models/yufeng-pagoda.glb?v=3"), { signal });
      if (!res.ok) return;
      const { scene } = await new GLTFLoader().parseAsync(await res.arrayBuffer(), "");
      signal.throwIfAborted();
      enhanceImperialModel(scene, tex, night);
      const [yx, yz] = landmarks.yufengPagoda;
      const peakY = Math.max(85, sampleRaw(yx, yz) - 1.5);
      scene.position.set(yx, peakY, yz);
      terrain.add(scene);
    })
    .catch(() => undefined);

  return { terrain, height, sampleRaw };
}
