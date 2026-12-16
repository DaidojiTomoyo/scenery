import * as T from "three";
import { islands, landmarks, longCorridor, water, type Point } from "../config/layout";

function trace(target: Path2D, points: readonly Point[], closed = true) {
  if (!points.length) return;
  target.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) target.lineTo(points[i][0], points[i][1]);
  if (closed) target.closePath();
}

function footprint() {
  const land = new Path2D();
  land.rect(-8000, -8000, 16000, 16000);
  for (const ring of [
    water.kunmingNorth,
    water.kunmingSouth,
    water.westLake,
    water.farmingCove,
    islands.zhichun,
    islands.zhichunWest,
    ...islands.westCauseway,
  ]) {
    trace(land, ring);
  }

  const structures = new Path2D();
  // Marble Boat sitting directly in Kunming Lake water
  const [mx, mz] = landmarks.marbleBoat;
  structures.rect(mx - 19, mz - 5, 38, 10);

  const decks = new Path2D();
  trace(decks, longCorridor, false);
  return { land, structures, decks };
}

export function createShelter() {
  const { land, structures, decks } = footprint();
  const size = 512;
  const width = 180;
  const make = () => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c.getContext("2d")!;
  };
  const mask = make();
  const blend = make();
  const texture = new T.CanvasTexture(blend.canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  const tile = new T.Vector3(Infinity, Infinity, 1 / width);

  return {
    texture,
    tile,
    update(x: number, z: number) {
      const pitch = width / size;
      const sx = Math.round(x / pitch) * pitch - width / 2;
      const sz = Math.round(z / pitch) * pitch - width / 2;
      if (Math.abs(sx - tile.x) < 12 && Math.abs(sz - tile.y) < 12) return;
      tile.set(sx, sz, 1 / width);

      mask.setTransform(1, 0, 0, 1, 0, 0);
      mask.clearRect(0, 0, size, size);
      mask.scale(size / width, size / width);
      mask.translate(-sx, -sz);
      mask.fillStyle = "#fff";
      mask.fill(land, "evenodd");
      mask.fill(structures);
      mask.strokeStyle = "#fff";
      mask.lineWidth = 7;
      mask.lineJoin = "round";
      mask.stroke(decks);

      blend.clearRect(0, 0, size, size);
      blend.filter = "blur(10px)";
      blend.drawImage(mask.canvas, 0, 0);
      blend.filter = "none";
      texture.needsUpdate = true;
    },
  };
}
