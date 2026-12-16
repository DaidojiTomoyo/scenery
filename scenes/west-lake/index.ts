import { firstPerson } from "@/engine/camera/first-person";
import { bindInput } from "@/engine/controls/input";
import { createRuntime } from "@/engine/core/runtime";
import { atmosphere } from "@/engine/environment/atmosphere";
import { createMotion, type Pose } from "@/engine/physics/motion";
import { createBoat } from "@/models/vehicles/boat";
import { environmentSettings } from "./config/environment";
import { homeId, waypoints, type WaypointId } from "./config/waypoints";
import { advance, launch, land, surfaceHeight } from "./walk";
import { buildWorld } from "./world";

export function startLake(
  canvas: HTMLCanvasElement,
  onPose: (x: number, z: number, yaw: number) => void,
  onMove: () => void,
  onLoss: () => void,
  onSailing: (active: boolean) => void,
  start: WaypointId = homeId,
  mood = 0,
) {
  const runtime = createRuntime(canvas, onLoss);
  const { camera, world, mobile, signal, invalidate } = runtime;
  const weather = atmosphere(world, mobile, environmentSettings);
  weather.setMood(mood);
  const skiff = createBoat(false, weather.night);
  skiff.visible = false;
  world.add(skiff);
  const pose: Pose = { ...waypoints[start] };
  const motion = createMotion(mobile, advance);
  const input = bindInput(canvas, camera, pose, signal, onMove, motion.stop);
  const view = firstPerson(camera, skiff, surfaceHeight);
  let sailing = false;
  let lastYaw = NaN;

  function resetCamera() {
    view.reset();
    input.reset();
    invalidate();
    onPose(pose.x, pose.z, pose.yaw);
  }

  function teleport(id: WaypointId) {
    const { x, z, yaw, pitch } = waypoints[id];
    Object.assign(pose, { x, z, yaw, pitch });
    if (id === homeId && camera.aspect < 1.1) pose.yaw = Math.PI + 0.685;
    sailing = false;
    onSailing(false);
    resetCamera();
  }

  function toggleBoat() {
    if (input.blocked) return;
    const { x, z, yaw } = pose;
    if (sailing) {
      const [u, v] = land(x, z);
      pose.yaw = Math.atan2(u - x, v - z);
      pose.x = u;
      pose.z = v;
    } else {
      const launchPoint = launch(x, z, yaw);
      if (!launchPoint) return;
      Object.assign(pose, launchPoint);
    }
    sailing = !sailing;
    pose.pitch = sailing ? -0.15 : -0.07;
    onSailing(sailing);
    onMove();
    resetCamera();
  }

  const scene = buildWorld(runtime, weather, start);
  const ready = scene.then((landscape) => {
    signal.throwIfAborted();
    input.setBlocked(false);
    teleport(start);
    runtime.start({
      active: (now) => input.active(now) || motion.moving,
      update(dt, elapsed) {
        const prevX = pose.x,
          prevZ = pose.z;
        motion.step(pose, input, sailing, dt);
        const { x, z, yaw } = pose;
        view.update(pose, sailing, elapsed, Math.hypot(x - prevX, z - prevZ), motion.speed);
        if (prevX !== x || prevZ !== z || lastYaw !== yaw) onPose(x, z, yaw);
        lastYaw = yaw;
        landscape.update(elapsed);
        if (sailing) weather.boat.set(skiff.position.x, skiff.position.z, -Math.sin(yaw), -Math.cos(yaw));
        weather.update(elapsed, camera, sailing);
      },
    });
  });
  return {
    ready,
    teleport,
    toggleBoat,
    async prepare(id: WaypointId) {
      return (await scene).prepare(id);
    },
    pauseInput(pause: boolean, modal: boolean) {
      input.setBlocked(pause);
      runtime.pause(modal);
    },
    setMood(index: number) {
      weather.setMood(index);
      invalidate();
    },
    joystick: input.joystick,
    dispose() {
      if (signal.aborted) return;
      weather.dispose();
      runtime.dispose();
    },
  };
}
