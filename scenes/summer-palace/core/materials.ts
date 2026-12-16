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

function loadPhotoMap(
  loader: T.TextureLoader,
  file: string,
  fallbackHex: string,
  repeatX: boolean,
  repeatY: boolean,
) {
  const tex: T.Texture<HTMLImageElement | HTMLCanvasElement> = loader.load(
    assetUrl(`/summer-palace/textures/${file}?v=1`),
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
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = repeatX ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  tex.wrapT = repeatY ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

export type ImperialTextures = {
  glazedGold: T.Texture;
  glazedGreen: T.Texture;
  glazedGrey: T.Texture;
  suzhouMap: T.Texture;
  marbleMap: T.Texture;
  wallMap: T.Texture;
  ashlarMap: T.Texture;
  palaceLattice: T.Texture;
  marbleWindow: T.Texture;
  timberMap: T.Texture;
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
    glazedGold: loadPhotoMap(loader, "glazed-gold.webp", "#cfa030", true, true),
    glazedGreen: loadPhotoMap(loader, "glazed-green.webp", "#2a694c", true, true),
    glazedGrey: loadPhotoMap(loader, "glazed-grey.webp", "#5a6063", true, true),
    suzhouMap: loadPhotoMap(loader, "suzhou-painting.webp", "#24555b", true, false),
    marbleMap: loadPhotoMap(loader, "marble.webp", "#e4dfd4", true, true),
    wallMap: loadPhotoMap(loader, "palace-wall.webp", "#93362a", true, true),
    ashlarMap: loadPhotoMap(loader, "ashlar-stone.webp", "#8e8b82", true, true),
    palaceLattice: loadPhotoMap(loader, "palace-lattice.webp", "#4e1d16", false, false),
    marbleWindow: loadPhotoMap(loader, "marble-window.webp", "#cfc7b6", false, false),
    timberMap: createLacquerTimberMap(),
    ready,
  };
}

/**
 * Inject world-space organic macro weathering & lakeside waterline damp/moss patina
 * so architectural surfaces never look repetitive or CG-clean.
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
        // Multi-scale world-space mineral weathering breaks up large tiled planes
        float macroA = sin(spWorld.x * 0.21 + spWorld.z * 0.17) * cos(spWorld.y * 0.31 - spWorld.x * 0.13);
        float macroB = sin(spWorld.x * 0.67 - spWorld.z * 0.59 + spWorld.y * 0.43);
        float patina = 1.0 + (macroA * 0.65 + macroB * 0.35) * ${strength.toFixed(3)};
        diffuseColor.rgb *= patina;
        ${
          waterline
            ? `
        // Natural waterline dampness & subtle olive moss patina near Kunming Lake surface
        float wet = 1.0 - smoothstep(0.05, 0.95, spWorld.y + macroB * 0.14);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.56, 0.60, 0.50), wet * 0.72);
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
 * - Daylight (night=0): crisp photographic carved wood mullions + deep dark reflective interior glass (NO flat yellow glow!)
 * - Night (night>0): warm lantern light blooms organically through the glass panes while mullions stay silhouetted!
 */
export function applyDayNightWindow(
  mat: T.MeshStandardMaterial,
  night: { value: number },
  kind: "palace" | "marbleBoat",
) {
  mat.onBeforeCompile = (shader) => {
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
        // Dark interior glass gaps behind red carved lattice catch warm palace lantern glow at night only
        float paneMask = 1.0 - smoothstep(0.14, 0.34, luma);
        totalEmissiveRadiance += spNight * paneMask * vec3(1.35, 0.68, 0.20);
        `
            : `
        // Marble Boat stained-glass & sky-reflecting panes glow warmly from within at dusk/night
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
 * Create a high-resolution Qing imperial gilded calligraphy plaque (匾额) with
 * aged lacquered wood grain, carved gilded border, and subtle vermilion imperial seal.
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

  // Lacquered outer frame + double gilded relief border
  c.fillStyle = "#4d1712";
  c.fillRect(0, 0, cw, ch);
  c.fillStyle = border;
  c.fillRect(7, 7, cw - 14, ch - 14);
  c.fillStyle = bg;
  c.fillRect(16, 16, cw - 32, ch - 32);
  c.strokeStyle = border;
  c.lineWidth = 2.5;
  c.strokeRect(22, 22, cw - 44, ch - 44);

  // Subtle historical lacquer patina & fine wood grain
  for (let i = 0; i < 900; i++) {
    const x = rand() * cw;
    const y = rand() * ch;
    c.fillStyle = rand() > 0.5 ? "rgba(255,244,214,0.035)" : "rgba(0,0,0,0.08)";
    c.fillRect(x, y, 2 + rand() * 8, 1.5);
  }

  // Traditional red imperial seal accent centered near top/left
  c.fillStyle = "#9e241b";
  c.fillRect(cw / 2 - 9, 26, 18, 18);
  c.strokeStyle = "#e6b850";
  c.lineWidth = 1;
  c.strokeRect(cw / 2 - 9, 26, 18, 18);

  // Authentic gilded calligraphy lettering with soft carved relief shadow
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
  const faceMat = new T.MeshStandardMaterial({ map, roughness: 0.48, metalness: 0.24 });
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
 * Upgrade every named material inside a loaded Summer Palace GLB with photographic R2
 * PBR albedo & bump textures, world-space weathering/AO, and true day/night window shaders.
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
      mat.bumpMap = tex.glazedGold;
      mat.bumpScale = 0.048;
      mat.roughness = 0.26;
      mat.metalness = 0.1;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.1 });
    } else if (name === "imperial_glazed_green") {
      mat.map = tex.glazedGreen;
      mat.bumpMap = tex.glazedGreen;
      mat.bumpScale = 0.042;
      mat.roughness = 0.28;
      mat.metalness = 0.08;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.1 });
    } else if (name === "imperial_glazed_grey") {
      mat.map = tex.glazedGrey;
      mat.bumpMap = tex.glazedGrey;
      mat.bumpScale = 0.052;
      mat.roughness = 0.72;
      mat.metalness = 0.03;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.12 });
    } else if (name === "imperial_marble") {
      mat.map = tex.marbleMap;
      mat.bumpMap = tex.marbleMap;
      mat.bumpScale = 0.024;
      mat.roughness = 0.72;
      mat.metalness = 0.02;
      applyArchitecturalWeathering(mat, { waterline: true, patinaStrength: 0.13 });
    } else if (name === "imperial_stone") {
      mat.map = tex.ashlarMap;
      mat.bumpMap = tex.ashlarMap;
      mat.bumpScale = 0.045;
      mat.roughness = 0.9;
      mat.metalness = 0.02;
      applyArchitecturalWeathering(mat, { waterline: true, patinaStrength: 0.16 });
    } else if (name === "imperial_timber") {
      mat.map = tex.timberMap;
      mat.bumpMap = tex.timberMap;
      mat.bumpScale = 0.016;
      mat.roughness = 0.56;
      mat.metalness = 0.04;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.09 });
    } else if (name === "imperial_wall" || name === "imperial_matte") {
      mat.map = tex.wallMap;
      mat.bumpMap = tex.wallMap;
      mat.bumpScale = 0.026;
      mat.roughness = 0.86;
      mat.metalness = 0.02;
      applyArchitecturalWeathering(mat, { waterline: true, patinaStrength: 0.14 });
    } else if (name === "imperial_paint") {
      mat.map = tex.suzhouMap;
      mat.bumpMap = tex.suzhouMap;
      mat.bumpScale = 0.012;
      mat.roughness = 0.66;
      mat.metalness = 0.06;
      applyArchitecturalWeathering(mat, { waterline: false, patinaStrength: 0.08 });
    } else if (name === "imperial_lantern" || name === "imperial_window") {
      // Photographic carved palace lattice or Marble Boat stained-glass bay (ZERO flat yellow paper in daylight!)
      const isBoat = opts?.isMarbleBoat === true;
      mat.map = isBoat ? tex.marbleWindow : tex.palaceLattice;
      mat.bumpMap = mat.map;
      mat.bumpScale = 0.022;
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 1;
      mat.roughness = isBoat ? 0.24 : 0.42;
      mat.metalness = isBoat ? 0.14 : 0.04;
      applyDayNightWindow(mat, night, isBoat ? "marbleBoat" : "palace");
    } else if (name === "imperial_glass") {
      mat.map = tex.marbleWindow;
      mat.roughness = 0.18;
      mat.metalness = 0.22;
      mat.emissive.setHex(0x000000);
      applyDayNightWindow(mat, night, "marbleBoat");
    } else if (name === "imperial_brass") {
      mat.roughness = 0.34;
      mat.metalness = 0.62;
    }
    mat.needsUpdate = true;
  });
}
