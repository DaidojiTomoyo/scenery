import * as T from "three";
import type { Runtime } from "@/engine/core/runtime";
import type { atmosphere } from "@/engine/environment/atmosphere";
import { createPavilion } from "@/models/architecture/pavilion";
import { willowTime } from "@/models/vegetation/willow";
import { createAvenues } from "./avenues";
import { lakeBoats } from "./boats";
import { startZ, trails } from "./config/geography";
import { waypoints, type WaypointId } from "./config/waypoints";
import { districts } from "./districts";
import { createCauseway } from "./sudi/causeway";
import { createLotus } from "./sudi/lotus";
import { createHills } from "./terrain/hills";
import { createSkyline } from "./terrain/skyline";
import { loadRelief } from "./terrain/terrain";

export async function buildWorld(
  runtime: Runtime,
  weather: ReturnType<typeof atmosphere>,
  start: WaypointId,
) {
  const { world, camera, mobile, signal, warmup, invalidate } = runtime;
  // Allow input and painting between expensive procedural generation steps.
  async function yieldTask() {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
  }
  const relief = loadRelief(signal);
  const pavilion = createPavilion();
  const landscape = new T.Group();
  world.add(landscape);
  const animateBoats = lakeBoats(world, weather.boat, weather.night);
  warmup(world);
  await yieldTask();
  const core = new T.Group();
  core.position.z = startZ;
  core.rotation.y = Math.PI;
  const causeway = await createCauseway(pavilion, yieldTask);
  core.add(causeway.group);
  landscape.add(core);
  weather.finish(core);
  const compiled = warmup(core, weather.reflectionTarget);

  await yieldTask();
  const data = await relief;
  signal.throwIfAborted();
  const hills = createHills(weather.hills, data);
  const distant = new T.Group().add(hills.group, createSkyline(weather.night));
  weather.finish(distant);
  landscape.add(distant);
  const horizon = warmup(distant, weather.reflectionTarget);

  await yieldTask();
  const lotus = createLotus(weather.clock, weather.lotus);
  core.add(lotus.group);
  const district = districts({
    pavilion,
    lotus,
    signal,
    invalidate,
    compact: mobile,
    environment: weather.hills,
    causeway,
    finish: weather.finish,
    createRidge: hills.ridge,
  });
  world.add(district.group);
  weather.finish(district.group);
  const crossings = warmup(district.group, weather.reflectionTarget);

  async function prepare(id: WaypointId) {
    const { x, z } = waypoints[id];
    // A slow landmark must not prevent navigation.
    let timer = 0;
    const limit = new Promise<void>((resolve) => {
      timer = window.setTimeout(resolve, 2000);
    });
    try {
      await Promise.race([district.prepare(x, z), limit]);
    } finally {
      window.clearTimeout(timer);
    }
  }
  const nearby = prepare(start);
  await yieldTask();
  const avenues = createAvenues(trails, weather.night);
  world.add(avenues.group);
  weather.finish(avenues.group);
  const paths = warmup(avenues.group, weather.reflectionTarget);
  // Freeze only static scenery. The pool of nearby trees lives outside it.
  landscape.traverse((item) => {
    item.updateMatrix();
    item.matrixAutoUpdate = false;
  });
  world.matrixAutoUpdate = false;
  await Promise.all([compiled, horizon, crossings, paths, weather.ready, nearby]);
  signal.throwIfAborted();
  return {
    prepare,
    update(elapsed: number) {
      const { x, z } = camera.position;
      willowTime.value = elapsed;
      core.visible = x * x + (z - startZ) ** 2 < 410 ** 2;
      avenues.update(x, z);
      district.update(x, z);
      animateBoats(elapsed, camera.position);
    },
  };
}
