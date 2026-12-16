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
      const speed = (e.pointerType === "touch" ? 0.0055 : 0.0035) / camera.zoom;
      look.yaw -= (e.clientX - lastX) * speed;
      look.pitch = MathUtils.clamp(look.pitch - (e.clientY - lastY) * speed, -1.36, 1.36);
      lastX = e.clientX;
      lastY = e.clientY;
      activeUntil = performance.now() + 180;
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
      camera.zoom = MathUtils.clamp(camera.zoom * Math.exp(-e.deltaY * 0.001), 0.85, 2.75);
      camera.updateProjectionMatrix();
      activeUntil = performance.now() + 180;
    },
    { ...options, passive: false },
  );
  return {
    reset,
    setBlocked(value: boolean) {
      blocked = value;
      reset();
    },
    get blocked() {
      return blocked;
    },
    active(now: number) {
      return keys.size > 0 || padX !== 0 || padY !== 0 || now < activeUntil;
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
