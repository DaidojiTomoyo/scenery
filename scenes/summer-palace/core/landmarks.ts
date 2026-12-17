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
  gatePlaque.position.set(axis.paiyunGate[0], 1.95 + 5.6, axis.paiyunGate[1] + 4.72);
  group.add(gatePlaque);

  // 排云殿 (tall vertical gilded plaque under upper eaves)
  const paiyunPlaque = createPlaque("排云殿", 1.75, 2.55, { vertical: true });
  paiyunPlaque.position.set(axis.paiyunHall[0], axis.paiyunY + 12.65, axis.paiyunHall[1] + 4.98);
  group.add(paiyunPlaque);

  // 佛香阁 (tall vertical grand gilded plaque centered under the upper octagonal eave, matching real photography!)
  const foxiangPlaque = createPlaque("佛香阁", 2.35, 3.55, { vertical: true });
  foxiangPlaque.position.set(axis.foxiangPlinth[0], axis.foxiangTerraceY + 27.6, axis.foxiangPlinth[1] + 7.95);
  group.add(foxiangPlaque);

  // 智慧海
  const zhihuiPlaque = createPlaque("智慧海", 2.8, 1.1, { bg: "#1c4d3e" });
  zhihuiPlaque.position.set(axis.zhihuiHai[0], axis.zhihuiY + 6.65, axis.zhihuiHai[1] + 5.68);
  group.add(zhihuiPlaque);

  // 知春亭 (south-east lakeside architrave plaque visible from the classic postcard angle)
  const zhichunPlaque = createPlaque("知春亭", 2.1, 0.82);
  zhichunPlaque.position.set(zhichunCenter[0], shoreDeckY + 4.45, zhichunCenter[1] + 3.74);
  group.add(zhichunPlaque);

  // 清晏舫 (mounted flush on the eastern broadside mid-deck cornice facing the stone quay)
  const boatPlaque = createPlaque("清晏舫", 2.35, 0.82);
  boatPlaque.position.set(landmarks.marbleBoat[0] + 3.78, 5.68, landmarks.marbleBoat[1] - 0.8);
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
    // Zhichun Island foreground trees framing Zhichun Pavilion cleanly without blocking pavilion or west horizon!
    [445.0, shoreDeckY - 0.12, -410.2, 0.94, 1102, false, -1, true],
    [471.5, shoreDeckY - 0.12, -379.0, 0.96, 1103, false, -1, true],
    [464.5, shoreDeckY - 0.12, -398.0, 0.86, 1104, false, 1, false],
    [438.5, shoreDeckY - 0.12, -398.5, 0.84, 1119, false, 1, true],
    // Yunhui Arch & Paiyun Gate plaza flanking ancient scholar trees & pines (keep Paiyun Gate opening completely clear!)
    [-16, shoreDeckY - 0.08, -480, 1.04, 1105, false, -1, false],
    [31, shoreDeckY - 0.08, -484, 1.0, 1106, false, 1, false],
    [-22, 3.2, -525, 1.08, 1107, false, -1, false],
    [32, 3.2, -526, 1.04, 1108, false, 1, false],
    // Paiyun Hall forecourt ancient cypress guardians (flanking side halls)
    [-23, axis.paiyunY - 0.15, -547, 1.15, 1109, false, -1, true],
    [24, axis.paiyunY - 0.15, -547, 1.12, 1110, false, 1, true],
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
    [412, -376, 1.02], // zhichunWest southern-tip willow (frames far left without blocking center lake)
    [468, -365, 1.02],
    [474, -444, 1.12],
    [482, -295, 1.08],
    [486, -185, 1.16],
    [484, -45, 1.08],
    [478, 95, 1.04],
    [464, 215, 1.12],
    [-332, -500, 1.05],
    [-341, -525, 0.98], // Overhanging weeping willow framing upper-right of Marble Boat view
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

  // Dense unbroken ancient cypress & pine mantle across Longevity Hill (万寿山古柏苍松)
  const hillCount = mobile ? 780 : 1650;
  for (let i = 0; i < hillCount; i++) {
    const x = -460 + rand() * 1000;
    const z = -512 - rand() * 365;
    // Keep the central imperial axial corridor open so Paiyun Hall, side halls & Foxiang Ge citadel shine across Kunming Lake
    if (Math.abs(x + 1) < 34 && z > -602 && z < -485) continue;
    if (Math.abs(x + 5) < 26 && z > -664 && z <= -602) continue;
    if (Math.abs(x + 6) < 18 && z > -708 && z <= -664) continue;
    const y = heightAt(x, z);
    if (y < 1.2) continue;
    const isPine = rand() < 0.72;
    const w = (isPine ? 15 : 17) + rand() * 12;
    const h = (isPine ? 17 : 15) + rand() * 12;
    const tint = isPine
      ? pineTints[Math.floor(rand() * pineTints.length)]
      : leafyTints[Math.floor(rand() * leafyTints.length)];
    grove.add(x, y, z, w, h, tint, isPine, true);
  }

  // Lush hillside garden shrubbery & weathered Taihu boulders crowning the top of the Long Corridor north granite retaining wall
  // (Kept cleanly 7.5m+ behind the corridor centerline so ZERO leaves or rocks ever clip through the masonry into the walkway!)
  const corridorRocks = bankBatch();
  const rDummy = new T.Object3D();
  const rTint = new T.Color();
  for (let frac = 0.015; frac <= 0.985; frac += 0.009) {
    const { point } = polylineSample(longCorridor, frac);
    // Exact world-coordinate exclusion of the entire Yunhui Arch / Paiyun Gate axial forecourt (zero floating rocks!)
    if (point[0] > -32 && point[0] < 42 && point[1] > -525 && point[1] < -472) continue;
    // Dense layered shrubs crowning the retaining wall top (7.6m..12.2m north, safely behind the 3.4m wall!)
    const sx = point[0] + (rand() - 0.5) * 3.5;
    const sz = point[1] - 7.6 - rand() * 4.6;
    const sy = Math.max(shoreDeckY + 2.85, heightAt(sx, sz) - 0.15);
    grove.add(sx, sy, sz, 6.2 + rand() * 3.8, 4.8 + rand() * 3.6, leafyTints[Math.floor(rand() * 4)], rand() < 0.25, true);
    // Taller cypress & pine backdrop rising right behind the shrubs
    if (rand() < 0.72) {
      const gx = point[0] + (rand() - 0.5) * 7;
      const gz = point[1] - 12.5 - rand() * 13;
      const gy = Math.max(shoreDeckY + 2.2, heightAt(gx, gz));
      grove.add(gx, gy, gz, 14 + rand() * 7, 15 + rand() * 7, pineTints[Math.floor(rand() * 4)], rand() < 0.68, true);
    }
    // Natural Taihu / mountain rock outcrops resting atop the retaining wall ledge (5.8m..8.8m north)
    if (rand() < 0.72) {
      const rx = point[0] + (rand() - 0.5) * 3.2;
      const rz = point[1] - 5.8 - rand() * 3.0;
      const ry = Math.max(shoreDeckY + 2.9, heightAt(rx, rz) - 0.15);
      rDummy.position.set(rx, ry + 0.35, rz);
      rDummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      rDummy.scale.set(1.0 + rand() * 1.1, 0.7 + rand() * 0.8, 0.9 + rand() * 1.0);
      rDummy.updateMatrix();
      corridorRocks.push(rDummy.matrix, rTint.setScalar(0.56 + rand() * 0.36));
    }
  }
  // Lush lakeside shrubs & rocks softening the bank behind Marble Boat stern/north shore
  for (let i = 0; i < 8; i++) {
    const mx = -366 + i * 3.2 + (rand() - 0.5) * 2;
    const mz = -552 - rand() * 6;
    grove.add(mx, shoreDeckY - 0.1, mz, 6 + rand() * 4, 5 + rand() * 3.5, leafyTints[i % 4], i % 3 === 0, true);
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
  // Continuous low misty willow line along the distant West Causeway (西堤六桥烟柳)
  for (const ring of islands.westCauseway) {
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(1, Math.floor(seg / 14));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const px = a[0] + (b[0] - a[0]) * t;
        const pz = a[1] + (b[1] - a[1]) * t;
        grove.add(px, shoreDeckY - 0.15, pz, 8.5 + rand() * 4, 6.8 + rand() * 3.2, leafyTints[(i + s) % 4], false, false);
      }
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

  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const loader = new GLTFLoader();

  await Promise.all(
    phase1Models.map(async (spec) => {
      try {
        const res = await fetch(assetUrl(`/summer-palace/models/${spec.file}?v=7`), { signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { scene } = await loader.parseAsync(await res.arrayBuffer(), "");
        signal.throwIfAborted();
        scene.position.set(...spec.position);
        scene.rotation.y = spec.rotationY;
        enhanceImperialModel(scene, tex, night, { isMarbleBoat: spec.file === "marble-boat.glb" });
        group.add(scene);
      } catch (error) {
        if (!signal.aborted) console.warn("颐和园地标模型加载失败", spec.file, error);
      }
    }),
  );

  function updateNight() {
    // Architectural day/night window bloom is driven live on GPU via shared `night` uniform.
  }

  return { group, updateNight };
}
