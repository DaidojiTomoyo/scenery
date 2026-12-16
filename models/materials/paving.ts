import * as T from "three";
import { randomSource } from "@/shared/random";

export function paving(tileable = false) {
  const random = randomSource(7661);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#635e51";
  c.fillRect(0, 0, 1024, 2048);
  // Chipped edges and alternating long and short courses of granite.
  for (let i = 0; i < 16; i++) {
    const cols = [0, i % 2 ? 127 : 257, i % 2 ? 397 : 551, i % 2 ? 670 : 864, 1024];
    let x = 0;
    const y = i * 128;
    for (let j = 1; j < cols.length; j++) {
      const next = j === 4 ? 1024 : cols[j] + (random() - 0.5) * 60;
      const w = next - x;
      const value = 159 + random() * 29;
      c.beginPath();
      c.roundRect(x + 1, y + 1, w - 2, 126, random() * 6);
      c.fillStyle = `rgb(${value + 3},${value + 2},${value - 5})`;
      c.fill();
      c.lineWidth = 1 + random() * 2;
      c.strokeStyle = "#ffffff48";
      c.stroke();
      c.fillStyle = "#151e2744";
      c.fillRect(x, y, w, 1 + random() * 2);
      c.fillRect(x, y, 1.7, 128);
      // Water darkens the joints and collects where the corners have chipped.
      const stain = c.createLinearGradient(x, y, x, y + 128);
      stain.addColorStop(0, "#302f2966");
      stain.addColorStop(0.06 + random() * 0.15, "#635d4d00");
      stain.addColorStop(0.83, "#645e4a00");
      stain.addColorStop(1, "#3d3a3130");
      c.fillStyle = stain;
      c.fillRect(x, y, w, 128);
      for (let k = 0; k < 12; k++) {
        c.fillStyle = k % 3 === 0 ? "#312c2082" : "#6a645c55";
        c.fillRect(x + random() * w, y - 1, 2 + random() * 11, 1 + random() ** 3 * 5);
        c.fillRect(x, y + random() * 128, 1 + random() ** 3 * 5, 2 + random() * 7);
      }
      // Moss survives in damp joints, mostly in the less trodden outer courses.
      const patches = j === 1 || j === 4 ? 12 : 3;
      for (let k = 0; k < patches; k++) {
        const across = random() < 0.7;
        const dx = across ? x + random() * w : x + 1;
        const dy = across ? y + 1 : y + random() * 128;
        c.fillStyle = k % 2 === 0 ? "#38401ca3" : "#696e378a";
        for (let q = 0; q < 22; q++) {
          const along = (random() - 0.5) * 40;
          const spread = (random() - 0.5) * (10 - Math.abs(along) * 0.41);
          const size = 0.55 + random() * 2.8;
          c.fillRect(dx + (across ? along : spread), dy + (across ? spread : along), size, size);
        }
      }
      x = next;
    }
  }
  const layer = document.createElement("canvas");
  const ctx = layer.getContext("2d")!;
  c.globalCompositeOperation = "overlay";
  // Only the fine grain repeats. The slab outlines and broad variations stay unique.
  for (const size of [8, 32, 128, 512, 1024]) {
    const tile = Math.min(size, 256);
    layer.width = tile;
    layer.height = tile * 2;
    const noise = ctx.createImageData(tile, tile * 2);
    for (let i = 0; i < noise.data.length; i += 4) {
      const n = random() * 255;
      noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = n;
      noise.data[i + 3] = 255;
    }
    ctx.putImageData(noise, 0, 0);
    c.globalAlpha = size >= 512 ? 0.28 : 0.11;
    const width = (1024 * tile) / size;
    for (let x = 0; x < 1024; x += width)
      for (let y = 0; y < 2048; y += 2 * width) c.drawImage(layer, x, y, width, 2 * width);
  }
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = 1;
  const edge = c.createLinearGradient(0, 0, 1024, 0);
  edge.addColorStop(0.017, "#181707db");
  edge.addColorStop(0.023, "#2b250f6b");
  edge.addColorStop(0.047, "#454b262f");
  edge.addColorStop(0.118, "#52472900");
  edge.addColorStop(0.882, "#52472900");
  edge.addColorStop(0.953, "#454b262f");
  edge.addColorStop(0.977, "#2b250f6b");
  edge.addColorStop(0.983, "#181707db");
  c.fillStyle = edge;
  if (!tileable) c.fillRect(0, 0, 1024, 2048);
  // Windblown willow leaves settle mostly against the edging.
  for (let i = 0; i < 156; i++) {
    const inset = 16 + random() ** 2.6 * (i % 6 === 0 ? 496 : 133);
    const x = random() > 0.5 ? inset : 1024 - inset;
    const y = random() * 2048;
    const length = 10 + 21 * random();
    c.save();
    c.translate(x, y);
    c.rotate(random() * 2 * Math.PI);
    c.fillStyle = ["#8f6127", "#d6b460", "#677038", "#a4a448"][i % 4];
    c.shadowOffsetX = 1.1;
    c.shadowOffsetY = 1.6;
    c.shadowColor = "#272114af";
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(length * 0.6, -3.4, length, 1);
    c.quadraticCurveTo(length * 0.4, 4.7, 0, 0);
    c.fill();
    c.shadowColor = "transparent";
    c.fillStyle = "#f3e4a059";
    c.fillRect(0, 0, length * 0.8, 0.76);
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.userData.paving = true;
  if (tileable) map.wrapS = T.RepeatWrapping;
  map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
