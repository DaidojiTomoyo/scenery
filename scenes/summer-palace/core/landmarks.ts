import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { Grove } from "@/models/vegetation/grove";
import { createWillow } from "@/models/vegetation/willow";
import { assetUrl } from "@/shared/assets";
import { randomSource } from "@/shared/random";
import {
  axis,
  eastShorePath,
  islands,
  landmarks,
  longCorridor,
  polylineSample,
  shoreDeckY,
  zhichunCenter,
} from "../config/layout";

// Build procedural Beijing Imperial framing monuments:
// - 云辉玉宇牌坊 (lakeside painted 4-pillar ceremonial archway)
// - 排云门 (palace gatehouse on the lower central axis)
// - 智慧海 (summit glazed-tile Buddha hall crowning Longevity Hill)
function createAxisMonuments() {
  const group = new T.Group();
  const red = new T.MeshLambertMaterial({ color: 0x9c2c21 });
  const blue = new T.MeshLambertMaterial({ color: 0x224c5e });
  const gold = new T.MeshStandardMaterial({ color: 0xd9a126, roughness: 0.34, metalness: 0.12 });
  const green = new T.MeshStandardMaterial({ color: 0x2b6b4d, roughness: 0.36, metalness: 0.08 });
  const marble = new T.MeshLambertMaterial({ color: 0xe4e0d5 });

  // 1. 云辉玉宇牌坊 (4 pillars, 3 bays, triple gilded glazed eaves)
  const arch = new T.Group();
  arch.position.set(axis.yunhui[0], shoreDeckY, axis.yunhui[1]);
  for (const x of [-6.4, -2.6, 2.6, 6.4]) {
    const base = new T.Mesh(new T.BoxGeometry(1.1, 1.3, 1.1), marble);
    base.position.set(x, 0.65, 0);
    arch.add(base);
    const h = Math.abs(x) < 4 ? 8.8 : 7.4;
    const col = new T.Mesh(new T.CylinderGeometry(0.24, 0.27, h, 8), red);
    col.position.set(x, h / 2, 0);
    col.castShadow = true;
    arch.add(col);
  }
  const mainBeam = new T.Mesh(new T.BoxGeometry(13.6, 1.0, 0.65), blue);
  mainBeam.position.set(0, 6.6, 0);
  arch.add(mainBeam);
  const centerRoof = new T.Mesh(new T.BoxGeometry(6.6, 0.9, 2.6), gold);
  centerRoof.position.set(0, 9.2, 0);
  centerRoof.castShadow = true;
  arch.add(centerRoof);
  for (const sx of [-1, 1]) {
    const sideRoof = new T.Mesh(new T.BoxGeometry(4.6, 0.78, 2.2), gold);
    sideRoof.position.set(sx * 4.8, 7.8, 0);
    sideRoof.castShadow = true;
    arch.add(sideRoof);
  }
  group.add(arch);

  // 2. 排云门 (Paiyun Gate — grand imperial crimson gatehouse)
  const gate = new T.Group();
  gate.position.set(axis.paiyunGate[0], 2.2, axis.paiyunGate[1]);
  for (const sx of [-1, 1]) {
    const wing = new T.Mesh(new T.BoxGeometry(6.8, 5.2, 6.6), red);
    wing.position.set(sx * 6.0, 2.6, 0);
    wing.castShadow = wing.receiveShadow = true;
    gate.add(wing);
  }
  const lintel = new T.Mesh(new T.BoxGeometry(19.2, 1.5, 7.2), blue);
  lintel.position.set(0, 5.4, 0);
  gate.add(lintel);
  const gRoof = new T.Mesh(new T.ConeGeometry(13.2, 4.4, 4), gold);
  gRoof.rotation.y = Math.PI / 4;
  gRoof.scale.set(1.25, 1, 0.68);
  gRoof.position.set(0, 8.2, 0);
  gRoof.castShadow = true;
  gate.add(gRoof);
  group.add(gate);

  // 3. 智慧海 (Sea of Wisdom — glazed yellow & emerald masonry hall atop Longevity Hill)
  const hall = new T.Group();
  hall.position.set(axis.zhihuiHai[0], axis.zhihuiY, axis.zhihuiHai[1]);
  const plinth = new T.Mesh(new T.BoxGeometry(20, 4.5, 12.5), marble);
  plinth.position.y = -1.6;
  hall.add(plinth);
  const body = new T.Mesh(new T.BoxGeometry(17.5, 7.2, 10.2), gold);
  body.position.y = 4.2;
  body.castShadow = body.receiveShadow = true;
  hall.add(body);
  const trim = new T.Mesh(new T.BoxGeometry(18.2, 1.1, 10.8), green);
  trim.position.y = 7.8;
  hall.add(trim);
  const topRoof = new T.Mesh(new T.ConeGeometry(12.2, 4.2, 4), gold);
  topRoof.rotation.y = Math.PI / 4;
  topRoof.scale.set(1.28, 1, 0.72);
  topRoof.position.y = 10.3;
  topRoof.castShadow = true;
  hall.add(topRoof);
  group.add(hall);

  return group;
}

