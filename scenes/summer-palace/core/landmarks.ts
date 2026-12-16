import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { treeBeds } from "@/models/vegetation/botany";
import { Grove } from "@/models/vegetation/grove";
import { createLotusGeometry, createLotusMaterials } from "@/models/vegetation/lotus";
import { createWillow } from "@/models/vegetation/willow";
import { assetUrl } from "@/shared/assets";
import { bankBatch } from "@/shared/instances";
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
import { createPlaque, enhanceImperialModel, type ImperialTextures } from "./materials";

/**
 * Mount authentic Qing gilded calligraphy plaques onto the 7 core landmarks.
 */
function createImperialPlaques() {
  const group = new T.Group();

  // 云辉玉宇牌坊 (South face: 云辉玉宇, North face: 星拱瑶枢)
  const yunhuiSouth = createPlaque("云辉玉宇", 3.4, 1.25);
  yunhuiSouth.position.set(axis.yunhui[0], shoreDeckY + 7.65, axis.yunhui[1] + 0.45);
  group.add(yunhuiSouth);

  const yunhuiNorth = createPlaque("星拱瑶枢", 3.4, 1.25);
  yunhuiNorth.position.set(axis.yunhui[0], shoreDeckY + 7.65, axis.yunhui[1] - 0.45);
  yunhuiNorth.rotation.y = Math.PI;
  group.add(yunhuiNorth);

  // 排云门
  const gatePlaque = createPlaque("排云门", 2.9, 1.15);
  gatePlaque.position.set(axis.paiyunGate[0], 2.0 + 1.28 + 4.9, axis.paiyunGate[1] + 4.95);
  group.add(gatePlaque);

  // 排云殿 (tall vertical gilded plaque under upper eaves)
  const paiyunPlaque = createPlaque("排云殿", 1.75, 2.55, { vertical: true });
  paiyunPlaque.position.set(axis.paiyunHall[0], axis.paiyunY + 12.7, axis.paiyunHall[1] + 4.82);
  group.add(paiyunPlaque);

  // 佛香阁 (tall vertical grand gilded plaque facing Kunming Lake)
  const foxiangPlaque = createPlaque("佛香阁", 2.4, 3.6, { vertical: true });
  foxiangPlaque.position.set(axis.foxiangPlinth[0], axis.foxiangTerraceY + 13.8, axis.foxiangPlinth[1] + 12.2);
  group.add(foxiangPlaque);

  // 智慧海
  const zhihuiPlaque = createPlaque("智慧海", 2.8, 1.1, { bg: "#1c4d3e" });
  zhihuiPlaque.position.set(axis.zhihuiHai[0], axis.zhihuiY + 6.2, axis.zhihuiHai[1] + 6.05);
  group.add(zhihuiPlaque);

  // 知春亭
  const zhichunPlaque = createPlaque("知春亭", 2.1, 0.82);
  zhichunPlaque.position.set(zhichunCenter[0], shoreDeckY + 4.7, zhichunCenter[1] - 4.18);
  zhichunPlaque.rotation.y = Math.PI;
  group.add(zhichunPlaque);

  // 清晏舫 (mounted on the eastern lakeside broadside facing the stone quay)
  const boatPlaque = createPlaque("清晏舫", 2.3, 0.82);
  boatPlaque.position.set(landmarks.marbleBoat[0] + 3.85, 5.45, landmarks.marbleBoat[1] + 0.3);
  boatPlaque.rotation.y = Math.PI / 2 - 0.08;
  group.add(boatPlaque);

  return group;
}

/**
 * Rich multi-layered imperial flora:
 * 1. Photographic 3D foreground trees (treeBeds + sprig.webp + bark bump + Taihu rockeries) around key plazas
 * 2. Graceful weeping willows framing Zhichun Island, East Shore, and Long Corridor waterfront
 * 3. Calibrated sunlit Grove woodlands (760+ cypress/pine & scholar trees) blanketing Longevity Hill
 */
