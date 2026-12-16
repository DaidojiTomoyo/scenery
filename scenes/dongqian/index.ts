import { createShelter } from "./terrain/shelter";
import { assetUrl } from "@/shared/assets";
import { daylight } from "./config/daylight";
import { walkSpeed } from "./config/layout";
import { createLake } from "../create-lake";
import { homeId, waypoints, type WaypointId } from "./config/waypoints";
import { library, galleries, halls } from "./config/yuebo";
import { gate, pool, gateCenter, pavilion, pine } from "./config/survey";
import { advance, launch, land, surfaceHeight } from "./walk";
import { buildWorld } from "./world";

export const startLake = createLake<WaypointId>({
  homeId,
  portraitYaw: { sun: 1.298 },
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
    waterSize: 8600,
    waterCenterX: 0,
    hazeScale: 0.71,
    cover: {
      roundRoofs: [[...pine, 3.6]],
      squareRoofs: [],
      dryDecks: [
        [...gateCenter, 10.4, 8.7, gate.angle],
        [...pavilion, 5.2, 3.25, pool.angle],
        ...galleries.map(
          ({ u, v, width, turn }) => [...library.world(u, v), width / 2, 1.95, library.angle + turn] as const,
        ),
        ...halls.map(
          ({ u, v, width, depth }) =>
            [...library.world(u, v), width / 2 + 0.9, depth / 2 + 0.9, library.angle] as const,
        ),
      ],
    },
  },
});