// Painterly Beijing lakeside weeping willows + Grove pine/cypress woodlands on Longevity Hill & islands
function createImperialTrees(environment: Environment, heightAt: (x: number, z: number) => number, mobile: boolean) {
  const group = new T.Group();
  const rand = randomSource(1750);

  // Graceful weeping willows framing Zhichun islands, East Shore, and Long Corridor waterfront
  const willowSpots: [number, number, number][] = [
    [458, -406, 1.05], // Zhichun north shore framing view
    [426, -382, 1.15], // zhichunWest islet (softens island edge)
    [424, -395, 0.95],
    [468, -372, 1.0],
    [474, -444, 1.1],
    [482, -295, 1.05],
    [486, -185, 1.15],
    [484, -45, 1.05],
    [478, 95, 1.0],
    [464, 215, 1.1],
    [-342, -504, 1.0],
    [-250, -514, 1.05],
    [115, -545, 1.05],
    [280, -578, 1.0],
    [422, -592, 1.05],
  ];
  for (const [i, [x, z, scale]] of willowSpots.entries()) {
    if (mobile && i > 4 && i % 2 === 1) continue;
    const w = createWillow(420 + i * 37, 0.88 * scale);
    w.position.set(x, shoreDeckY - 0.1, z);
    w.rotation.y = rand() * Math.PI * 2;
    group.add(w);
  }

  // Lush painterly pine & broadleaf groves using shared Grove + trees.webp
  const grove = new Grove(heightAt);
  const pineTints = [0x3d5c3b, 0x355336, 0x47683e, 0x2f4b32];
  const leafyTints = [0x517440, 0x5c7f47, 0x456639, 0x678348];

  // Dense ancient pine & cypress mantle across Longevity Hill (万寿山古柏苍松)
  const hillCount = mobile ? 240 : 420;
  for (let i = 0; i < hillCount; i++) {
    const x = -380 + rand() * 880;
    const z = -525 - rand() * 290;
    // Keep the immediate grand palace facades clear while framing the stairs naturally
    if (Math.abs(x + 2) < 20 && z > -705 && z < -485) continue;
    const y = heightAt(x, z);
    if (y < 1.8) continue;
    const isPine = rand() < 0.72;
    const w = (isPine ? 11 : 13) + rand() * 9;
    const h = (isPine ? 15 : 13) + rand() * 10;
    const tint = isPine
      ? pineTints[Math.floor(rand() * pineTints.length)]
      : leafyTints[Math.floor(rand() * leafyTints.length)];
    grove.add(x, y, z, w, h, tint, isPine, true);
  }

  // Lush grove clusters on zhichunWest islet, West Causeway islands, and East Shore
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 4 + rand() * 8;
    grove.add(426 + Math.cos(a) * r, shoreDeckY - 0.15, -384 + Math.sin(a) * r, 9 + rand() * 5, 9 + rand() * 5, leafyTints[i % 4], i % 3 === 0, false);
  }
  for (const ring of islands.westCauseway) {
    for (let i = 0; i < ring.length; i += 4) {
      const [px, pz] = ring[i];
      grove.add(px, shoreDeckY - 0.1, pz, 12 + rand() * 8, 12 + rand() * 7, leafyTints[i % 4], i % 3 === 0, false);
    }
  }
  for (let i = 1; i < eastShorePath.length; i++) {
    const [x, z] = eastShorePath[i];
    grove.add(x + 15 + rand() * 10, shoreDeckY, z + (rand() - 0.5) * 18, 12 + rand() * 6, 13 + rand() * 6, leafyTints[i % 4], i % 2 === 0, false);
  }
  for (const frac of [0.08, 0.24, 0.44, 0.72, 0.92]) {
    const { point } = polylineSample(longCorridor, frac);
    grove.add(point[0], shoreDeckY, point[1] - 11, 11 + rand() * 5, 12 + rand() * 5, pineTints[0], true, false);
  }
  grove.add(zhichunCenter[0] + 14, shoreDeckY - 0.1, zhichunCenter[1] - 12, 11, 12, leafyTints[0], false, false);
  grove.add(zhichunCenter[0] - 12, shoreDeckY - 0.1, zhichunCenter[1] + 14, 10, 11, pineTints[1], true, false);

  group.add(grove.mesh(environment.trees));
  return group;
}