function createImperialTrees(
  environment: Environment,
  heightAt: (x: number, z: number) => number,
  sprig: T.Texture | undefined,
  mobile: boolean,
) {
  const group = new T.Group();
  const rand = randomSource(1750);

  // 1. High-detail 3D foreground trees with real twisting trunks, bark bump, Taihu rockery, & sprig foliage (auto LOD)
  const bed = treeBeds(group, mobile, sprig);
  const heroTrees: [number, number, number, number, number, boolean, -1 | 1, boolean][] = [
    // Zhichun Island foreground (right-side framing ancient tree; keep west horizon completely open for Jade Spring Hill!)
    [438, shoreDeckY - 0.12, -400, 0.9, 1102, false, 1, true],
    [465, shoreDeckY - 0.12, -372, 0.94, 1103, false, -1, true],
    [464, shoreDeckY - 0.12, -396, 0.86, 1104, false, 1, false],
    // Yunhui Arch & Paiyun Gate plaza flanking ancient scholar trees & pines
    [-11, shoreDeckY - 0.08, -482, 1.08, 1105, false, -1, true],
    [27, shoreDeckY - 0.08, -486, 1.02, 1106, false, 1, true],
    [-14, 3.2, -522, 1.1, 1107, false, -1, false],
    [24, 3.2, -524, 1.05, 1108, false, 1, false],
    // Paiyun Hall forecourt ancient cypress guardians
    [-23, axis.paiyunY - 0.15, -552, 1.15, 1109, false, -1, true],
    [24, axis.paiyunY - 0.15, -552, 1.12, 1110, false, 1, true],
    // Foxiang Ge high terrace flanking pines
    [-26, axis.foxiangTerraceY - 1.2, -642, 0.95, 1111, true, -1, true],
    [14, axis.foxiangTerraceY - 1.2, -642, 0.98, 1112, true, 1, true],
    // Marble Boat quay & lakeside cove trees (framing broadside view without blocking hull)
    [-335, shoreDeckY - 0.1, -502, 1.06, 1113, false, 1, true],
    [-358, shoreDeckY - 0.1, -548, 0.96, 1114, false, -1, true],
    // East Shore promenade foreground trees
    [496, shoreDeckY - 0.08, -145, 1.1, 1115, true, -1, false],
    [498, shoreDeckY - 0.08, -75, 1.05, 1116, true, 1, false],
    [492, shoreDeckY - 0.08, 25, 1.08, 1117, true, -1, false],
    [486, shoreDeckY - 0.08, -280, 1.02, 1118, true, 1, false],
  ];
  for (const [i, [x, y, z, scale, seed, rear, lean, rockery]] of heroTrees.entries()) {
    if (mobile && rear && i % 2 === 1) continue;
    bed(x, y, z, scale, seed, rear, lean, rockery);
  }

  // 2. Graceful weeping willows draping along Zhichun, East Shore, & Long Corridor waterfront
  const willowSpots: [number, number, number][] = [
    [454, -408, 1.05], // Zhichun north shore framing view
    [418, -374, 1.05], // zhichunWest southern-tip willow (frames far left without blocking Jade Spring Hill)
    [468, -365, 1.02],
    [474, -444, 1.12],
    [482, -295, 1.08],
    [486, -185, 1.16],
    [484, -45, 1.08],
    [478, 95, 1.04],
    [464, 215, 1.12],
    [-332, -500, 1.05],
    [-250, -514, 1.05],
    [-115, -504, 1.02],
    [115, -545, 1.08],
    [280, -578, 1.04],
    [422, -592, 1.08],
  ];
  for (const [i, [x, z, scale]] of willowSpots.entries()) {
    if (mobile && i > 5 && i % 2 === 1) continue;
    const w = createWillow(420 + i * 37, 0.88 * scale);
    w.position.set(x, shoreDeckY - 0.1, z);
    w.rotation.y = rand() * Math.PI * 2;
    group.add(w);
  }

  // 3. Sunlit painterly Grove canopy across Longevity Hill, Back Hill, & West Causeway.
  // IMPORTANT: Grove multiplies vertex colors against trees.webp's pre-shaded green crowns,
  // so light, atmospheric tint values (0x9eb898..0xd6e4ad) produce realistic sunlit pine & willow
  // greens instead of crushed black silhouettes!
  const grove = new Grove(heightAt);
  const pineTints = [0x9bb593, 0xa8c29d, 0x8ea987, 0xb5caa4];
  const leafyTints = [0xc2dc9f, 0xd1e2a7, 0xb5cf96, 0xd8dea2];

  // Dense ancient cypress & pine mantle across Longevity Hill (万寿山古柏苍松)
  const hillCount = mobile ? 420 : 780;
  for (let i = 0; i < hillCount; i++) {
    const x = -430 + rand() * 960;
    const z = -518 - rand() * 340;
    // Keep the central imperial axial corridor open so Paiyun Hall & Foxiang Ge citadel shine across Kunming Lake
    if (Math.abs(x + 2) < 28 && z > -662 && z < -485) continue;
    if (Math.abs(x + 6) < 20 && z > -708 && z <= -662) continue;
    const y = heightAt(x, z);
    if (y < 1.3) continue;
    const isPine = rand() < 0.68;
    const w = (isPine ? 13 : 15) + rand() * 11;
    const h = (isPine ? 16 : 14) + rand() * 11;
    const tint = isPine
      ? pineTints[Math.floor(rand() * pineTints.length)]
      : leafyTints[Math.floor(rand() * leafyTints.length)];
    grove.add(x, y, z, w, h, tint, isPine, true);
  }

  // Lush hillside garden shrubbery & weathered mountain boulders immediately bordering the north flank of the Long Corridor
  const corridorRocks = bankBatch();
  const rDummy = new T.Object3D();
  const rTint = new T.Color();
  for (let frac = 0.02; frac <= 0.98; frac += 0.014) {
    if (frac > 0.41 && frac < 0.52) continue; // Paiyun Gate axial opening
    const { point } = polylineSample(longCorridor, frac);
    // Low layered shrubs right beside corridor columns (3.8m..7m north) hiding bare slope
    const sx = point[0] + (rand() - 0.5) * 4;
    const sz = point[1] - 4.2 - rand() * 3.8;
    const sy = Math.max(shoreDeckY - 0.15, heightAt(sx, sz) - 0.25);
    grove.add(sx, sy, sz, 5.5 + rand() * 3.8, 3.8 + rand() * 3.2, leafyTints[Math.floor(rand() * 4)], false, true);
    // Taller cypress & broadleaf backdrop behind the shrubs
    if (rand() < 0.55) {
      const gx = point[0] + (rand() - 0.5) * 8;
      const gz = point[1] - 10 - rand() * 12;
      const gy = Math.max(shoreDeckY, heightAt(gx, gz));
      grove.add(gx, gy, gz, 13 + rand() * 6, 13 + rand() * 6, pineTints[Math.floor(rand() * 4)], rand() < 0.6, true);
    }
    // Natural Taihu / mountain rock outcrops bordering the corridor slope
    if (rand() < 0.72) {
      const rx = point[0] + (rand() - 0.5) * 3.5;
      const rz = point[1] - 3.6 - rand() * 3.4;
      const ry = Math.max(shoreDeckY - 0.1, heightAt(rx, rz) - 0.15);
      rDummy.position.set(rx, ry + 0.35, rz);
      rDummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      rDummy.scale.set(1.1 + rand() * 1.4, 0.75 + rand() * 0.9, 1.0 + rand() * 1.2);
      rDummy.updateMatrix();
      corridorRocks.push(rDummy.matrix, rTint.setScalar(0.58 + rand() * 0.38));
    }
  }
  const cRockMesh = corridorRocks.mesh(rockGeometry(8, 6), bankStone(rand));
  cRockMesh.castShadow = cRockMesh.receiveShadow = true;
  group.add(cRockMesh);

  // Low lakeside shrubs on zhichunWest southern tip (keep northwest lake vista completely unobstructed)
  for (let i = 0; i < 4; i++) {
    const a = 0.6 + i * 0.5;
    const r = 3 + rand() * 4;
    grove.add(
      420 + Math.cos(a) * r,
      shoreDeckY - 0.3,
      -378 + Math.sin(a) * r,
      4.5 + rand() * 2.5,
      3.5 + rand() * 2.0,
      leafyTints[i % 4],
      false,
      false,
    );
  }
  for (const ring of islands.westCauseway) {
    for (let i = 0; i < ring.length; i += 3) {
      const [px, pz] = ring[i];
      grove.add(px, shoreDeckY - 0.15, pz, 13 + rand() * 8, 12.5 + rand() * 7, leafyTints[i % 4], i % 3 === 0, false);
    }
  }
  for (let i = 1; i < eastShorePath.length; i++) {
    const [x, z] = eastShorePath[i];
    grove.add(
      x + 14 + rand() * 11,
      shoreDeckY,
      z + (rand() - 0.5) * 18,
      13 + rand() * 7,
      13.5 + rand() * 6.5,
      leafyTints[i % 4],
      i % 2 === 0,
      false,
    );
  }

  group.add(grove.mesh(environment.trees));
  return group;
}

