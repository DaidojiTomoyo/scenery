import * as T from "three";
import type { Runtime } from "@/engine/core/runtime";
import type { atmosphere } from "@/engine/environment/atmosphere";
import { willowTime } from "@/models/vegetation/willow";
import { assetUrl } from "@/shared/assets";
import { waypoints, type WaypointId } from "./config/waypoints";
import { slope, village } from "./config/layout";
import { causeway } from "./causeway";
import { createGuanyin } from "./xiayu";
import { shoreMaterials } from "./shore";
import { createMarina } from "./marina";
import { yacht } from "./marina/yacht";
import { createTerrain } from "./terrain";

export async function buildWorld(
  runtime: Runtime,
  weather: ReturnType<typeof atmosphere>,
  start: WaypointId,
) {
  const { signal, world, camera, mobile, warmup, invalidate } = runtime;
  const pause = async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
  };
  const [terrain, statue, sprig] = await Promise.all([
    createTerrain(weather.hills, signal),
    createGuanyin(weather.night, signal),
    new T.TextureLoader().loadAsync(assetUrl("/lake/sprig.webp")).catch(() => undefined),
  ]);
  signal.throwIfAborted();
  if (sprig) sprig.colorSpace = T.SRGBColorSpace;
  world.add(terrain);
  warmup(world);
  const materials = shoreMaterials();
  await pause();
  const dam = causeway(materials, weather, mobile, sprig, statue);
  weather.finish(dam.root);
  world.add(dam.root);
  const compiling = warmup(dam.root, weather.reflectionTarget);
  await pause();
  const marina = createMarina(materials, weather.night, sprig, mobile);
  weather.finish(marina);
  world.add(marina);

  const sails = [0xb43625, 0x1f688a, 0xb87a23].map((color) => yacht(color, false));
  const flotilla = [
    [-1510, 3177, 28],
    [-1455, 3067, 46],
    [-1690, 2990, 92],
    [-627, 2841, 88],
    [-520, 2634, 120],
    [-675, 1870, 132],
    [-333, 334, 75],
    [-639, -86, 65],
    [112, -238, 47],
    [-102, 226, 44],
  ].map(([x, z, r], i) => {
    const boat = sails[i % sails.length].clone();
    world.add(boat);
    return { boat, x, z, r };
  });

  let nextAttempt = 0;
  let oldTown: T.Group | undefined, pending: Promise<void> | undefined;
  function prepareVillage() {
    return (pending ??= import("./hanling")
      .then(async ({ createHanling }) => {
        signal.throwIfAborted();
        oldTown = createHanling(materials, weather.hills.uniforms, mobile, sprig);
        weather.finish(oldTown);
        world.add(oldTown);
        await warmup(oldTown, weather.reflectionTarget);
        invalidate();
      })
      .catch((error) => {
        nextAttempt = performance.now() + 30000;
        pending = undefined;
        if (!signal.aborted) console.warn("韩岭街区暂时无法载入", error);
      }));
  }
  async function prepare(id: WaypointId) {
    const p = waypoints[id];
    if (Math.hypot(p.x - village[0], p.z - village[1]) < 800) await prepareVillage();
  }
  await Promise.all([weather.ready, compiling, prepare(start)]);
  return {
    prepare,
    update(time: number) {
      const { x, z } = camera.position;
      willowTime.value = time;
      // The player's boat supplies the wake after the world update when sailing.
      weather.boat.set(10000, 10000, 0, 0);
      dam.root.visible = z < 2400;
      if (dam.root.visible) dam.update(x, z);
      const toMarina = Math.hypot(x - slope[0], z - slope[1]);
      marina.visible = toMarina < 1850;

      const toVillage = Math.hypot(x - village[0], z - village[1]);
      if (toVillage < 1050 && !pending && performance.now() >= nextAttempt) void prepareVillage();
      if (oldTown) oldTown.visible = toVillage < 920;
      for (const [i, { boat, x: cx, z: cz, r }] of flotilla.entries()) {
        const t = (time * 1.65) / r + i * 1.61;
        boat.visible = (cx - x) ** 2 + (cz - z) ** 2 < 1250 ** 2;
        if (!boat.visible) continue;
        boat.position.set(
          cx + r * Math.sin(t),
          0.032 * Math.sin(time * 1.43 + i),
          cz + r * 0.4 * Math.cos(t),
        );
        boat.rotation.set(0, Math.atan2(0.4 * Math.sin(t), Math.cos(t)), 0);
        boat.rotateX(0.054 + 0.029 * Math.cos(t * 32));
      }
    },
  };
}
