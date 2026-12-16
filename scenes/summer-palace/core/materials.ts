import * as T from "three";
import { randomSource } from "@/shared/random";

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d")! };
}

function finalizeTexture(canvas: HTMLCanvasElement, srgb = true, repeat = true) {
  const map = new T.CanvasTexture(canvas);
  if (repeat) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
  }
  if (srgb) map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/**
 * Seamless tubular imperial glazed/grey roof tile albedo + height bump texture.
 * U runs across tile rows (vertical tubular flutes); V runs down-slope (overlapping tile laps).
 */
function createRoofTileMaps() {
  const size = 512;
  const rand = randomSource(17501);
  const { canvas: colCanvas, ctx: c } = makeCanvas(size, size);
  const { canvas: bumpCanvas, ctx: b } = makeCanvas(size, size);

  const cols = 16; // 16 tubular barrel tiles per repeat (~3.2m wide -> 20cm tile pitch)
  const rows = 8; // 8 overlapping tile laps per repeat
  const colW = size / cols;
  const rowH = size / rows;

  c.fillStyle = "#c8c8c8";
  c.fillRect(0, 0, size, size);
  b.fillStyle = "#404040";
  b.fillRect(0, 0, size, size);

  for (let i = 0; i < cols; i++) {
    const x0 = i * colW;
    // Slight per-column kiln-glaze tone shift
    const colShift = Math.round((rand() - 0.5) * 18);

    // Cylindrical barrel tile shading across column width
    const grad = c.createLinearGradient(x0, 0, x0 + colW, 0);
    grad.addColorStop(0.0, `rgb(${128 + colShift},${128 + colShift},${126 + colShift})`);
    grad.addColorStop(0.16, `rgb(${182 + colShift},${182 + colShift},${180 + colShift})`);
    grad.addColorStop(0.36, `rgb(${246 + colShift * 0.4},${246 + colShift * 0.4},${244 + colShift * 0.4})`);
    grad.addColorStop(0.58, `rgb(${210 + colShift},${210 + colShift},${208 + colShift})`);
    grad.addColorStop(0.84, `rgb(${144 + colShift},${144 + colShift},${142 + colShift})`);
    grad.addColorStop(1.0, `rgb(${112 + colShift},${112 + colShift},${110 + colShift})`);
    c.fillStyle = grad;
    c.fillRect(x0, 0, colW, size);

    const bGrad = b.createLinearGradient(x0, 0, x0 + colW, 0);
    bGrad.addColorStop(0.0, "#1c1c1c");
    bGrad.addColorStop(0.2, "#a8a8a8");
    bGrad.addColorStop(0.45, "#f5f5f5");
    bGrad.addColorStop(0.75, "#9c9c9c");
    bGrad.addColorStop(1.0, "#1c1c1c");
    b.fillStyle = bGrad;
    b.fillRect(x0, 0, colW, size);

    // Horizontal overlapping tile lap joints & subtle weathering stains
    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH;
      const tone = (rand() - 0.5) * 0.12;
      if (tone > 0) {
        c.fillStyle = `rgba(255,255,250,${tone.toFixed(3)})`;
      } else {
        c.fillStyle = `rgba(28,24,18,${(-tone).toFixed(3)})`;
      }
      c.fillRect(x0, y0, colW, rowH);

      // Shadow line right below each overlapping tile lip
      c.fillStyle = "rgba(18,16,12,0.34)";
      c.fillRect(x0, y0, colW, 3);
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.fillRect(x0, y0 + 3, colW, 2);

      b.fillStyle = "rgba(0,0,0,0.45)";
      b.fillRect(x0, y0, colW, 4);
    }
  }

  // Fine mineral dust and kiln glaze micro-speckles
  for (let k = 0; k < 2600; k++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand() > 0.5 ? 255 : 22;
    c.fillStyle = `rgba(${v},${v},${v},${(0.03 + rand() * 0.06).toFixed(3)})`;
    c.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 3);
  }

  return {
    map: finalizeTexture(colCanvas, true, true),
    bumpMap: finalizeTexture(bumpCanvas, false, true),
  };
}