/**
 * Sheltered Kunming Lake summer lotus beds near Marble Boat & Zhichun cove
 * reusing the engine's backlit lotus shader & animated wind sway.
 */
function createKunmingLotus(clock: { value: number }, leafMap: T.Texture, mobile: boolean) {
  const group = new T.Group();
  const mats = createLotusMaterials(clock, leafMap);
  const beds = [
    // Cove east of Marble Boat along the quiet western waters
    { cx: -332, cz: -536, extent: 14, count: mobile ? 90 : 180, flowers: mobile ? 14 : 28, bankX: -316 },
    // Sheltered north-west shallows beside Zhichun west islet
    { cx: 416, cz: -412, extent: 13, count: mobile ? 85 : 165, flowers: mobile ? 14 : 26, bankX: 432 },
  ];
  for (const bed of beds) {
    const { geo, shadow } = createLotusGeometry(bed);
    const plants = new T.Mesh(geo, mats.plants);
    plants.castShadow = true;
    plants.receiveShadow = true;
    const contact = new T.Mesh(shadow, mats.shadow);
    contact.renderOrder = 2;
    group.add(plants, contact);
  }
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
  { file: "marble-boat.glb", position: [landmarks.marbleBoat[0], 0, landmarks.marbleBoat[1]], rotationY: Math.PI / 2 - 0.08 },
  { file: "zhichun-pavilion.glb", position: [zhichunCenter[0], shoreDeckY, zhichunCenter[1]], rotationY: 0 },
  { file: "yunhui-arch.glb", position: [axis.yunhui[0], shoreDeckY, axis.yunhui[1]], rotationY: 0 },
  { file: "paiyun-gate.glb", position: [axis.paiyunGate[0], 1.95, axis.paiyunGate[1]], rotationY: 0 },
  { file: "zhihui-hai.glb", position: [axis.zhihuiHai[0], axis.zhihuiY, axis.zhihuiHai[1]], rotationY: 0 },
];

