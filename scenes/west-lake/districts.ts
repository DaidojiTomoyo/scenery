import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { assetUrl } from "@/shared/assets";
import { illuminate } from "./lighting";
import { terrace, inscribe } from "./pinghu/terrace";
import { gate, stele, library, deckY } from "./pinghu/court";
import { addBotany } from "./pinghu/planting";
import { quX, quZ } from "./quyuan/layout";
import type { LakeLotus } from "./sudi/lotus";
import { bridgeHeight } from "@/models/architecture/bridge-profile";
import { createBridge } from "@/models/architecture/bridge";
import type { Pavilion } from "@/models/architecture/pavilion";
import { brokenBridge, startZ, stoneTowers, suBridges } from "./config/geography";

// Reuse the original meshes and keep distant, detailed objects out of both
// the forward view and the reflected pass. GLBs are fetched on first approach.
type DistrictOptions = {
  pavilion: Pavilion;
  lotus: LakeLotus;
  signal: AbortSignal;
  invalidate: () => void;
  compact: boolean;
  environment: Environment;
  causeway: { willows: T.Group[]; pathMap: T.Texture };
  finish: (root: T.Object3D) => void;
  createRidge: () => T.Group;
};

export function districts({
  pavilion,
  lotus,
  signal,
  invalidate,
  compact,
  environment,
  causeway,
  finish,
  createRidge,
}: DistrictOptions) {
  const { night } = environment.uniforms;
  const group = new T.Group();
  const details: { node: T.Object3D; x: number; z: number; range: number }[] = [];
  function detail(node: T.Object3D, x: number, z: number, range: number) {
    group.add(node);
    details.push({ node, x, z, range });
  }
  // The stone arch remains visible across the lake even where the individual
  // balusters and masonry joints would be smaller than a pixel.
  const bridge = createBridge();
  const profile = new T.Shape();
  profile.moveTo(-15, -0.2);
  for (let i = -15; i <= 15; i++) profile.lineTo(i, bridgeHeight(i) + 0.56);
  profile.lineTo(15, -0.2);
  for (let i = 10; i >= -10; i--) profile.lineTo(0.56 * i, 2.6 * Math.sqrt(1 - (i / 10) ** 2) - 0.2);
  profile.closePath();
  const silhouette = new T.Mesh(
    new T.ExtrudeGeometry(profile, { depth: 5, bevelEnabled: false })
      .translate(0, 0, -2.5)
      .rotateY(-Math.PI / 2),
    new T.MeshLambertMaterial({ color: 0xb1aa96 }),
  );
  function crossing(x: number, z: number, angle: number) {
    const lod = new T.LOD();
    lod.addLevel(bridge.clone(), 0);
    lod.addLevel(silhouette.clone(), 310, 0.08);
    lod.position.set(x, 0, z);
    lod.rotation.y = angle;
    group.add(lod);
  }
  for (const z of suBridges) if (z !== startZ + 29) crossing(0, z, 0);
  crossing(...brokenBridge, Math.PI * 0.5);

  for (const [x, z, scale] of [
    [780, -245, 1.9],
    [346, -166, 1.24],
    [620, 340, 1],
    [439, -1187, 1.3],
    [28, -65, 1],
  ]) {
    const hall = pavilion.clone();
    hall.scale.setScalar(scale);
    hall.position.set(x, 0.65, z);
    detail(hall, x, z, 850);
  }
  // A patch and its contact shadows are always placed as a pair.
  for (const [x, z] of [
    [631, 352],
    [604, 328],
    [631.8, -1171.8],
    [646.8, -1168.9],
    [620, -1136],
  ]) {
    detail(lotus.cloneAt(x, z), x, z, 180);
  }
  const flames: T.Object3D[] = [];
  let courtyard = false;
  let ridgeBuilt = false;
  const sites = [
    { file: "moon-gate", placements: [[gate[0], deckY, gate[1], 0]], range: 470 },
    { file: "imperial", placements: [[stele[0], deckY, stele[1], 0]], range: 600 },
    { file: "library", placements: [[library[0], deckY, library[1], 0]], range: 790 },
    { file: "santan", placements: stoneTowers.map(([x, z]) => [x, 0, z, Math.PI / 2]), range: 420 },
    {
      file: "teahouse",
      placements: [
        [2014, 0.48, 0, -Math.PI / 2],
        [-455, 0.48, -1124, Math.PI / 2],
      ],
      range: 790,
    },
  ].map((site) => ({ ...site, pending: null as Promise<void> | null }));
  async function load(site: (typeof sites)[number]) {
    try {
      const [{ GLTFLoader }, response] = await Promise.all([
        import("three/addons/loaders/GLTFLoader.js"),
        fetch(assetUrl("/lake/" + site.file + ".glb"), { signal }),
      ]);
      if (!response.ok) throw Error(String(response.status));
      const data = await response.arrayBuffer();
      signal.throwIfAborted();
      const { scene } = await new GLTFLoader().parseAsync(data, "");
      scene.traverse((item) => {
        if (!(item instanceof T.Mesh)) return;
        item.castShadow = item.receiveShadow = true;
        if (signal.aborted) {
          item.geometry.dispose();
          for (const mat of [item.material].flat()) {
            mat.map?.dispose();
            mat.dispose();
          }
        }
      });
      if (signal.aborted) return;
      illuminate(scene, site.file, night);
      finish(scene);
      inscribe(scene, site.file);
      for (const [x, y, z, angle] of site.placements) {
        const copy = scene.clone();
        copy.position.set(x, y, z);
        copy.rotation.y = angle;
        if (site.file === "santan") flames.push(copy.getObjectByName("flame")!);
        detail(copy, x, z, site.range);
      }
      invalidate();
    } catch (error) {
      if (!signal.aborted) {
        site.pending = null;
        console.warn("地标暂时无法载入", site.file, error);
      }
    }
  }
  let pond: Promise<void> | undefined;
  async function loadPond() {
    try {
      const { lotusGarden } = await import("./quyuan/garden");
      signal.throwIfAborted();
      const sprig = await new T.TextureLoader().loadAsync(assetUrl("/lake/sprig.webp")).catch(() => undefined);
      if (signal.aborted) {
        sprig?.dispose();
        return;
      }
      if (sprig) sprig.colorSpace = T.SRGBColorSpace;
      const garden = lotusGarden(environment, causeway, lotus.materials, compact, sprig);
      finish(garden);
      detail(garden, quX, quZ, 550);
      invalidate();
    } catch (error) {
      if (!signal.aborted) {
        pond = undefined;
        console.warn("荷塘暂时无法载入", error);
      }
    }
  }
  // Teleportation may bypass the approach radius. Let the map wait for
  // nearby architecture while distant landmarks continue loading in parallel.
  function prepare(x: number, z: number) {
    const near: Promise<void>[] = [];
    const distance = (x - quX) ** 2 + (z - quZ) ** 2;
    if (distance < 710 ** 2) {
      pond ??= loadPond();
      if (distance < 115 ** 2) near.push(pond);
    }
    for (const site of sites) {
      const d = Math.min(...site.placements.map(([a, , b]) => (x - a) ** 2 + (z - b) ** 2));
      if (d < (site.range + 150) ** 2) {
        site.pending ??= load(site);
        if (d < 100 ** 2) near.push(site.pending);
      }
    }
    return Promise.all(near);
  }
  let lastX = Infinity,
    lastZ = Infinity;
  return {
    group,
    prepare,
    update(x: number, z: number) {
      if ((x - lastX) ** 2 + (z - lastZ) ** 2 > 30 ** 2) {
        lastX = x;
        lastZ = z;
        void prepare(x, z);
      }
      if (!ridgeBuilt && (x - 940) ** 2 + (z + 1730) ** 2 < 815 ** 2) {
        ridgeBuilt = true;
        const mountain = createRidge();
        finish(mountain);
        detail(mountain, 940, -1730, 750);
      }
      if (!courtyard && (x - 639) ** 2 + (z + 1170) ** 2 < 950 ** 2) {
        courtyard = true;
        const garden = terrace(pavilion, night);
        addBotany(garden, compact);
        finish(garden);
        detail(garden, 639, -1170, 810);
      }
      for (const flame of flames) flame.visible = night.value > 0;
      for (const item of details) item.node.visible = (x - item.x) ** 2 + (z - item.z) ** 2 < item.range ** 2;
    },
  };
}
