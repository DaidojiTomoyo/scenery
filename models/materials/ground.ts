import * as T from "three";
import { randomSource } from "@/shared/random";

export function turf() {
  const random = randomSource(421);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#536936";
  ctx.fillRect(0, 0, 256, 512);
  for (const tint of ["#443b1b77", "#31431e77", "#9eb66388", "#99ae4c87"]) {
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 4300; i++) {
      const x = random() * 256,
        y = random() * 512;
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 9 - 4.5, y - random() * 8);
    }
    ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshLambertMaterial({ map, vertexColors: true });
}

// A strip of fine curved leaves, with shorter, sparser tips at both ends.
export function sedgeMap(rand: () => number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 384;
  const c = canvas.getContext("2d")!;
  for (let i = 0; i < 185; i++) {
    const x = 8 + rand() * 496;
    const edge = T.MathUtils.smoothstep(Math.min(x, 512 - x), 0, 91);
    const lean = (rand() - 0.41) * Math.min(215, x * 1.5, (512 - x) * 1.5);
    const h = (90 + rand() * 289) * (0.38 + 0.62 * edge);
    const tip = 384 - h;
    const w = 2.5 + rand() * 5.5;
    const tint = 70 + rand() * 29;
    const blade = c.createLinearGradient(0, 384, 0, tip);
    blade.addColorStop(0, "#344524");
    blade.addColorStop(0.48, `hsl(${tint} 39% ${26 + rand() * 24}%)`);
    blade.addColorStop(1, `hsl(${tint - 8} 53% ${48 + rand() * 26}%)`);
    c.fillStyle = blade;
    c.beginPath();
    c.moveTo(x, 384);
    c.quadraticCurveTo(x + lean * 0.25, tip + h * 0.08, x + lean, tip);
    c.quadraticCurveTo(x + lean * 0.25 + w, tip + h * 0.08, x + w, 384);
    c.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
