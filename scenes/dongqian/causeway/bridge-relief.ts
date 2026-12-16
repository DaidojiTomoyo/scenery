import * as T from "three";
import { randomSource } from "@/shared/random";

// Original relief patterns drawn from the dated walk-through photographs at
// https://www.meipian.cn/54g3gdg3 . Only two names are legible in the photos.
// Keep the lettering, boat, mountain ridges and pierced borders in one atlas.
const motifs = ["影月橋", "二靈橋", "hills", "cloud"] as const;
type Motif = (typeof motifs)[number];
const width = 640,
  height = 192;

export function reliefMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height * motifs.length;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'bold 116px "Kaiti SC", KaiTi, STKaiti, "Songti SC", serif';
  ctx.lineJoin = "round";
  for (const motif of motifs) {
    ctx.fillStyle = motif.endsWith("橋") ? "#c7c4be" : "#b9c2c4";
    ctx.fillRect(0, 0, width, height);
    const cloud = (x: number, y: number) => {
      const path = new Path2D();
      path.moveTo(x - 46, y);
      path.bezierCurveTo(x - 53, y - 23, x - 25, y - 26, x - 20, y - 25);
      path.bezierCurveTo(x - 13, y - 47, x + 13, y - 47, x + 20, y - 25);
      path.bezierCurveTo(x + 54, y - 26, x + 54, y + 26, x + 20, y + 25);
      path.bezierCurveTo(x + 13, y + 47, x - 13, y + 47, x - 20, y + 25);
      path.bezierCurveTo(x - 25, y + 26, x - 53, y + 23, x - 46, y);
      path.closePath();
      return path;
    };
    // Tool marks in the borders and shallow highlights on proud characters.
    for (const [offset, colour] of [
      [3, "#646f73"],
      [-2, "#eef3ed"],
      [0, "#a3afb0"],
    ] as const) {
      ctx.save();
      ctx.translate(0, offset);
      ctx.strokeStyle = ctx.fillStyle = colour;
      ctx.lineWidth = 3;
      ctx.strokeRect(12, 11, width - 24, height - 22);
      if (motif === "hills") {
        ctx.stroke(
          new Path2D(
            "M14 86 Q50 37 72 55 Q108 78 131 53 Q170 21 226 85 Q255 94 300 43 Q345 12 376 67 Q391 76 424 53 Q454 32 492 85 Q535 39 551 57 L585 78 L625 42 M15 88 L625 88 M40 85 Q66 46 112 88 M157 83 Q185 43 219 87 M285 86 Q329 32 355 88 M385 87 Q453 54 466 88 M163 120 Q251 137 339 116 Q330 139 305 143 L199 143 Q180 142 163 120 M199 122 Q248 81 289 122 M190 154 L337 154",
          ),
        );
      } else if (motif === "cloud") {
        for (const x of [163, 477]) {
          ctx.stroke(cloud(x - 68, 96));
          ctx.stroke(cloud(x + 68, 96));
          ctx.strokeRect(x - 17, 79, 34, 34);
        }
      } else {
        [...motif].forEach((letter, i) => ctx.fillText(letter, 144 + 176 * i, 100));
      }
      ctx.restore();
    }
    if (motif === "cloud") {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      for (const x of [95, 231, 409, 545]) ctx.fill(cloud(x, 96));
      ctx.restore();
    }
    ctx.translate(0, height);
  }
  const data = ctx.getImageData(0, 0, width, canvas.height);
  const rand = randomSource(412);
  for (let i = 0; i < data.data.length; i += 4) {
    const d = rand(),
      grain = d < 0.03 ? -61 : d > 0.97 ? 40 : (d - 0.5) * 30;
    for (let j = 0; j < 3; j++) data.data[i + j] += grain;
  }
  ctx.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshLambertMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.005,
    alphaTest: 0.48,
    side: T.DoubleSide,
  });
}

export class Relief {
  private positions: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];

  panel(motif: Motif, corners: T.Vector3[]) {
    const k = this.positions.length / 3;
    for (const p of corners) this.positions.push(p.x, p.y, p.z);
    const row = motifs.indexOf(motif);
    const hi = 1 - (row + 0.012) / motifs.length,
      lo = 1 - (row + 0.988) / motifs.length;
    this.uv.push(0.004, lo, 0.996, lo, 0.996, hi, 0.004, hi);
    this.indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  mesh(material: T.Material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}
