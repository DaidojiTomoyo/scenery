import * as T from "three";
import { randomSource } from "@/shared/random";

// Local businesses reported in 宁波日报 (2025-12-10) and 中国宁波网
// (2019-10-22). The order on the street is illustrative.
const shops = [
  ["慈城年糕饺", "年糕"],
  ["象山米馒头", "馒头"],
  ["桂花米糕", "糕"],
  ["花树邮咖", "咖啡"],
  ["拓菩", "印"],
  ["汤圆铺", "汤圆"],
  ["贴阁碧", "食"],
  ["韩岭饭店", "鱼"],
  ["白日梦书店", "书"],
  ["茶铺", "茶"],
  ["糕团店", "糕"],
  ["青稚", "香"],
  ["韩岭大院", "宿"],
  ["曦溪咖啡", "咖啡"],
  ["觅唐甜品", "甜品"],
  ["杂货铺", "布"],
] as const;
const masonry = 6,
  brick = 7,
  shutters = 8;

function paintFaces() {
  // A single atlas keeps dozens of unique shop signs, grilles and plaster
  // panels in one draw call. The borders isolate neighbours in mipmaps.
  const canvas = document.createElement("canvas");
  const size = 256;
  canvas.width = canvas.height = 8 * size;
  const ctx = canvas.getContext("2d")!;
  const rand = randomSource(655);
  const font = '"STKaiti","Kaiti SC","KaiTi","Songti SC",serif';
  const cell = (slot: number) =>
    ctx.setTransform(1, 0, 0, 1, size * (slot % 8), size * Math.floor(slot / 8));
  const center = (title: string, y: number, size: number, hex: string, maxWidth = 210) => {
    ctx.font = "bold " + size + "px " + font;
    ctx.fillStyle = hex;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 128, y, maxWidth);
  };
  for (let i = 0; i < 6; i++) {
    cell(i);
    const dusk = ctx.createLinearGradient(0, 0, 0, 256);
    dusk.addColorStop(0, "#26221f");
    dusk.addColorStop(0.5, ["#a7987d", "#504038", "#988d7c"][i % 3]);
    dusk.addColorStop(1, "#433329");
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, 256, 256);
    ctx.shadowColor = "#190d0980";
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    ctx.strokeStyle = "#49281b";
    ctx.lineWidth = 5;
    for (let x = 0; x <= 256; x += 32) {
      ctx.strokeRect(x - 16, 6, 32, 244);
      for (let y = 18; y <= 250; y += 44) {
        const edge = y < 80 || y > 160;
        if (i % 3 === 1 || edge) ctx.strokeRect(x - 16, y - 18, 32, 44);
        if ((i % 3 === 2 || edge) && i % 2 === 1) ctx.strokeRect(x - 9, y - 8, 18, 24);
      }
    }
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 14;
    ctx.strokeRect(5, 5, 246, 246);
  }

  {
    const i = masonry;
    cell(i);
    const wall = ctx.createLinearGradient(0, 0, 0, 256);
    wall.addColorStop(0, "#746958");
    wall.addColorStop(0.15, "#cabfaa");
    wall.addColorStop(0.6, "#ebe6d9");
    wall.addColorStop(0.86, "#d8d3c4");
    wall.addColorStop(1, "#908675");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 256, 256);
    for (let n = 0; n < 1300; n++) {
      ctx.fillStyle = n % 3 ? "#221f1a0c" : "#fffff50e";
      ctx.fillRect(rand() * 254, rand() * 252, 1 + rand() ** 3 * 4, rand() ** 3 * 18);
    }
  }
  cell(brick);
  ctx.fillStyle = "#a7a59b";
  ctx.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 64; j++) {
    for (let i = -1; i < 36; i++) {
      const tone = Math.round(73 + rand() * 43);
      ctx.fillStyle = "rgb(" + (tone + 1) + "," + tone + "," + (tone - 1) + ")";
      const x = 7.3 * i + (j % 2) * 3.65;
      ctx.fillRect(x, 4 * j, 7.11, 3.69);
    }
  }
  // Patchy limewash over the reclaimed grey brick at the riverside.
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256,
      y = rand() * 256;
    const radius = 1 + rand() ** 3 * 14;
    const stain = ctx.createRadialGradient(x, y, 0, x, y, radius);
    stain.addColorStop(0, i % 3 === 0 ? "#dddcc977" : "#171e2219");
    stain.addColorStop(1, "transparent");
    ctx.fillStyle = stain;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  for (let i = 0; i < 1700; i++) {
    ctx.fillStyle = i % 3 === 0 ? "#eee9d470" : "#1f221c5c";
    ctx.fillRect(rand() * 256, rand() * 256, rand() * 2.3, 0.38 + rand() ** 3 * 4);
  }
  const patina = ctx.createLinearGradient(0, 0, 0, 256);
  patina.addColorStop(0, "#151718a3");
  patina.addColorStop(0.22, "transparent");
  patina.addColorStop(0.79, "transparent");
  patina.addColorStop(1, "#39392a75");
  ctx.fillStyle = patina;
  ctx.fillRect(0, 0, 256, 256);

  // Recessed bookcases seen through the full-height glass opening.
  for (const slot of [48, 49]) {
    cell(slot);
    ctx.fillStyle = "#38312a";
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 6; row++) {
      const y = 41 + 42 * row;
      for (let x = 0; x < 248; ) {
        const w = 3 + rand() * 7,
          h = 18 + rand() * 17;
        ctx.fillStyle = ["#b18b4d", "#967563", "#546466", "#ded3ae", "#b04e39", "#bdbaa5", "#756958"][
          Math.floor(rand() * 7)
        ];
        ctx.fillRect(x, y - h, w, h);
        ctx.fillStyle = "#fcf1c567";
        ctx.fillRect(x + 1, y - h + 4, w - 2, 2);
        x += w + rand() * 1.5;
      }
      ctx.fillStyle = "#977851";
      ctx.fillRect(0, y, 256, 4);
      ctx.fillStyle = "#130f0c96";
      ctx.fillRect(0, y + 4, 256, 6);
    }
    for (let x = 0; x < 256; x += 83) {
      ctx.fillStyle = "#523c26";
      ctx.fillRect(x, 0, 6, 256);
    }
    const reflection = ctx.createLinearGradient(0, 12, 85, 256);
    reflection.addColorStop(0, "#94acb9bc");
    reflection.addColorStop(0.52, "#293e3e94");
    reflection.addColorStop(1, "#221a1740");
    ctx.fillStyle = reflection;
    ctx.fillRect(0, 0, 256, 256);
  }
  cell(50);
  ctx.fillStyle = "#dedbd1";
  ctx.fillRect(0, 0, 256, 256);
  center("L I D O", 103, 112, "#424139");
  center("鲤朵 · 韩岭书集", 195, 45, "#59564b");
  cell(51);
  ctx.fillStyle = "#6c351d";
  ctx.fillRect(0, 0, 256, 256);
  for (const [i, letter] of [..."花間堂"].entries()) center(letter, 47 + i * 80, 75, "#d6ad73", 140);
  // The ink hill and vertical lettering share one painted plaster face.
  // Keeping the pale halo in the texture lets the blue backlight follow
  // the brushwork after dark without a second transparent layer.
  cell(52);
  const plaster = ctx.createLinearGradient(0, 0, 0, 256);
  plaster.addColorStop(0, "#dedbcd");
  plaster.addColorStop(0.63, "#ebe8df");
  plaster.addColorStop(1, "#a9a595");
  ctx.fillStyle = plaster;
  ctx.fillRect(0, 0, 256, 256);
  ctx.save();
  ctx.shadowColor = "#789bd9";
  ctx.shadowBlur = 4;
  ctx.fillStyle = "#161614";
  ctx.beginPath();
  ctx.moveTo(55, 86);
  for (const [x, y] of [
    [64, 77],
    [75, 75],
    [87, 64],
    [95, 63],
    [103, 51],
    [110, 50],
    [117, 63],
    [127, 70],
    [134, 66],
    [141, 72],
    [176, 83],
    [176, 90],
    [137, 78],
    [124, 80],
    [105, 67],
    [86, 79],
    [76, 78],
    [60, 93],
  ])
    ctx.lineTo(x, y);
  ctx.fill();
  ctx.font = "bold 30px " + font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("韓", 148, 58, 24);
  ctx.fillText("嶺", 148, 104, 24);
  ctx.restore();
  ctx.fillStyle = "#951b15";
  ctx.fillRect(161, 43, 6, 10);
  for (const slot of [53, 58]) {
    cell(slot);
    ctx.fillStyle = slot === 53 ? "#36281d" : "#006449";
    ctx.fillRect(0, 0, 256, 256);
    ctx.font = "900 154px Arial,sans-serif";
    ctx.fillStyle = "#f6f1de";
    ctx.fillText("STARBUCKS COFFEE", 128, 141, 236);
  }
  // Backlit merchandise seen past the glazed doors.
  cell(54);
  ctx.fillStyle = "#37271d";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) {
    const y = 105 + i * 31;
    for (let x = 14; x < 240; x += 15) {
      const h = 10 + rand() * 15;
      ctx.fillStyle = ["#e4d0a9", "#956a42", "#488079", "#a64b33", "#69543b"][Math.floor(rand() * 5)];
      ctx.fillRect(x, y - h, 12, h);
      ctx.fillStyle = "#f6e1b4a6";
      ctx.fillRect(x + 2, y - h * 0.7, 8, 4);
    }
    ctx.fillStyle = "#a78155";
    ctx.fillRect(6, y, 244, 5);
  }
  for (const x of [44, 118, 204]) {
    const light = ctx.createRadialGradient(x, 49, 3, x, 49, 42);
    light.addColorStop(0, "#ffd79c");
    light.addColorStop(1, "transparent");
    ctx.fillStyle = light;
    ctx.fillRect(x - 42, 7, 84, 84);
    ctx.fillStyle = "#251d16";
    ctx.fillRect(x, 0, 2, 35);
    ctx.fillRect(x - 15, 35, 30, 10);
  }
  const glare = ctx.createLinearGradient(38, 0, 123, 256);
  glare.addColorStop(0, "#6d9399ba");
  glare.addColorStop(0.57, "#26445648");
  glare.addColorStop(1, "#190f0bc7");
  ctx.fillStyle = glare;
  ctx.fillRect(0, 0, 256, 256);
  cell(55);
  ctx.fillStyle = "#583a23";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    ctx.fillStyle = rand() > 0.5 ? "#ad814e" : "#997243";
    ctx.fillRect(0, i, 256, 3);
  }
  for (const x of [18, 57, 201, 240]) {
    ctx.fillStyle = "#462411cc";
    ctx.fillRect(x, 0, 2.5, 256);
  }
  cell(56);
  ctx.fillStyle = "#372518";
  ctx.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 3; i++) {
      const x = i * 81 + 11,
        y = j * 41 + 7;
      ctx.fillStyle = "#f3e3c9";
      ctx.fillRect(x, y, 74, 39);
      ctx.fillStyle = ["#8ea1a3", "#bb9d86", "#a99767"][(i + j) % 3];
      ctx.fillRect(x + 4, y + 2, 66, 31);
      ctx.fillStyle = "#4c5750";
      for (let k = 0; k < 7; k++) {
        const h = 5 + rand() * 14;
        ctx.fillRect(x + 5 + k * 9, y + 33 - h, 9, h);
      }
    }
  }
  cell(57);
  ctx.fillStyle = "#202f27";
  ctx.fillRect(0, 0, 256, 256);
  center("COFFEE", 54, 41, "#f9e5bd");
  for (const [i, s] of ["拿 铁", "美 式", "卡布奇诺"].entries()) center(s, 110 + 44 * i, 24, "#eee5d4");
  cell(59);
  ctx.fillStyle = "#53544c";
  ctx.fillRect(0, 0, 256, 256);
  center("JUN", 102, 137, "#e9e5cd");
  center("B O U T I Q U E", 201, 43, "#e9e5cd");
  cell(9);
  const glass = ctx.createLinearGradient(0, 0, 60, 256);
  glass.addColorStop(0, "#131b20");
  glass.addColorStop(0.4, "#5b6864");
  glass.addColorStop(0.57, "#49524a");
  glass.addColorStop(1, "#282722");
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, 256, 256);
  for (const [i, word] of ["嵐晴市山", "嶺韓", "墅湖廓水", "橋湖鑑"].entries()) {
    cell(10 + i);
    ctx.fillStyle = i === 3 ? "#927f67" : "#9a9789";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#a59b80";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 12, 244, 232);
    center(word, 139, 172, i === 3 ? "#36312a" : "#ffc459", i === 1 ? 91 : 177);
  }
  cell(shutters);
  ctx.fillStyle = "#402216";
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? "#78482f" : "#724025";
    ctx.fillRect(x, 0, 30, 256);
    ctx.fillStyle = "#d3925566";
    ctx.fillRect(x, 0, 1, 256);
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = "#1403011a";
      ctx.fillRect(x + rand() * 27, y, 2, 2 + rand() * 50);
    }
  }
  for (const [i, [title, flag]] of shops.entries()) {
    cell(16 + i);
    ctx.fillStyle = ["#34221c", "#542617", "#242d27", "#2e2421"][i % 4];
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#d5a561";
    ctx.lineWidth = 3;
    ctx.strokeRect(9, 18, 238, 220);
    ctx.strokeRect(13, 28, 230, 200);
    center(title, 132, 151, "#f6da99");
    cell(32 + i);
    ctx.fillStyle = i % 2 === 1 ? "#862d1d" : "#e5c995";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = i % 2 === 1 ? "#ebb668" : "#803b24";
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 7, 232, 242);
    [...flag].forEach((letter, k) =>
      center(letter, 130 + (k - (flag.length - 1) / 2) * 111, 116, i % 2 === 1 ? "#ffdf9e" : "#412115"),
    );
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export class Facades {
  private positions: number[] = [];
  private cells: number[] = [];
  private indices: number[] = [];
  private emission: number[] = [];

  // Bottom-left to bottom-right, viewed from outside the building.
  panel(left: T.Vector3, right: T.Vector3, height: number, tile: number, glow: number) {
    const first = this.positions.length / 3;
    for (const [p, u, v] of [
      [left, 0, 0],
      [right, 1, 0],
      [right, 1, 1],
      [left, 0, 1],
    ] as const) {
      this.positions.push(p.x, p.y + v * height, p.z);
      this.cells.push(
        ((tile % 8) + 0.016 + u * 0.968) / 8,
        1 - (Math.floor(tile / 8) + 0.984 - v * 0.968) / 8,
      );
      this.emission.push(glow);
    }
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  wall(a: T.Vector3, b: T.Vector3, h: number, grey = false) {
    this.panel(a, b, h, grey ? brick : masonry, 0);
  }

  window(a: T.Vector3, b: T.Vector3, h: number, i: number) {
    this.panel(a, b, h, i % 6, i % 3 === 1 ? 0.37 : 2.38);
  }

  door(a: T.Vector3, b: T.Vector3, h: number) {
    this.panel(a, b, h, shutters, 0);
  }

  sign(a: T.Vector3, b: T.Vector3, h: number, i: number) {
    if (i < shops.length) this.panel(a, b, h, 16 + i, 0.39);
  }

  banner(a: T.Vector3, b: T.Vector3, h: number, i: number) {
    this.panel(a, b, h, 32 + (i % shops.length), 0.26);
  }

  mesh(night: { value: number }) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.cells, 2));
    geo.setAttribute("glow", new T.Float32BufferAttribute(this.emission, 1));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    const mat = new T.MeshLambertMaterial({ map: paintFaces() });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.vertexShader =
        "attribute float glow; varying float lamp;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n lamp = glow;");
      shader.fragmentShader =
        "uniform float night; varying float lamp;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          if (lamp < 0.) {
            float edge = smoothstep(.015,.13,diffuseColor.b - diffuseColor.r);
            totalEmissiveRadiance += night * (diffuseColor.rgb * vec3(.31,.18,.065) + edge * vec3(.22,.51,1.32));
          } else {
            totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.47,.135) * lamp * night;
          }`,
        );
    };
    const mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }
}
