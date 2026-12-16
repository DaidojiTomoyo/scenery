import * as T from "three";
import { startZ, type Trail } from "../config/geography";
import { buildRoutes, distantCauseway } from "./routes";
import { distantLeaves, treesAlong } from "./trees";
import { furniture } from "./furniture";

export function createAvenues(trails: Trail[], night: { value: number }) {
  const group = new T.Group();
  const spans = buildRoutes(trails, group);
  const leaves = distantLeaves();
  const farCore = distantCauseway(leaves);
  group.add(farCore);
  const updateTrees = treesAlong(spans, group, leaves);
  const updateFurniture = furniture(spans, group, night);
  let lastX = Infinity,
    lastZ = Infinity;
  return {
    group,
    update(x: number, z: number) {
      farCore.visible = x * x + (z - startZ) ** 2 >= 410 ** 2;
      if ((x - lastX) ** 2 + (z - lastZ) ** 2 < 3.5 ** 2) return;
      lastX = x;
      lastZ = z;
      updateTrees(x, z);
      updateFurniture(x, z);
    },
  };
}
