import * as T from "three";
import { coast, islets } from "./coast";
import { waterline, halls, plan } from "../config/yuebo";
import { islands, statue, ways, pool } from "../config/survey";
import { villageWorld, type Point } from "../config/layout";
import { lighthouse, bayBridge, bridgeWidth } from "../config/harbour";
import { courts, routes } from "../config/routes";
import { streetDeck } from "../hanling/approach";
import { banks, shore } from "../hanling/layout";

function trace(target: Path2D, points: Point[], closed = true) {
  target.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) target.lineTo(...points[i]);
  if (closed) target.closePath();
}

function footprint() {
  // Draw the full geometry in world metres once. This mask describes
  // shelter from wind and sky, never measured underwater elevations.
  const land = new Path2D();
  land.rect(-8500, -8500, 17000, 17000);
  for (const ring of [coast, ...islets, ...islands, waterline]) trace(land, ring);

  const structures = new Path2D();
  for (const hall of halls) trace(structures, plan(hall));
  for (const side of [-1, 1]) {
    trace(structures, [
      ...banks.map(([z]) => villageWorld(shore(side, z), z)),
      villageWorld(side === -1 ? -88 : 52, 156),
      villageWorld(side === -1 ? -88 : 52, 0),
    ]);
  }
  for (const id of [974908334, 974908335, 974908336, 974891859, 974890572, 974951057, 974950582])
    trace(structures, ways[id]);
  for (const { frame, u, v, width: w, depth: d } of courts) {
    trace(structures, [
      frame.world(u - w / 2, v - d / 2),
      frame.world(u + w / 2, v - d / 2),
      frame.world(u + w / 2, v + d / 2),
      frame.world(u - w / 2, v + d / 2),
    ]);
  }
  // Covered platform and supporting plinths.
  trace(structures, [
    pool.world(-7.4, -34.25),
    pool.world(3, -34.25),
    pool.world(3, -27.75),
    pool.world(-7.4, -27.75),
  ]);
  const ellipse = (p: Point, a: number, b: number) => {
    structures.moveTo(p[0] + a, p[1]);
    structures.ellipse(...p, a, b, 0, 0, Math.PI * 2);
    structures.closePath();
  };

  ellipse(statue, 2.26, 2.04);
  ellipse(lighthouse, 4.9, 4.9);
  const decks = routes
    .filter((r) => r.surface === "pier" || r.bridge)
    .map((route) => {
      const line = new Path2D();
      trace(line, route.points, false);
      return { line, width: route.width };
    });
  const bridge = new Path2D();
  trace(bridge, bayBridge, false);
  decks.push({ line: bridge, width: bridgeWidth });
  for (const { points, width } of [streetDeck, { points: ways[974950583], width: 2.3 }]) {
    const line = new Path2D();
    trace(line, points, false);
    decks.push({ line, width });
  }
  const fingers = new Path2D();
  for (let i = 974908295; i <= 974908333; i++) trace(fingers, ways[i], false);
  decks.push({ line: fingers, width: 1.1 });
  return { land, structures, decks };
}

export function createShelter() {
  const { land, structures, decks } = footprint();
  const size = 640,
    width = 160;
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c.getContext("2d")!;
  };
  const mask = canvas(),
    blend = canvas();
  const texture = new T.CanvasTexture(blend.canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  const tile = new T.Vector3(Infinity, Infinity, 1 / width);
  return {
    texture,
    tile,
    update(x: number, z: number) {
      // Move only in integer multiples of the texel pitch. The shader
      // reaches open water well before the boundary, including at a reset.
      if (Math.max(Math.abs(x - tile.x), Math.abs(z - tile.y)) < 18) return;
      tile.x = Math.round(x);
      tile.y = Math.round(z);
      const k = size / width;
      mask.setTransform(k, 0, 0, k, size / 2 - tile.x * k, size / 2 - tile.y * k);
      mask.clearRect(tile.x - width / 2, tile.y - width / 2, width, width);
      mask.fillStyle = mask.strokeStyle = "#fff";
      mask.fill(land, "evenodd");
      mask.fill(structures);
      for (const { line, width } of decks) {
        mask.lineWidth = width;
        mask.stroke(line);
      }
      blend.fillStyle = "#000";
      blend.fillRect(0, 0, size, size);
      // A broad penumbra plus the narrow contact band at the waterline.
      blend.save();
      blend.filter = "blur(18px)";
      blend.drawImage(mask.canvas, 0, 0);
      blend.globalAlpha = 0.58;
      blend.filter = "blur(2.6px)";
      blend.drawImage(mask.canvas, 0, 0);
      blend.restore();
      texture.needsUpdate = true;
    },
  };
}