type LandmarkSpec = {
  file: string;
  position: [number, number, number];
  rotationY: number;
};

const phase1Models: LandmarkSpec[] = [
  { file: "foxiang-ge.glb", position: [axis.foxiangPlinth[0], axis.foxiangTerraceY, axis.foxiangPlinth[1]], rotationY: 0 },
  { file: "paiyun-dian.glb", position: [axis.paiyunHall[0], axis.paiyunY, axis.paiyunHall[1]], rotationY: 0 },
  { file: "marble-boat.glb", position: [landmarks.marbleBoat[0], 0, landmarks.marbleBoat[1]], rotationY: -0.32 },
  { file: "zhichun-pavilion.glb", position: [zhichunCenter[0], shoreDeckY, zhichunCenter[1]], rotationY: 0 },
];

export async function createCoreLandmarks(
  environment: Environment,
  heightAt: (x: number, z: number) => number,
  night: { value: number },
  mobile: boolean,
  signal: AbortSignal,
) {
  const group = new T.Group();
  group.add(createAxisMonuments());
  group.add(createImperialTrees(environment, heightAt, mobile));

  const glowMaterials: T.MeshStandardMaterial[] = [];
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const loader = new GLTFLoader();

  await Promise.all(
    phase1Models.map(async (spec) => {
      try {
        const res = await fetch(assetUrl(`/summer-palace/models/${spec.file}`), { signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { scene } = await loader.parseAsync(await res.arrayBuffer(), "");
        signal.throwIfAborted();
        scene.position.set(...spec.position);
        scene.rotation.y = spec.rotationY;
        scene.traverse((node) => {
          if (!(node instanceof T.Mesh)) return;
          node.castShadow = node.receiveShadow = true;
          const mat = node.material;
          if (mat instanceof T.MeshStandardMaterial && mat.name === "imperial_lantern") {
            glowMaterials.push(mat);
          }
        });
        group.add(scene);
      } catch (error) {
        if (!signal.aborted) console.warn("颐和园地标模型加载失败", spec.file, error);
      }
    }),
  );

  function updateNight() {
    const k = 0.25 + night.value * 2.1;
    for (const mat of glowMaterials) mat.emissiveIntensity = k;
  }
  updateNight();

  return { group, updateNight };
}
