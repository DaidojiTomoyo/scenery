import * as T from "three";
import { randomSource } from "@/shared/random";

// Knots pull the annual rings apart. Each plank has its own fibres, worn
// edge, water staining and a pair of recessed fasteners at either end.
export function timber(deck: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = deck ? 512 : 256;
  const c = canvas.getContext("2d")!;
  const rand = randomSource(deck ? 872 : 291);
  const n = deck ? 10 : 1,
    height = canvas.height / n;
  c.fillStyle = "#281f19";
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < n; i++) {
    const y = i * height;
    const knot = rand() * 744 + 140;
    const mid = height * (0.32 + rand() * 0.4);
    const gap = deck ? 1.25 : 0;
    c.save();
    c.translate(0, y);
    c.beginPath();
    c.rect(0, gap, 1024, height - 2 * gap);
    c.clip();
    const light = 39 + 9 * rand();
    c.fillStyle = deck ? `hsl(${24 + 5 * rand()} 24% ${light}%)` : "#ddd0c0";
    c.fillRect(0, 0, 1024, height);
    for (let j = 0; j < (deck ? 82 : 290); j++) {
      const base = rand() * height;
      const offset = base - mid;
      const warp = Math.sign(offset) * Math.exp(-Math.abs(offset) / 8);
      c.beginPath();
      for (let x = 0; x <= 1024; x += 8) {
        const d = (x - knot) * 0.022;
        const ring = 1.8 * Math.sin(x / 110 + base * 0.08) + Math.sin(x / 38 + base * 0.12);
        c.lineTo(x, base + ring + warp * 13 * Math.exp(-d * d) + rand() * 0.57);
      }
      c.lineWidth = 0.35 + rand() ** 2 * 1.6;
      c.strokeStyle = rand() > 0.55 ? "#37231643" : "#f0d7b227";
      c.stroke();
    }
    for (let k = 0; k < 6; k++) {
      c.beginPath();
      c.ellipse(knot, mid, 8 + k * 4, 1 + k * 1.1, 0.03, 0, 2 * Math.PI);
      c.strokeStyle = "#34261c60";
      c.stroke();
    }
    for (let j = 0; j < 660; j++) {
      c.fillStyle = rand() < 0.5 ? "#20191135" : "#fff2c735";
      c.fillRect(rand() * 1080 - 56, rand() * height, rand() ** 3 * 107, 0.35 + rand());
    }
    if (deck) {
      const bevel = c.createLinearGradient(0, 0, 0, height);
      bevel.addColorStop(0, "#210e09b3");
      bevel.addColorStop(0.095, "#291a0d00");
      bevel.addColorStop(0.87, "#31241400");
      bevel.addColorStop(0.945, "#ffe7bd4d");
      bevel.addColorStop(1, "#130900ab");
      c.fillStyle = bevel;
      c.fillRect(0, 0, 1024, height);
      for (const x of [97, 927])
        for (const v of [10, 40]) {
          c.fillStyle = "#372920";
          c.beginPath();
          c.arc(x, v, 2.8, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = "#aba08b";
          c.fillRect(x - 1, v - 1, 2, 1);
        }
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  if (deck) map.userData.deck = true;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = deck ? 8 : 4;
  return map;
}