/**
 * Seamless Suzhou / Hexi Qing imperial polychrome beam painting (苏式彩画额枋).
 * Rich turquoise-green and cobalt-blue graded ground, gilded frames, and arched painted cartouches.
 */
function createSuzhouPaintingMap() {
  const w = 1024;
  const h = 256;
  const rand = randomSource(17502);
  const { canvas, ctx: c } = makeCanvas(w, h);

  // Graded turquoise-to-cobalt Qing mineral pigment base
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, "#1b4454");
  bg.addColorStop(0.18, "#225a62");
  bg.addColorStop(0.5, "#266c5a");
  bg.addColorStop(0.82, "#1f5563");
  bg.addColorStop(1.0, "#153644");
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);

  // Top & bottom imperial crimson + gold-leaf framing fillets
  c.fillStyle = "#6c1f19";
  c.fillRect(0, 0, w, 14);
  c.fillRect(0, h - 14, w, 14);
  c.fillStyle = "#dcb14d";
  c.fillRect(0, 14, w, 7);
  c.fillRect(0, h - 21, w, 7);
  c.fillStyle = "#2b7e62";
  c.fillRect(0, 21, w, 10);
  c.fillRect(0, h - 31, w, 10);

  // Two repeating bays per 1024px repeat: each has end brackets (箍头) and central arched baofu (包袱画心)
  const bayW = w / 2;
  for (let bay = 0; bay < 2; bay++) {
    const bx = bay * bayW;
    const cx = bx + bayW / 2;

    // Bracket end bands (箍头) in deep royal blue & gold meander
    for (const ex of [bx + 8, bx + bayW - 64]) {
      c.fillStyle = "#193a58";
      c.fillRect(ex, 36, 56, h - 72);
      c.strokeStyle = "#e3b854";
      c.lineWidth = 3;
      c.strokeRect(ex + 3, 39, 50, h - 78);
      // Inner emerald scroll square
      c.fillStyle = "#2c785c";
      c.fillRect(ex + 12, 54, 32, h - 108);
      c.strokeStyle = "#f0cf78";
      c.lineWidth = 2;
      c.strokeRect(ex + 15, 57, 26, h - 114);
    }

    // Central arched Suzhou cartouche (包袱心) with antique warm parchment ground & layered ink landscape
    const px = cx - 138;
    const pw = 276;
    c.save();
    c.beginPath();
    c.moveTo(px, 44);
    c.lineTo(px + pw, 44);
    c.quadraticCurveTo(px + pw + 18, h * 0.56, px + pw - 22, h - 42);
    c.quadraticCurveTo(cx, h - 28, px + 22, h - 42);
    c.quadraticCurveTo(px - 18, h * 0.56, px, 44);
    c.closePath();

    const silk = c.createLinearGradient(0, 44, 0, h - 36);
    silk.addColorStop(0, "#bfb498");
    silk.addColorStop(0.45, "#d2c7ac");
    silk.addColorStop(1, "#ada185");
    c.fillStyle = silk;
    c.fill();

    // Clip to paint layered blue-green shanshui peaks, misty clouds, pine, & lakeside pavilion
    c.clip();
    // Soft ink cloud bands across upper sky
    c.fillStyle = "rgba(244,236,216,0.34)";
    c.beginPath();
    c.ellipse(cx - 42, 74, 68, 12, -0.06, 0, Math.PI * 2);
    c.ellipse(cx + 52, 82, 54, 10, 0.08, 0, Math.PI * 2);
    c.fill();

    // Distant indigo-teal peak
    c.fillStyle = "rgba(56,92,102,0.58)";
    c.beginPath();
    c.moveTo(px - 10, h - 34);
    c.quadraticCurveTo(cx - 72, 78, cx - 8, 118);
    c.quadraticCurveTo(cx + 68, 82, px + pw + 10, h - 34);
    c.closePath();
    c.fill();

    // Mid-ground malachite ridge with ink contour line
    c.fillStyle = "rgba(42,84,64,0.78)";
    c.beginPath();
    c.moveTo(px - 10, h - 26);
    c.quadraticCurveTo(cx - 95, 118, cx - 22, 146);
    c.quadraticCurveTo(cx + 46, 112, px + pw + 10, h - 26);
    c.closePath();
    c.fill();

    // Foreground water shimmer & curved ink willow/pine branches
    c.fillStyle = "rgba(96,126,124,0.38)";
    c.fillRect(px, h - 62, pw, 36);
    c.strokeStyle = "#3a281d";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(px + 28, h - 30);
    c.quadraticCurveTo(px + 42, 124, px + 72, 104);
    c.stroke();
    c.fillStyle = "#2b4d34";
    for (const [dx, dy, r] of [
      [62, 106, 16],
      [78, 98, 14],
      [48, 114, 13],
    ]) {
      c.beginPath();
      c.ellipse(px + dx, dy, r, r * 0.55, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Miniature crimson lakeside pavilion with upturned gilded eaves
    const pvX = cx + (bay === 0 ? 12 : -28);
    c.fillStyle = "#8d2b20";
    c.fillRect(pvX - 14, 134, 28, 20);
    c.fillStyle = "#c9962c";
    c.beginPath();
    c.moveTo(pvX - 24, 136);
    c.quadraticCurveTo(pvX, 122, pvX + 24, 136);
    c.lineTo(pvX + 14, 126);
    c.lineTo(pvX - 14, 126);
    c.closePath();
    c.fill();
    c.restore();

    // Subtle shadowed inner recess + triple gold border around arched cartouche
    c.beginPath();
    c.moveTo(px, 44);
    c.lineTo(px + pw, 44);
    c.quadraticCurveTo(px + pw + 18, h * 0.56, px + pw - 22, h - 42);
    c.quadraticCurveTo(cx, h - 28, px + 22, h - 42);
    c.quadraticCurveTo(px - 18, h * 0.56, px, 44);
    c.closePath();
    c.strokeStyle = "#d9ae4c";
    c.lineWidth = 4;
    c.stroke();

    // Flanking gilded lotus & cloud curls between cartouche and brackets
    for (const side of [-1, 1]) {
      const fx = cx + side * 176;
      c.strokeStyle = "#e2b54d";
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(fx, h / 2, 18, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = "#c44530";
      c.beginPath();
      c.arc(fx, h / 2, 7, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#76b898";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(fx, h / 2 - 26, 9, 0, Math.PI * 2);
      c.arc(fx, h / 2 + 26, 9, 0, Math.PI * 2);
      c.stroke();
    }
  }

  // Subtle historical pigment patina & timber grain overlay
  for (let i = 0; i < 3200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    c.fillStyle = rand() > 0.45 ? "rgba(25,18,12,0.065)" : "rgba(248,236,204,0.045)";
    c.fillRect(x, y, 2 + rand() * 8, 1 + rand() * 2);
  }

  return finalizeTexture(canvas, true, true);
}

/**
 * Seamless Hanbaiyu white marble (汉白玉) albedo + bump texture with soft veins & carved weathering.
 */
function createMarbleMaps() {
  const size = 512;
  const rand = randomSource(17503);
  const { canvas: colCanvas, ctx: c } = makeCanvas(size, size);
  const { canvas: bumpCanvas, ctx: b } = makeCanvas(size, size);

  c.fillStyle = "#e5e0d4";
  c.fillRect(0, 0, size, size);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, size, size);

  // Subtle warm-grey cloud veins characteristic of Fangshan Hanbaiyu marble
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 36 + rand() * 96;
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    const cool = rand() > 0.45;
    g.addColorStop(0, cool ? "rgba(155,152,142,0.15)" : "rgba(204,192,168,0.14)");
    g.addColorStop(1, "rgba(229,224,212,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  // Faint diagonal calcite veins
  for (let i = 0; i < 22; i++) {
    let x = rand() * size;
    let y = rand() * size;
    c.strokeStyle = `rgba(136,133,124,${(0.08 + rand() * 0.1).toFixed(3)})`;
    c.lineWidth = 0.8 + rand() * 2.2;
    c.beginPath();
    c.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += 18 + rand() * 34;
      y += (rand() - 0.35) * 32;
      c.lineTo(x, y);
    }
    c.stroke();
  }

  // Carved block seams (subtle horizontal stone courses)
  const courses = 4;
  const ch = size / courses;
  for (let row = 0; row < courses; row++) {
    const y = row * ch;
    c.fillStyle = "rgba(88,83,74,0.22)";
    c.fillRect(0, y, size, 2);
    b.fillStyle = "#363636";
    b.fillRect(0, y, size, 3);
    const offset = row % 2 ? 128 : 0;
    for (let x = offset; x < size; x += 256) {
      c.fillRect(x, y, 2, ch);
      b.fillRect(x, y, 3, ch);
    }
  }

  // Fine crystalline marble grain
  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const bright = rand() > 0.5;
    c.fillStyle = bright ? "rgba(255,253,246,0.12)" : "rgba(110,105,96,0.08)";
    c.fillRect(x, y, 2, 2);
    b.fillStyle = bright ? "rgba(215,215,215,0.22)" : "rgba(58,58,58,0.22)";
    b.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(colCanvas, true, true),
    bumpMap: finalizeTexture(bumpCanvas, false, true),
  };
}

/**
 * Seamless Beijing grey granite ashlar masonry (青白条石砌体) for Foxiang Ge's 20m citadel plinth,
 * stone bridges, and lake embankments.
 */
function createAshlarStoneMaps() {
  const size = 512;
  const rand = randomSource(17504);
  const { canvas: colCanvas, ctx: c } = makeCanvas(size, size);
  const { canvas: bumpCanvas, ctx: b } = makeCanvas(size, size);

  c.fillStyle = "#5c5952";
  c.fillRect(0, 0, size, size);
  b.fillStyle = "#242424";
  b.fillRect(0, 0, size, size);

  const rows = 8;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    let x = r % 2 ? -56 : 0;
    while (x < size) {
      const bw = 92 + Math.round(rand() * 54);
      const tone = 132 + Math.round((rand() - 0.5) * 34);
      const warm = Math.round((rand() - 0.5) * 10);
      c.fillStyle = `rgb(${tone + warm},${tone + Math.round(warm * 0.6)},${tone - 6})`;
      c.fillRect(x + 2, y + 2, bw - 4, rh - 4);

      // Subtle bevel highlight on upper stone edge & mortar shadow at lower edge
      c.fillStyle = "rgba(242,238,226,0.14)";
      c.fillRect(x + 2, y + 2, bw - 4, 3);
      c.fillStyle = "rgba(32,30,26,0.2)";
      c.fillRect(x + 2, y + rh - 5, bw - 4, 3);

      const bv = 165 + Math.round((rand() - 0.5) * 40);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x + 3, y + 3, bw - 6, rh - 6);
      x += bw;
    }
  }

  // Weathering patina, mineral pores, and sparse stone moss
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const moss = rand() < 0.06;
    c.fillStyle = moss
      ? "rgba(74,90,48,0.18)"
      : rand() > 0.5
        ? "rgba(245,240,228,0.08)"
        : "rgba(35,33,28,0.11)";
    c.fillRect(x, y, 1 + rand() * 3, 1 + rand() * 3);
    b.fillStyle = rand() > 0.5 ? "rgba(230,230,230,0.16)" : "rgba(30,30,30,0.16)";
    b.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(colCanvas, true, true),
    bumpMap: finalizeTexture(bumpCanvas, false, true),
  };
}

