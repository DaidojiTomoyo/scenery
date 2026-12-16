import type { Look } from "../controls/input";

export type Pose = Look & { x: number; z: number };
type Movement = { turn: number; right: number; forward: number; fast: boolean };
type Advance = (position: Pose, dx: number, dz: number, sailing: boolean) => void;

// Smooth the velocity in world space. The scene decides which steps are legal.
export function createMotion(mobile: boolean, advance: Advance, walkSpeed = mobile ? 4.5 : 2.85) {
  let vx = 0,
    vz = 0;
  return {
    stop() {
      vx = vz = 0;
    },
    get moving() {
      return vx !== 0 || vz !== 0;
    },
    get speed() {
      return Math.sqrt(vx * vx + vz * vz);
    },
    step(pose: Pose, input: Movement, sailing: boolean, dt: number) {
      const { turn, right, forward, fast } = input;
      pose.yaw += dt * 1.56 * turn;
      // Preserve partial stick deflections and cap diagonal keyboard input.
      const magnitude = Math.max(1, Math.sqrt(right * right + forward * forward));
      const speed = sailing ? (fast ? 26 : mobile ? 13 : 8) : fast ? 8.5 : walkSpeed;
      const c = Math.cos(pose.yaw),
        s = Math.sin(pose.yaw);
      const response = 1 - Math.exp(-15 * dt);
      vx += (((right * c - forward * s) * speed) / magnitude - vx) * response;
      vz += (((-forward * c - right * s) * speed) / magnitude - vz) * response;
      if (vx * vx + vz * vz < 0.000001) vx = vz = 0;
      else advance(pose, vx * dt, vz * dt, sailing);
    },
  };
}
