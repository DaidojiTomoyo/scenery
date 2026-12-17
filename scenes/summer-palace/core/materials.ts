import * as T from "three";
import { assetUrl } from "@/shared/assets";
import { randomSource } from "@/shared/random";

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d")! };
}

function createLacquerTimberMap() {
  const size = 256;
  const rand = randomSource(17505);
  const { canvas, ctx: w } = makeCanvas(size, size);
  w.fillStyle = "#dfd7cf";
  w.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 2) {
    const streak = 214 + Math.round(Math.sin(x * 0.27) * 14 + (rand() - 0.5) * 18);
    w.fillStyle = `rgb(${streak},${streak - 4},${streak - 7})`;
    w.fillRect(x, 0, 2, size);
  }
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    w.fillStyle = rand() > 0.5 ? "rgba(255,246,232,0.09)" : "rgba(38,14,10,0.12)";
    w.fillRect(x, y, 1.5, 6 + rand() * 26);
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function loadMap(
  loader: T.TextureLoader,
  file: string,
  fallbackHex: string,
  opts?: { repeatX?: boolean; repeatY?: boolean; linear?: boolean; version?: number },
) {
  const repeatX = opts?.repeatX ?? true;
  const repeatY = opts?.repeatY ?? true;
  const linear = opts?.linear ?? false;
  const version = opts?.version ?? 2;
  const tex: T.Texture<HTMLImageElement | HTMLCanvasElement> = loader.load(
    assetUrl(`/summer-palace/textures/${file}?v=${version}`),
    undefined,
    undefined,
    () => {
      const { canvas, ctx } = makeCanvas(4, 4);
      ctx.fillStyle = fallbackHex;
      ctx.fillRect(0, 0, 4, 4);
      tex.image = canvas;
      tex.needsUpdate = true;
    },
  );
  tex.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace;
  tex.wrapS = repeatX ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  tex.wrapT = repeatY ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

export type ImperialTextures = {
  glazedGold: T.Texture;
  glazedGreen: T.Texture;
  glazedGrey: T.Texture;
  tileNormal: T.Texture;
  tileRough: T.Texture;
  slateRoof: T.Texture;
  slateNormal: T.Texture;
  suzhouMap: T.Texture;
  suzhouReal1: T.Texture;
  suzhouReal2: T.Texture;
  marbleMap: T.Texture;
  marbleNormal: T.Texture;
  marbleRough: T.Texture;
  wallMap: T.Texture;
  wallNormal: T.Texture;
  wallRough: T.Texture;
  ashlarMap: T.Texture;
  ashlarNormal: T.Texture;
  ashlarRough: T.Texture;
  pavingMap: T.Texture;
  pavingNormal: T.Texture;
  pavingRough: T.Texture;
  lawnMap: T.Texture;
  lawnNormal: T.Texture;
  palaceLattice: T.Texture;
  marbleWindow: T.Texture;
  timberMap: T.Texture;
  timberNormal: T.Texture;
  timberRough: T.Texture;
  ready: Promise<void>;
};

export function createImperialTextures(): ImperialTextures {
  const manager = new T.LoadingManager();
  const ready = new Promise<void>((resolve) => {
    manager.onLoad = resolve;
    manager.onError = () => resolve();
  });
  const loader = new T.TextureLoader(manager);

  return {
    glazedGold: loadMap(loader, "glazed-gold.webp", "#cfa030"),
    glazedGreen: loadMap(loader, "glazed-green.webp", "#2a694c"),
    glazedGrey: loadMap(loader, "glazed-grey.webp", "#5a6063"),
    tileNormal: loadMap(loader, "tile-normal.webp", "#8080ff", { linear: true }),
    tileRough: loadMap(loader, "tile-rough.webp", "#888888", { linear: true }),
    slateRoof: loadMap(loader, "slate-roof.webp", "#666b6e"),
    slateNormal: loadMap(loader, "slate-normal.webp", "#8080ff", { linear: true }),
    suzhouMap: loadMap(loader, "suzhou-painting.webp", "#24555b", { repeatY: false }),
    suzhouReal1: loadMap(loader, "suzhou-real-1.webp", "#24555b", { repeatY: false }),
    suzhouReal2: loadMap(loader, "suzhou-real-2.webp", "#24555b", { repeatY: false }),
    marbleMap: loadMap(loader, "marble-real.webp", "#e4dfd4"),
    marbleNormal: loadMap(loader, "marble-normal.webp", "#8080ff", { linear: true }),
    marbleRough: loadMap(loader, "marble-rough.webp", "#b0b0b0", { linear: true }),
    wallMap: loadMap(loader, "palace-wall.webp", "#93362a"),
    wallNormal: loadMap(loader, "wall-normal.webp", "#8080ff", { linear: true }),
    wallRough: loadMap(loader, "wall-rough.webp", "#d0d0d0", { linear: true }),
    ashlarMap: loadMap(loader, "ashlar-real.webp", "#8e8b82"),
    ashlarNormal: loadMap(loader, "ashlar-normal.webp", "#8080ff", { linear: true }),
    ashlarRough: loadMap(loader, "ashlar-rough.webp", "#d8d8d8", { linear: true }),
    pavingMap: loadMap(loader, "paving-real.webp", "#96948c"),
    pavingNormal: loadMap(loader, "paving-normal.webp", "#8080ff", { linear: true }),
    pavingRough: loadMap(loader, "paving-rough.webp", "#c4c4c4", { linear: true }),
    lawnMap: loadMap(loader, "lawn-real.webp", "#5a6e3e"),
    lawnNormal: loadMap(loader, "lawn-normal.webp", "#8080ff", { linear: true }),
    palaceLattice: loadMap(loader, "palace-lattice.webp", "#4e1d16", { repeatX: false, repeatY: false }),
    marbleWindow: loadMap(loader, "marble-window.webp", "#cfc7b6", { repeatX: false, repeatY: false }),
    timberMap: createLacquerTimberMap(),
    timberNormal: loadMap(loader, "timber-normal.webp", "#8080ff", { linear: true }),
    timberRough: loadMap(loader, "timber-rough.webp", "#a0a0a0", { linear: true }),
    ready,
  };
}

/**
 * World-space organic macro weathering & lakeside waterline damp/moss patina
 * (handles both Mesh and InstancedMesh cleanly).
 */
export function applyArchitecturalWeathering(
  mat: T.MeshStandardMaterial,
  opts?: { waterline?: boolean; patinaStrength?: number },
) {
  const waterline = opts?.waterline ?? true;
  const strength = opts?.patinaStrength ?? 0.14;
  const prev = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.vertexShader =
      "varying vec3 spWorld;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        #include <project_vertex>
        vec4 spLocal = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          spLocal = instanceMatrix * spLocal;
        #endif
        spWorld = (modelMatrix * spLocal).xyz;
        `,
      );
    shader.fragmentShader =
      "varying vec3 spWorld;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        float macroA = sin(spWorld.x * 0.21 + spWorld.z * 0.17) * cos(spWorld.y * 0.31 - spWorld.x * 0.13);
        float macroB = sin(spWorld.x * 0.67 - spWorld.z * 0.59 + spWorld.y * 0.43);
        float patina = 1.0 + (macroA * 0.65 + macroB * 0.35) * ${strength.toFixed(3)};
        diffuseColor.rgb *= patina;
        ${
          waterline
            ? `
        float wet = 1.0 - smoothstep(0.05, 0.95, spWorld.y + macroB * 0.14);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.54, 0.58, 0.48), wet * 0.72);
        `
            : ""
        }
        `,
      );
  };
  mat.customProgramCacheKey = () => `sp_weather_${waterline ? 1 : 0}_${strength}`;
}