/**
 * Imperial cinnabar-red lacquer timber (朱漆木柱/额枋) and aged palace masonry wall (故宫红墙).
 */
function createImperialTimberAndWallMaps() {
  const size = 256;
  const rand = randomSource(17505);
  const { canvas: woodCanvas, ctx: w } = makeCanvas(size, size);
  const { canvas: wallCanvas, ctx: m } = makeCanvas(size, size);

  // Lacquered timber: vertical wood fibres with subtle lustre modulation
  w.fillStyle = "#d8d0c8";
  w.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 2) {
    const streak = 212 + Math.round(Math.sin(x * 0.27) * 14 + (rand() - 0.5) * 18);
    w.fillStyle = `rgb(${streak},${streak - 4},${streak - 8})`;
    w.fillRect(x, 0, 2, size);
  }
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    w.fillStyle = rand() > 0.5 ? "rgba(255,246,232,0.08)" : "rgba(42,16,12,0.1)";
    w.fillRect(x, y, 1.5, 6 + rand() * 24);
  }

  // Palace lime-plastered crimson wall: subtle chalky weathering and faint masonry lines
  m.fillStyle = "#d4ccc6";
  m.fillRect(0, 0, size, size);
  for (let i = 0; i < 36; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 64;
    const g = m.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? "rgba(248,236,225,0.14)" : "rgba(78,36,28,0.14)");
    g.addColorStop(1, "rgba(212,204,198,0)");
    m.fillStyle = g;
    m.beginPath();
    m.arc(x, y, r, 0, Math.PI * 2);
    m.fill();
  }
  for (let y = 0; y < size; y += 24) {
    m.fillStyle = "rgba(56,28,22,0.1)";
    m.fillRect(0, y, size, 1.5);
  }
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    m.fillStyle = rand() > 0.5 ? "rgba(255,248,240,0.07)" : "rgba(48,22,18,0.09)";
    m.fillRect(x, y, 2, 2);
  }

  return {
    timberMap: finalizeTexture(woodCanvas, true, true),
    wallMap: finalizeTexture(wallCanvas, true, true),
  };
}