export async function createCoreLandmarks(
  environment: Environment,
  tex: ImperialTextures,
  heightAt: (x: number, z: number) => number,
  night: { value: number },
  clock: { value: number },
  lotusMap: T.Texture,
  sprig: T.Texture | undefined,
  mobile: boolean,
  signal: AbortSignal,
) {
  const group = new T.Group();
  group.add(createImperialPlaques());
  group.add(createImperialTrees(environment, heightAt, sprig, mobile));
  group.add(createKunmingLotus(clock, lotusMap, mobile));

  const glowMaterials: T.MeshStandardMaterial[] = [];
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const loader = new GLTFLoader();

  await Promise.all(
    phase1Models.map(async (spec) => {
      try {
        const res = await fetch(assetUrl(`/summer-palace/models/${spec.file}?v=2`), { signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { scene } = await loader.parseAsync(await res.arrayBuffer(), "");
        signal.throwIfAborted();
        scene.position.set(...spec.position);
        scene.rotation.y = spec.rotationY;
        enhanceImperialModel(scene, tex, glowMaterials);
        group.add(scene);
      } catch (error) {
        if (!signal.aborted) console.warn("颐和园地标模型加载失败", spec.file, error);
      }
    }),
  );

  function updateNight() {
    const k = 0.28 + night.value * 2.25;
    for (const mat of glowMaterials) mat.emissiveIntensity = k;
  }
  updateNight();

  return { group, updateNight };
}
