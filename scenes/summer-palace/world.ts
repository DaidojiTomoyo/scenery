import * as T from "three";
import type { Runtime } from "@/engine/core/runtime";
import type { atmosphere } from "@/engine/environment/atmosphere";
import { willowTime } from "@/models/vegetation/willow";
import { createBoat } from "@/models/vehicles/boat";
import { assetUrl } from "@/shared/assets";
import { createLongCorridor } from "./core/corridor";
import { createCoreLandmarks } from "./core/landmarks";
import { createImperialTextures } from "./core/materials";
import { createPaving } from "./core/paving";
import { createTerrain } from "./terrain";
import type { WaypointId } from "./config/waypoints";

export async function buildWorld(
  runtime: Runtime,
  weather: ReturnType<typeof atmosphere>,
  _start: WaypointId,
) {
  void _start;
  const { signal, world, camera, mobile, warmup } = runtime;
  const pause = async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
  };

  const tex = createImperialTextures();

  // Load real terrain DEM and photographic foliage sprig texture in parallel
  const [{ terrain, height }, sprig] = await Promise.all([
    createTerrain(weather.hills, tex, weather.night, signal),
    new T.TextureLoader().loadAsync(assetUrl("/lake/sprig.webp")).catch(() => undefined),
  ]);
  if (signal.aborted) {
    sprig?.dispose();
    signal.throwIfAborted();
  }
  if (sprig) sprig.colorSpace = T.SRGBColorSpace;

  weather.finish(terrain);
  world.add(terrain);
  warmup(world);

  await pause();
  const paving = createPaving(tex);
  weather.finish(paving);
  world.add(paving);

  await pause();
  const corridor = createLongCorridor(weather.night, tex);
  weather.finish(corridor.group);
  world.add(corridor.group);

  await pause();
  const core = await createCoreLandmarks(
    weather.hills,
    tex,
    height,
    weather.night,
    weather.clock,
    weather.lotus,
    sprig,
    mobile,
    signal,
  );
  signal.throwIfAborted();
  weather.finish(core.group);
  world.add(core.group);
  const compiled = warmup(core.group, weather.reflectionTarget);

  // Leisure boats gliding serenely across Kunming Lake
  const fleet = [
    [160, -240, 115, 0.0],
    [-110, -210, 95, 2.1],
    [260, -80, 130, 4.0],
    [-40, 40, 145, 1.2],
  ].map(([cx, cz, r, phase]) => {
    const boat = createBoat(false, weather.night);
    world.add(boat);
    return { boat, cx, cz, r, phase };
  });

  await Promise.all([weather.ready, tex.ready, compiled]);
  signal.throwIfAborted();

  return {
    async prepare() {
      // Phase 1 core landmarks are eagerly loaded; Phases 2–4 districts will lazy-load here.
    },
    update(time: number) {
      willowTime.value = time;
      corridor.updateNight();
      core.updateNight();
      // Reset wake vector; player boat overwrites it when sailing.
      weather.boat.set(10000, 10000, 0, 0);
      const { x, z } = camera.position;
      for (const item of fleet) {
        const t = (time * 1.15) / item.r + item.phase;
        const bx = item.cx + item.r * Math.cos(t);
        const bz = item.cz + item.r * 0.55 * Math.sin(t);
        item.boat.visible = (bx - x) ** 2 + (bz - z) ** 2 < 1400 ** 2;
        if (!item.boat.visible) continue;
        item.boat.position.set(bx, 0.025 * Math.sin(time * 1.4 + item.phase), bz);
        item.boat.rotation.y = Math.atan2(-item.r * Math.sin(t), item.r * 0.55 * Math.cos(t));
      }
    },
  };
}
