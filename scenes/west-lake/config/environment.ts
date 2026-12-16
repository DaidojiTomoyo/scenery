import type { AtmosphereSettings } from "@/engine/environment/atmosphere";
import { assetUrl } from "@/shared/assets";
import { stele, westHall } from "../pinghu/court";
import { quX, quZ } from "../quyuan/layout";
import { startZ } from "./geography";

export const environmentSettings: AtmosphereSettings = {
  textureRoot: assetUrl("/lake"),
  waterCenterX: 620,
  cover: {
    dryDecks: [
      [quX, quZ, 6.1, 4.14],
      [quX + 22, quZ + 19, 1.72, 7.5],
    ],
    roundRoofs: [
      [...westHall, 3.7],
      [18, startZ - 20, 3.7],
    ],
    squareRoofs: [[...stele, 3.4]],
  },
};
