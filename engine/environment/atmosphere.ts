import { rainEffects, type RainCover } from "./rain";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { skyFragment } from "./sky";
import { slopes, waterShader } from "./water";

export type AtmosphereSettings = {
  textureRoot: string;
  waterCenterX: number;
  waterSize?: number;
  hazeScale?: number;
  createShelter?: () => { texture: T.Texture; tile: T.Vector3; update: (x: number, z: number) => void };
  daylight?: readonly ([number, number, number] | undefined)[];
  cover: RainCover;
};
export type Environment = ReturnType<typeof atmosphere>["hills"];
const moods = [
  {
    altitude: 0.174,
    azimuth: Math.PI + 1.012,
    zenith: 0x138cdb,
    haze: 0xffc686,
    light: 0xffbc75,
    fog: 0xc2d4de,
    lake: 0x376968,
    strength: 3.2,
  },
  {
    altitude: 0.87,
    azimuth: Math.PI + 0.65,
    zenith: 0x307ecb,
    haze: 0xc5eaff,
    light: 0xfff4df,
    fog: 0xc3def2,
    lake: 0x377c79,
    strength: 2.68,
  },
  {
    altitude: 0.139,
    azimuth: Math.PI + 0.44,
    zenith: 0x645e96,
    haze: 0xff9770,
    light: 0xff8840,
    fog: 0xe7a596,
    lake: 0x454860,
    strength: 2.15,
  },
  {
    altitude: 0.237,
    azimuth: Math.PI + 0.167,
    zenith: 0x0c214b,
    haze: 0x7496b5,
    light: 0x9fc7ff,
    fog: 0x4d6d8a,
    lake: 0x102838,
    strength: 0.58,
  },
  {
    altitude: 0.58,
    azimuth: Math.PI + 0.89,
    zenith: 0x8295a5,
    haze: 0xced8d8,
    light: 0xbeced4,
    fog: 0xb4c6ca,
    lake: 0x436463,
    strength: 0.84,
  },
];

// Keep the reflector's projection and texture together. Between updates it still
// projects world points correctly, while the ripple shader animates every frame.
function cacheReflection(lake: Reflector, minInterval = 0) {
  const render = lake.onBeforeRender.bind(lake);
  const position = new T.Vector3();
  const rotation = new T.Quaternion();
  const projection = new T.Matrix4();
  let lastUpdate = -Infinity;
  lake.onBeforeRender = (renderer, scene, camera, ...args) => {
    if (camera.position.y < 0) return;
    const now = performance.now();
    const elapsed = now - lastUpdate;
    if (elapsed < minInterval) return;
    if (
      elapsed < 95 &&
      position.distanceToSquared(camera.position) < 0.09 ** 2 &&
      Math.abs(rotation.dot(camera.quaternion)) > 0.9998 &&
      projection.equals(camera.projectionMatrix)
    )
      return;
    position.copy(camera.position);
    rotation.copy(camera.quaternion);
    projection.copy(camera.projectionMatrix);
    lastUpdate = now;
    render(renderer, scene, camera, ...args);
  };
  return () => {
    lastUpdate = -Infinity;
  };
}

