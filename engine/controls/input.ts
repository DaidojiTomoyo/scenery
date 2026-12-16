import type { PerspectiveCamera } from "three";
import { MathUtils } from "three";

const codes = new Set([
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowRight",
  "ArrowLeft",
  "ShiftLeft",
  "ShiftRight",
  "KeyQ",
  "KeyE",
]);

export type Look = { yaw: number; pitch: number };

const pitchLimit = 1.36;
const minZoom = 0.85;
const maxZoom = 2.75;

export function createLookDamper(initialZoom = 1) {
  let pendingYaw = 0;
  let pendingPitch = 0;
  let targetZoom = MathUtils.clamp(initialZoom, minZoom, maxZoom);
  return {
    nudge(dYaw: number, dPitch: number) {
      pendingYaw += dYaw;
      pendingPitch += dPitch;
    },
    zoomBy(factor: number) {
      targetZoom = MathUtils.clamp(targetZoom * factor, minZoom, maxZoom);
    },
    resetZoom(zoom = 1) {
      targetZoom = MathUtils.clamp(zoom, minZoom, maxZoom);
    },
    clear(zoom = 1) {
      pendingYaw = 0;
      pendingPitch = 0;
      targetZoom = MathUtils.clamp(zoom, minZoom, maxZoom);
    },
    get targetZoom() {
      return targetZoom;
    },
    settling(currentZoom: number) {
      return (
        Math.abs(pendingYaw) > 1e-4 ||
        Math.abs(pendingPitch) > 1e-4 ||
        Math.abs(targetZoom - currentZoom) > 1e-4
      );
    },
    step(look: Look, camera: { zoom: number; updateProjectionMatrix: () => void }, dt: number) {
      if (dt <= 0) return false;
      let changed = false;
      if (pendingYaw !== 0 || pendingPitch !== 0) {
        const clampedTarget = MathUtils.clamp(look.pitch + pendingPitch, -pitchLimit, pitchLimit);
        pendingPitch = clampedTarget - look.pitch;
        const alpha = 1 - Math.exp(-16 * dt);
        const dy = pendingYaw * alpha;
        const dp = pendingPitch * alpha;
        look.yaw += dy;
        look.pitch = MathUtils.clamp(look.pitch + dp, -pitchLimit, pitchLimit);
        pendingYaw -= dy;
        pendingPitch -= dp;
        if (Math.abs(pendingYaw) < 1e-5) {
          look.yaw += pendingYaw;
          pendingYaw = 0;
        }
        if (Math.abs(pendingPitch) < 1e-5) {
          look.pitch = MathUtils.clamp(look.pitch + pendingPitch, -pitchLimit, pitchLimit);
          pendingPitch = 0;
        }
        changed = true;
      }
      const zoomDiff = targetZoom - camera.zoom;
      if (Math.abs(zoomDiff) > 1e-4) {
        camera.zoom += zoomDiff * (1 - Math.exp(-13 * dt));
        if (Math.abs(targetZoom - camera.zoom) <= 1e-4) camera.zoom = targetZoom;
        camera.updateProjectionMatrix();
        changed = true;
      }
      return changed;
    },
  };
}

export function bindInput(
  canvas: HTMLCanvasElement,
  camera: PerspectiveCamera,
  look: Look,
  signal: AbortSignal,
  onMove: () => void,
  onStop: () => void,
) {
  const options = { signal };
  const keys = new Set<string>();
  const damper = createLookDamper(camera.zoom);
  let blocked = true,
    dragging = false;
  let lastX = 0,
    lastY = 0,
    padX = 0,
    padY = 0,
    activeUntil = 0;
  function reset() {
    keys.clear();
    padX = padY = 0;
    dragging = false;
    damper.clear(camera.zoom);
    onStop();
  }
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  window.addEventListener(
    "keydown",
    (e) => {
      if (blocked || e.altKey || e.ctrlKey || e.metaKey || !codes.has(e.code)) return;
      e.preventDefault();
      if (!keys.size) onMove();
      keys.add(e.code);
    },
    options,
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), options);
  window.addEventListener("blur", reset, options);
  document.addEventListener("visibilitychange", reset, options);
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (blocked || e.button !== 0 || dragging) return;
      canvas.setPointerCapture(e.pointerId);
      lastX = e.clientX;
      lastY = e.clientY;
      dragging = true;
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!dragging || !canvas.hasPointerCapture(e.pointerId)) return;
      const speed = (e.pointerType === "touch" ? 0.0055 : 0.0036) / camera.zoom;
      damper.nudge(-(e.clientX - lastX) * speed, -(e.clientY - lastY) * speed);
      lastX = e.clientX;
      lastY = e.clientY;
      activeUntil = performance.now() + 220;
      onMove();
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    () => {
      dragging = false;
    },
    options,
  );
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (blocked || e.ctrlKey) return;
      e.preventDefault();
      damper.zoomBy(Math.exp(-e.deltaY * 0.0011));
      activeUntil = performance.now() + 260;
    },
    { ...options, passive: false },
  );
  canvas.addEventListener(
    "dblclick",
    () => {
      if (blocked || Math.abs(camera.zoom - 1) < 0.02) return;
      damper.resetZoom(1);
      activeUntil = performance.now() + 260;
    },
    options,
  );
  return {
    reset,
    step(dt: number) {
      damper.step(look, camera, dt);
    },
    setBlocked(value: boolean) {
      blocked = value;
      reset();
    },
    get blocked() {
      return blocked;
    },
    active(now: number) {
      return keys.size > 0 || padX !== 0 || padY !== 0 || now < activeUntil || damper.settling(camera.zoom);
    },
    joystick(x: number, y: number) {
      if (!blocked) {
        padX = x;
        padY = y;
      }
    },
    get turn() {
      return Number(keys.has("KeyQ")) - Number(keys.has("KeyE"));
    },
    get right() {
      return padX + down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft");
    },
    get forward() {
      return -padY + down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown");
    },
    get fast() {
      return !!down("ShiftLeft", "ShiftRight");
    },
  };
}
