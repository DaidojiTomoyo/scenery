import type { Object3D, PerspectiveCamera } from "three";
import type { Pose } from "../physics/motion";

export function firstPerson(
  camera: PerspectiveCamera,
  skiff: Object3D,
  surfaceHeight: (x: number, z: number) => number,
) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let steps = 0;
  return {
    reset() {
      steps = 0;
      camera.zoom = 1;
      camera.updateProjectionMatrix();
    },
    update({ x, z, yaw, pitch }: Pose, sailing: boolean, elapsed: number, distance: number, speed: number) {
      skiff.visible = sailing;
      if (sailing) {
        const swell = reducedMotion ? 0 : 0.031 * Math.sin(elapsed * 1.45);
        camera.position.set(x, 1.31 + swell, z);
        skiff.position.set(x + 2.28 * Math.sin(yaw), swell, z + 2.28 * Math.cos(yaw));
        skiff.rotation.y = yaw + Math.PI * 0.5;
      } else {
        steps += distance;
        const bob = reducedMotion ? 0 : 0.019 * Math.sin(steps * 6.2) * Math.min(1, speed);
        camera.position.set(x, surfaceHeight(x, z) + 1.62 + bob, z);
      }
      camera.rotation.set(pitch, yaw, 0, "YXZ");
    },
  };
}
