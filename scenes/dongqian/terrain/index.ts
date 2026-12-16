import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { forestMaterial } from "@/models/materials/forest";
import { ridgeForest } from "@/models/vegetation/ridge";
import { randomSource } from "@/shared/random";
import { createBanks } from "./banks";
import { buildRelief, loadGrid } from "./relief";

export async function createTerrain(environment: Environment, signal: AbortSignal) {
  const data = await loadGrid(signal);
  signal.throwIfAborted();
  const { patches, height } = buildRelief(data);
  const terrain = new T.Group();
  const surface = forestMaterial(environment, "terrain");
  for (const patch of patches) terrain.add(new T.Mesh(patch, surface));
  if (data) {
    const stand = ridgeForest(height, randomSource(246), [-3616, -3616, 3616, 3616]);
    const crown = forestMaterial(environment, "crest");
    crown.side = T.DoubleSide;
    terrain.add(new T.Mesh(stand, crown));
  }
  terrain.add(createBanks(environment, height));
  return terrain;
}