/**
 * True day/night architectural window shader:
 * - Daylight (night=0): crisp dark reflective interior glass (zero flat yellow glow)
 * - Night (night>0): warm lantern light blooms organically through the glass panes while frames stay silhouetted
 */
export function applyDayNightWindow(
  mat: T.MeshStandardMaterial,
  night: { value: number },
  kind: "palace" | "marbleBoat" | "stainedGlass",
) {
  const prev = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.spNight = night;
    shader.fragmentShader =
      "uniform float spNight;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
        #include <emissivemap_fragment>
        float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        ${
          kind === "palace"
            ? `
        float paneMask = 1.0 - smoothstep(0.16, 0.38, luma);
        totalEmissiveRadiance += spNight * paneMask * vec3(1.38, 0.70, 0.22);
        `
            : kind === "stainedGlass"
              ? `
        // True physical recessed stained-glass panes: dark jewel reflections in daylight, warm lantern bloom at night
        totalEmissiveRadiance += spNight * (diffuseColor.rgb * 0.85 + vec3(0.75, 0.42, 0.14)) * 1.1;
        `
              : `
        float woodMask = smoothstep(0.56, 0.74, luma) * (1.0 - smoothstep(0.08, 0.24, abs(diffuseColor.r - diffuseColor.b)));
        float glassMask = 1.0 - woodMask;
        totalEmissiveRadiance += spNight * glassMask * (diffuseColor.rgb * 0.55 + vec3(0.85, 0.48, 0.16)) * 0.95;
        `
        }
        `,
      );
  };
  mat.customProgramCacheKey = () => `sp_win_${kind}`;
}

/**
 * High-resolution Qing imperial gilded calligraphy plaque (匾额) with aged lacquer patina and red imperial seal.
 */
export function createPlaque(
  text: string,
  width: number,
  height: number,
  options?: { vertical?: boolean; bg?: string; border?: string },
) {
  const vertical = options?.vertical ?? false;
  const bg = options?.bg ?? "#102133";
  const border = options?.border ?? "#d5a742";
  const cw = vertical ? 256 : 512;
  const ch = vertical ? 384 : 200;
  const rand = randomSource(text.charCodeAt(0) * 97 + cw);
  const { canvas, ctx: c } = makeCanvas(cw, ch);

  c.fillStyle = "#4d1712";
  c.fillRect(0, 0, cw, ch);
  c.fillStyle = border;
  c.fillRect(7, 7, cw - 14, ch - 14);
  c.fillStyle = bg;
  c.fillRect(16, 16, cw - 32, ch - 32);
  c.strokeStyle = border;
  c.lineWidth = 2.5;
  c.strokeRect(22, 22, cw - 44, ch - 44);

  for (let i = 0; i < 900; i++) {
    const x = rand() * cw;
    const y = rand() * ch;
    c.fillStyle = rand() > 0.5 ? "rgba(255,244,214,0.035)" : "rgba(0,0,0,0.08)";
    c.fillRect(x, y, 2 + rand() * 8, 1.5);
  }

  c.fillStyle = "#9e241b";
  c.fillRect(cw / 2 - 9, 26, 18, 18);
  c.strokeStyle = "#e6b850";
  c.lineWidth = 1;
  c.strokeRect(cw / 2 - 9, 26, 18, 18);

  c.fillStyle = "#e8be59";
  c.shadowColor = "rgba(0,0,0,0.75)";
  c.shadowOffsetX = 2;
  c.shadowOffsetY = 3;
  c.shadowBlur = 4;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const chars = Array.from(text);
  const fontFamily = '"STKaiti", "Kaiti SC", "Songti SC", "Noto Serif SC", serif';
  if (vertical) {
    const fontSize = Math.floor((ch - 98) / Math.max(2, chars.length));
    c.font = `700 ${fontSize}px ${fontFamily}`;
    const step = (ch - 92) / chars.length;
    chars.forEach((chStr, idx) => {
      c.fillText(chStr, cw / 2, 54 + step * (idx + 0.5));
    });
  } else {
    const fontSize = Math.min(82, Math.floor((cw - 96) / Math.max(2, chars.length)));
    c.font = `700 ${fontSize}px ${fontFamily}`;
    const step = (cw - 92) / chars.length;
    chars.forEach((chStr, idx) => {
      c.fillText(chStr, 46 + step * (idx + 0.5), ch / 2 + 8);
    });
  }

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const frameMat = new T.MeshStandardMaterial({ color: 0x5c1c16, roughness: 0.62, metalness: 0.1 });
  const faceMat = new T.MeshStandardMaterial({ map, roughness: 0.46, metalness: 0.24 });
  const mesh = new T.Mesh(new T.BoxGeometry(width, height, 0.16), [
    frameMat,
    frameMat,
    frameMat,
    frameMat,
    faceMat,
    faceMat,
  ]);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Upgrade every named material inside a Blender-built Summer Palace GLB with real
 * Poly Haven CC0 photogrammetry albedo + tangent normal + roughness maps, real Wikimedia
 * Long Corridor paintings, world-space weathering, and true day/night window shaders.
 */
export function enhanceImperialModel(
  scene: T.Object3D,
  tex: ImperialTextures,
  night: { value: number },
  opts?: { isMarbleBoat?: boolean },
) {
  scene.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const mat = node.material;
    if (!(mat instanceof T.MeshStandardMaterial)) return;

    const name = mat.name;
    if (name === "imperial_glazed_gold" || name === "imperial_glazed") {
      mat.map = tex.glazedGold;
      mat.normalMap = tex.tileNormal;
      mat.normalScale.set(0.75, 0.75);
      mat.roughnessMap = tex.tileRough;
      mat.roughness = 0.42;
      mat.metalness = 0.1;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.1 });
    } else if (name === "imperial_glazed_green") {
      mat.map = tex.glazedGreen;
      mat.normalMap = tex.tileNormal;
      mat.normalScale.set(0.7, 0.7);
      mat.roughnessMap = tex.tileRough;
      mat.roughness = 0.42;
      mat.metalness = 0.08;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.1 });
    } else if (name === "imperial_glazed_grey") {
      mat.map = tex.glazedGrey;
      mat.normalMap = tex.tileNormal;
      mat.normalScale.set(0.85, 0.85);
      mat.roughnessMap = tex.tileRough;
      mat.roughness = 0.84;
      mat.metalness = 0.03;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.12 });
    } else if (name === "imperial_slate") {
      mat.map = tex.slateRoof;
      mat.normalMap = tex.slateNormal;
      mat.normalScale.set(0.9, 0.9);
      mat.roughness = 0.78;
      mat.metalness = 0.04;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.12 });
    } else if (name === "imperial_marble") {
      mat.map = tex.marbleMap;
      mat.normalMap = tex.marbleNormal;
      mat.normalScale.set(0.65, 0.65);
      mat.roughnessMap = tex.marbleRough;
      mat.roughness = 0.78;
      mat.metalness = 0.02;
      applyArchitecturalWeathering(mat, { waterline: true, patinaStrength: 0.13 });
    } else if (name === "imperial_stone") {
      mat.map = tex.ashlarMap;
      mat.normalMap = tex.ashlarNormal;
      mat.normalScale.set(1.05, 1.05);
      mat.roughnessMap = tex.ashlarRough;
      mat.roughness = 0.94;
      mat.metalness = 0.02;
      applyArchitecturalWeathering(mat, { waterline: true, patinaStrength: 0.16 });
    } else if (name === "imperial_timber") {
      mat.map = tex.timberMap;
      mat.normalMap = tex.timberNormal;
      mat.normalScale.set(0.55, 0.55);
      mat.roughnessMap = tex.timberRough;
      mat.roughness = 0.68;
      mat.metalness = 0.04;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.09 });
    } else if (name === "imperial_wall" || name === "imperial_matte") {
      mat.map = tex.wallMap;
      mat.normalMap = tex.wallNormal;
      mat.normalScale.set(0.75, 0.75);
      mat.roughnessMap = tex.wallRough;
      mat.roughness = 0.9;
      mat.metalness = 0.02;
      applyArchitecturalWeathering(mat, { waterline: true, patinaStrength: 0.14 });
    } else if (name === "imperial_paint") {
      mat.map = tex.suzhouReal1;
      mat.normalMap = tex.timberNormal;
      mat.normalScale.set(0.28, 0.28);
      mat.roughness = 0.68;
      mat.metalness = 0.05;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.08 });
    } else if (name === "imperial_paint_floral") {
      mat.map = tex.suzhouMap;
      mat.normalMap = tex.marbleNormal;
      mat.normalScale.set(0.25, 0.25);
      mat.roughness = 0.7;
      mat.metalness = 0.04;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.08 });
    } else if (name === "imperial_lantern" || name === "imperial_window") {
      const isBoat = opts?.isMarbleBoat === true;
      mat.map = isBoat ? tex.marbleWindow : tex.palaceLattice;
      mat.normalMap = tex.timberNormal;
      mat.normalScale.set(0.45, 0.45);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 1;
      mat.roughness = isBoat ? 0.22 : 0.44;
      mat.metalness = isBoat ? 0.16 : 0.04;
      applyDayNightWindow(mat, night, isBoat ? "marbleBoat" : "palace");
    } else if (name === "imperial_glass") {
      // Physical recessed dark-tinted / stained architectural glass panes behind 3D Blender mullions!
      mat.roughness = 0.14;
      mat.metalness = 0.35;
      mat.emissive.setHex(0x000000);
      applyDayNightWindow(mat, night, "stainedGlass");
    } else if (name === "imperial_brass" || name === "imperial_bronze") {
      mat.normalMap = tex.wallNormal;
      mat.normalScale.set(0.32, 0.32);
      mat.roughness = 0.34;
      mat.metalness = 0.72;
    } else if (name === "imperial_gold") {
      mat.roughness = 0.22;
      mat.metalness = 0.88;
    }
    mat.needsUpdate = true;
  });
}