export type ImperialTextures = ReturnType<typeof createImperialTextures>;

export function createImperialTextures() {
  const roof = createRoofTileMaps();
  const suzhou = createSuzhouPaintingMap();
  const marble = createMarbleMaps();
  const ashlar = createAshlarStoneMaps();
  const { timberMap, wallMap } = createImperialTimberAndWallMaps();
  return {
    roofMap: roof.map,
    roofBump: roof.bumpMap,
    suzhouMap: suzhou,
    marbleMap: marble.map,
    marbleBump: marble.bumpMap,
    ashlarMap: ashlar.map,
    ashlarBump: ashlar.bumpMap,
    timberMap,
    wallMap,
  };
}

/**
 * Create a high-resolution Qing imperial gilded calligraphy plaque (匾额).
 */
export function createPlaque(
  text: string,
  width: number,
  height: number,
  options?: { vertical?: boolean; bg?: string; border?: string },
) {
  const vertical = options?.vertical ?? false;
  const bg = options?.bg ?? "#13293f";
  const border = options?.border ?? "#dfb146";
  const cw = vertical ? 256 : 512;
  const ch = vertical ? 384 : 200;
  const { canvas, ctx: c } = makeCanvas(cw, ch);

  // Lacquered outer frame + gilded inner dragon border
  c.fillStyle = "#5a1c16";
  c.fillRect(0, 0, cw, ch);
  c.fillStyle = border;
  c.fillRect(8, 8, cw - 16, ch - 16);
  c.fillStyle = bg;
  c.fillRect(18, 18, cw - 36, ch - 36);
  c.strokeStyle = border;
  c.lineWidth = 3;
  c.strokeRect(24, 24, cw - 48, ch - 48);

  // Corner gold ruyi ornaments
  c.fillStyle = border;
  for (const [cx, cy] of [
    [28, 28],
    [cw - 28, 28],
    [28, ch - 28],
    [cw - 28, ch - 28],
  ]) {
    c.beginPath();
    c.arc(cx, cy, 5, 0, Math.PI * 2);
    c.fill();
  }

  // Traditional gilded calligraphy lettering
  c.fillStyle = "#f2cb66";
  c.shadowColor = "rgba(0,0,0,0.65)";
  c.shadowOffsetX = 2;
  c.shadowOffsetY = 3;
  c.shadowBlur = 4;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const chars = Array.from(text);
  const fontFamily = '"Songti SC", "STKaiti", "Kaiti SC", "Noto Serif SC", "PingFang SC", serif';
  if (vertical) {
    const fontSize = Math.floor((ch - 92) / Math.max(2, chars.length));
    c.font = `700 ${fontSize}px ${fontFamily}`;
    const step = (ch - 88) / chars.length;
    chars.forEach((chStr, idx) => {
      c.fillText(chStr, cw / 2, 48 + step * (idx + 0.5));
    });
  } else {
    const fontSize = Math.min(88, Math.floor((cw - 92) / Math.max(2, chars.length)));
    c.font = `700 ${fontSize}px ${fontFamily}`;
    // Traditional Chinese horizontal plaques read right-to-left on historic Qing palaces,
    // or left-to-right for immediate visitor readability; keep clean left-to-right for UX clarity.
    const step = (cw - 88) / chars.length;
    chars.forEach((chStr, idx) => {
      c.fillText(chStr, 44 + step * (idx + 0.5), ch / 2 + 2);
    });
  }

  const map = finalizeTexture(canvas, true, false);
  const frameMat = new T.MeshStandardMaterial({ color: 0x6b2019, roughness: 0.58, metalness: 0.12 });
  const faceMat = new T.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.22 });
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
 * Upgrade named materials inside a loaded Summer Palace GLB with high-resolution procedural
 * PBR maps, bump relief, and realistic roughness/specular response.
 */