export function atmosphere(scene: T.Scene, mobile: boolean, settings: AtmosphereSettings) {
  const waves = slopes();
  // Decode these local assets alongside procedural geometry and shader compilation.
  const manager = new T.LoadingManager();
  const loader = new T.TextureLoader(manager);
  const ready = new Promise<void>((resolve) => {
    manager.onLoad = resolve;
  });
  const clouds = loader.load(settings.textureRoot + "/clouds.webp");
  function surfaceMap(name: string, fallback: string) {
    const texture: T.Texture<HTMLImageElement | HTMLCanvasElement> = loader.load(
      settings.textureRoot + "/" + name + ".webp",
      undefined,
      undefined,
      () => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = fallback;
        ctx.fillRect(0, 0, 1, 1);
        texture.image = canvas;
        texture.needsUpdate = true;
      },
    );
    return texture;
  }
  const granite = surfaceMap("granite", "#a19a92");
  granite.wrapS = granite.wrapT = T.MirroredRepeatWrapping;
  granite.anisotropy = 4;
  const lotus = surfaceMap("lotus", "#6ba75c");
  lotus.anisotropy = 4;
  // A failed request should still leave the lake walkable, with a distant
  // silhouette instead of an opaque black rectangle where the forest belongs.
  function forestTexture(url: string) {
    const texture: T.Texture<HTMLImageElement | HTMLCanvasElement> = loader.load(
      url,
      undefined,
      undefined,
      () => {
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 32;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "white";
        context.fillRect(0, 0, 64, 32);
        context.fillStyle = "#365448";
        for (let x = 0; x < 64; x++) context.fillRect(x, 13 + Math.sin(x) * 2, 1, 32);
        texture.image = canvas;
        texture.needsUpdate = true;
      },
    );
    return texture;
  }
  const trees = forestTexture(settings.textureRoot + "/trees.webp");
  const canopy = surfaceMap("canopy", "#375d34");
  canopy.wrapS = canopy.wrapT = T.MirroredRepeatWrapping;
  canopy.anisotropy = 4;
  const foothills = forestTexture(settings.textureRoot + "/foothills.webp");
  clouds.wrapS = trees.wrapS = foothills.wrapS = T.MirroredRepeatWrapping;
  const uniforms = {
    night: { value: 0 },
    rain: { value: 0 },
    sun: { value: new T.Vector3() },
    zenith: { value: new T.Color() },
    haze: { value: new T.Color() },
    radiance: { value: new T.Color() },
    waterColor: { value: new T.Color() },
    clock: { value: 0 },
    waves: { value: waves },
    boat: { value: new T.Vector4() },
    clouds: { value: clouds },
    mist: { value: new T.Color() },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(2000, 32, 20),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 ray;
      varying float longitude;
      void main(){
        ray=position;
        longitude=uv.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        gl_Position.z=gl_Position.w;
      }`,
      fragmentShader: skyFragment,
    }),
  );
  sky.frustumCulled = false;
  // Let foreground depth reject hidden water and sky fragments before shading.
  sky.renderOrder = 2;
  const waterSize = settings.waterSize ?? 5000;
  const lake = new Reflector(new T.PlaneGeometry(waterSize, waterSize), {
    textureWidth: mobile ? 512 : 1024,
    textureHeight: mobile ? 512 : 640,
    multisample: 0,
    shader: waterShader,
  });
  lake.position.x = settings.waterCenterX;
  lake.renderOrder = 1;
  lake.rotation.x = -Math.PI / 2;
  const invalidateReflection = cacheReflection(lake);
  const mirror = lake.getRenderTarget().texture;
  mirror.generateMipmaps = true;
  mirror.minFilter = T.LinearMipmapLinearFilter;
  lake.receiveShadow = true;
  const material = lake.material as T.ShaderMaterial;
  material.lights = true;
  const shelter = settings.createShelter?.();
  if (shelter) {
    material.defines.SHORE_SHELTER = 1;
    material.uniforms.shelterMap = { value: shelter.texture };
    material.uniforms.shelterTile = { value: shelter.tile };
  }
  Object.assign(material.uniforms, uniforms);
  const finish = rainEffects(mobile, lake, uniforms.rain, uniforms.clock, granite, settings.cover);
  const invalidatePuddles = cacheReflection(finish.plane, mobile ? 64 : 45);
  finish.update(false);
  scene.add(finish.plane, finish.drops);
  const fog = new T.FogExp2(0xdbe6df, 0.00072);
  scene.fog = fog;
  const fill = new T.HemisphereLight(0xd3e8ff, 0xb6a58e, 1.9);
  const key = new T.DirectionalLight(0xffe5b4, 2);
  key.castShadow = true;
  const span = mobile ? 1024 : 2048;
  key.shadow.mapSize.set(span, span);
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 142 });
  key.shadow.normalBias = 0.025;
  key.shadow.bias = -0.00024;
  key.shadow.radius = 3.0;
  scene.add(sky, lake, fill, key, key.target);
  let solar = false;
  function setMood(index: number) {
    invalidateReflection();
    invalidatePuddles();
    const m = moods[index];
    const night = index === 3;
    const rain = index === 4;
    uniforms.rain.value = Number(rain);
    uniforms.night.value = Number(night);
    fill.color.set(night ? 0x9fbdff : rain ? 0xd5e2ee : 0xdceaff);
    fill.groundColor.set(night ? 0x897e8e : rain ? 0x978f77 : 0xc2ab8c);
    fog.density = (night ? 0.00042 : rain ? 0.00181 : 0.00055) * (settings.hazeScale ?? 1);
    const direction = settings.daylight?.[index];
    solar = !!direction;
    if (direction) uniforms.sun.value.fromArray(direction);
    else uniforms.sun.value.set(-Math.sin(m.azimuth), m.altitude, -Math.cos(m.azimuth)).normalize();
    uniforms.zenith.value.set(m.zenith);
    uniforms.haze.value.set(m.haze);
    uniforms.radiance.value.set(m.light);
    uniforms.waterColor.value.set(m.lake);
    key.color.set(m.light);
    key.intensity = m.strength;
    fill.intensity = [1.43, 1.62, 1.21, 0.61, 2.28][index];
    key.shadow.radius = rain ? 6 : 2.45;
    fog.color.set(m.fog);
    uniforms.mist.value.copy(fog.color);
  }
  return {
    ready,
    reflectionTarget: lake.getRenderTarget(),
    lotus,
    finish: finish.apply,
    night: uniforms.night,
    clock: uniforms.clock,
    boat: uniforms.boat.value,
    hills: { trees, foothills, canopy, uniforms },
    setMood,
    update(time: number, camera: T.Camera, sailing: boolean) {
      shelter?.update(camera.position.x, camera.position.z);
      finish.update(sailing);
      uniforms.clock.value = time;
      // Snap the shadow volume to keep the map stable as the viewer walks.
      key.target.position.set(
        Math.round(camera.position.x),
        Math.max(0, Math.round(camera.position.y - 1.62)),
        Math.round(camera.position.z),
      );
      key.position.copy(uniforms.sun.value);
      if (!solar) key.position.y = Math.max(0.58, key.position.y);
      key.position.multiplyScalar(54).add(key.target.position);
    },
    dispose() {
      key.shadow.dispose();
      lake.dispose();
      finish.plane.dispose();
      shelter?.texture.dispose();
      granite.dispose();
      waves.dispose();
      clouds.dispose();
      trees.dispose();
      canopy.dispose();
      foothills.dispose();
    },
  };
}
