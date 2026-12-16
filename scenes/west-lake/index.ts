import { createLake } from "../create-lake";
import { environmentSettings } from "./config/environment";
import { homeId, waypoints, type WaypointId } from "./config/waypoints";
import { advance, launch, land, surfaceHeight } from "./walk";
import { buildWorld } from "./world";

export const startLake = createLake<WaypointId>({
  homeId,
  waypoints,
  environmentSettings,
  advance,
  launch,
  land,
  surfaceHeight,
  buildWorld,
  portraitYaw: { [homeId]: Math.PI + 0.685 },
});