export function enhanceImperialModel(
  scene: T.Object3D,
  tex: ImperialTextures,
  glowMaterials: T.MeshStandardMaterial[],
) {
  scene.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const mat = node.material;
    if (!(mat instanceof T.MeshStandardMaterial)) return;

    const name = mat.name;
    if (name === "imperial_lantern") {
      mat.roughness = 0.38;
      mat.metalness = 0.04;
      glowMaterials.push(mat);
    } else if (name === "imperial_glazed_gold" || name === "imperial_glazed") {
      mat.map = tex.roofMap;
      mat.bumpMap = tex.roofBump;
      mat.bumpScale = 0.042;
      mat.roughness = 0.24;
      mat.metalness = 0.12;
    } else if (name === "imperial_glazed_green") {
      mat.map = tex.roofMap;
      mat.bumpMap = tex.roofBump;
      mat.bumpScale = 0.038;
      mat.roughness = 0.28;
      mat.metalness = 0.1;
    } else if (name === "imperial_glazed_grey") {
      mat.map = tex.roofMap;
      mat.bumpMap = tex.roofBump;
      mat.bumpScale = 0.046;
      mat.roughness = 0.62;
      mat.metalness = 0.04;
    } else if (name === "imperial_marble") {
      mat.map = tex.marbleMap;
      mat.bumpMap = tex.marbleBump;
      mat.bumpScale = 0.018;
      mat.roughness = 0.66;
      mat.metalness = 0.02;
    } else if (name === "imperial_stone") {
      mat.map = tex.ashlarMap;
      mat.bumpMap = tex.ashlarBump;
      mat.bumpScale = 0.038;
      mat.roughness = 0.88;
      mat.metalness = 0.02;
    } else if (name === "imperial_timber") {
      mat.map = tex.timberMap;
      mat.bumpMap = tex.timberMap;
      mat.bumpScale = 0.014;
      mat.roughness = 0.56;
      mat.metalness = 0.04;
    } else if (name === "imperial_wall" || name === "imperial_matte") {
      mat.map = tex.wallMap;
      mat.bumpMap = tex.wallMap;
      mat.bumpScale = 0.016;
      mat.roughness = 0.84;
      mat.metalness = 0.02;
    } else if (name === "imperial_paint") {
      mat.map = tex.suzhouMap;
      mat.roughness = 0.62;
      mat.metalness = 0.08;
    } else if (name === "imperial_glass") {
      mat.roughness = 0.14;
      mat.metalness = 0.28;
    } else if (name === "imperial_brass") {
      mat.roughness = 0.34;
      mat.metalness = 0.62;
    }
    mat.needsUpdate = true;
  });
}
