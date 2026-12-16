import { assetUrl } from "@/shared/assets";
import { createLake } from "../create-lake";
import { daylight } from "./config/daylight";
import { longCorridor, walkSpeed, zhichunCenter } from "./config/layout";
import { homeId, waypoints, type WaypointId } from "./config/waypoints";
import { createShelter } from "./terrain/shelter";
import { advance, land, launch, surfaceHeight } from "./walk";
import { buildWorld } from "./world";

// Shelter segments along the 728m Long Corridor so rain stops when walking under its painted eaves.
const corridorDecks: [number, number, number, number, number][] = [];
for (let i = 1; i < longCorridor.length; i++) {
  const [x0, z0] = longCorridor[i - 1];
  const [x1, z1] = longCorridor[i];
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 1) continue;
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  if (mx > -16 && mx < 25 && mz > -503 && mz < -485) continue;
  corridorDecks.push([mx, mz, len / 2 + 0.5, 2.8, Math.atan2(z1 - z0, x1 - x0)]);
}

export const startLake = createLake<WaypointId>({
  homeId,
  walkSpeed,
  waypoints,
  advance,
  launch,
  land,
  surfaceHeight,
  buildWorld,
  environmentSettings: {
    textureRoot: assetUrl("/lake"),
    createShelter,
    daylight,
    waterSize: 6400,
    waterCenterX: -120,
    hazeScale: 0.78,
    cover: {
      roundRoofs: [],
      squareRoofs: [[zhichunCenter[0], zhichunCenter[1], 5.6]],
      dryDecks: corridorDecks,
    },
  },
});
