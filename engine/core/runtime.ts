import * as T from "three";
import { adaptiveResolution } from "../performance/resolution";

type FrameHandler = {
  active: (now: number) => boolean;
  update: (dt: number, elapsed: number) => void;
};

export function createRuntime(canvas: HTMLCanvasElement, onLoss: () => void) {
  const mobile = matchMedia("(pointer: coarse)").matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const world = new T.Scene();
  const camera = new T.PerspectiveCamera(57, 1, 0.1, 7650);
  const events = new AbortController();
  const { signal } = events;
  const resolution = adaptiveResolution();
  let handler: FrameHandler | undefined;
  let frame = 0,
    lastTime = 0,
    elapsed = 0,
    shadowX = Infinity,
    shadowZ = Infinity;
  let frozen = false,
    dirty = true,
    wasActive = false;

  function invalidate() {
    shadowX = Infinity;
    dirty = true;
  }

  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio =
      resolution.scale *
      Math.min(devicePixelRatio, 1.65, Math.sqrt((mobile ? 1450000 : 2750000) / (width * height)));
    if (
      canvas.width === Math.floor(width * ratio) &&
      canvas.height === Math.floor(height * ratio) &&
      camera.aspect === width / height
    )
      return;
    camera.aspect = width / height;
    camera.fov = T.MathUtils.clamp(57 / Math.min(1, Math.sqrt(camera.aspect / 1.36)), 57, 80);
    camera.updateProjectionMatrix();
    renderer.setDrawingBufferSize(width, height, ratio);
    dirty = true;
    if (handler && frozen && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }

  function tick(now: number) {
    frame = 0;
    if (!handler || document.hidden || (frozen && !dirty)) return;
    if (!frozen) frame = requestAnimationFrame(tick);
    const active = handler.active(now);
    const interval = lastTime ? now - lastTime : 0;
    // Animate at 30 Hz while idle. Only consecutive interactive frames
    // drive adaptive resolution, excluding modal pauses and teleports.
    if (!active && !dirty && interval < 1000 / 30 - 1) return;
    if (resolution.sample(active && wasActive && !dirty ? interval : 0)) resize();
    wasActive = active;
    dirty = false;
    const dt = T.MathUtils.clamp(interval / 1000, 0, 0.09);
    lastTime = now;
    elapsed += dt;
    handler.update(dt, elapsed);
    const { x, z } = camera.position;
    if (Math.abs(x - shadowX) + Math.abs(z - shadowZ) > 3.5) {
      shadowX = x;
      shadowZ = z;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(world, camera);
  }

  function syncLoop() {
    cancelAnimationFrame(frame);
    frame = lastTime = 0;
    wasActive = false;
    if (handler && !frozen && !document.hidden) {
      dirty = true;
      frame = requestAnimationFrame(tick);
    }
  }

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", syncLoop, { signal });
  canvas.addEventListener("webglcontextlost", onLoss, { signal });

  return {
    camera,
    world,
    mobile,
    signal,
    invalidate,
    start(callbacks: FrameHandler) {
      signal.throwIfAborted();
      handler = callbacks;
      tick(performance.now());
    },
    pause(value: boolean) {
      if (value === frozen) return;
      frozen = value;
      syncLoop();
    },
    // Compile reflection and display variants before the first camera turn.
    warmup(group: T.Object3D, reflectionTarget?: T.WebGLRenderTarget) {
      if (!reflectionTarget) {
        renderer.compile(group, camera);
        return;
      }
      const previous = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(reflectionTarget);
        renderer.compile(group, camera, world);
      } finally {
        renderer.setRenderTarget(previous);
      }
      return renderer.compileAsync(group, camera, world);
    },
    dispose() {
      if (signal.aborted) return;
      events.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      handler = undefined;
      disposeMeshes(world);
      // Navigation may mount a fresh renderer on the same cached canvas.
      // Restore unpack flags before WebGL allocates its next 3D textures.
      renderer.resetState();
      renderer.dispose();
    },
  };
}

// Templates and LODs share materials and geometry. Release each GPU resource once.
function disposeMeshes(root: T.Object3D) {
  const resources = new Set<T.Material | T.Texture | T.BufferGeometry>();
  root.traverse((item) => {
    if (!(item instanceof T.Mesh)) return;
    if (item instanceof T.InstancedMesh) item.dispose();
    resources.add(item.geometry);
    for (const material of [item.material].flat()) {
      resources.add(material);
      if (material.map) resources.add(material.map);
    }
  });
  for (const resource of resources) resource.dispose();
}

export type Runtime = ReturnType<typeof createRuntime>;
