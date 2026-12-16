import * as T from "three";
import { randomSource } from "@/shared/random";
import { beds, benches, steleZ } from "./layout";

const tau = Math.PI * 2;

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const scale = matchMedia("(pointer: coarse)").matches ? 0.5 : 1;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  draw(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function inscription() {
  return paint(512, 1024, (c) => {
    // Repeat a small grain tile before drawing the lettering at full resolution.
    // putImageData uses physical pixels, independent of the lettering scale.
    const { width, height } = c.canvas;
    const grain = c.createImageData(width / 2, height / 4);
    const random = randomSource(715);
    const pixels = grain.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const shade = (random() - 0.5) * 23;
      pixels[i] = 193 + shade;
      pixels[i + 1] = 187 + shade;
      pixels[i + 2] = 167 + shade;
      pixels[i + 3] = 255;
    }
    for (let y = 0; y < height; y += grain.height) {
      for (let x = 0; x < width; x += grain.width) c.putImageData(grain, x, y);
    }
    c.strokeStyle = "#6c6456";
    c.lineWidth = 5;
    c.strokeRect(17, 17, 478, 990);
    c.strokeRect(32, 32, 448, 960);
    c.textAlign = "center";
    c.font = 'bold 350px "Kaiti SC", KaiTi, STKaiti, serif';
    for (const [index, glyph] of [..."苏堤"].entries()) {
      const y = 414 + index * 407;
      c.fillStyle = "#fcf1cb";
      c.fillText(glyph, 257, y + 4);
      c.fillStyle = "#4f2d23";
      c.fillText(glyph, 256, y - 3);
      c.fillStyle = "#932d1d";
      c.fillText(glyph, 256, y);
    }
    c.fillStyle = "#9e3e2b";
    c.fillRect(79, 850, 79, 86);
    c.font = 'bold 34px "Kaiti SC", KaiTi, serif';
    c.fillStyle = "#ead8b8";
    c.fillText("西湖", 119, 904);
  });
}

function lotusInlay() {
  return paint(1024, 1024, (c) => {
    c.translate(512, 512);
    c.strokeStyle = "#4e554f";
    for (const r of [494, 475, 411, 390, 125, 106]) {
      c.lineWidth = r === 475 ? 18 : 7;
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.stroke();
    }
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      c.moveTo(0, -130);
      c.bezierCurveTo(-61, -203, -48, -283, 0, -377);
      c.bezierCurveTo(48, -283, 61, -203, 0, -130);
      c.fillStyle = i % 2 ? "#637472" : "#d2cbb2";
      c.fill();
      c.stroke();
      for (let j = 0; j < 4; j++) {
        c.fillStyle = "#5c5c51";
        c.fillRect(-12, 422, 24, 31);
        c.rotate(tau / 64);
      }
    }
  });
}

// Split the convex terrace at each paving repeat. Each strip uses only the
// unshaded center of the existing causeway map, avoiding a second large canvas.
function terraceFloor(plan: T.Shape) {
  const outline = plan.getPoints(64);
  // Snap the arc midpoint to the center seam to avoid a sliver between strips.
  for (const p of outline) if (Math.abs(p.x) < 1e-8) p.x = 0;
  function clip(points: T.Vector2[], x: number, side: number) {
    const result: T.Vector2[] = [];
    let a = points[points.length - 1];
    for (const b of points) {
      if ((a.x - x) * (b.x - x) < 0) {
        result.push(new T.Vector2(x, T.MathUtils.lerp(a.y, b.y, (x - a.x) / (b.x - a.x))));
      }
      if ((b.x - x) * side >= 0) result.push(b);
      a = b;
    }
    return result;
  }
  const width = 4.2;
  const halfCount = Math.ceil(13 / width);
  const strips = [];
  for (let i = -halfCount; i < halfCount; i++) {
    const points = clip(clip(outline, i * width, 1), (i + 1) * width, -1);
    strips.push(new T.Shape(points));
  }
  const floor = new T.ShapeGeometry(strips);
  const { position, uv } = floor.attributes;
  for (const [strip, { start, count }] of floor.groups.entries()) {
    const left = (strip - halfCount) * width;
    for (let i = start; i < start + count; i++) {
      const k = floor.index!.getX(i);
      const u = (position.getX(k) - left) / width;
      uv.setXY(k, (80 + u * 864) / 1024, position.getY(k) / 10);
    }
  }
  floor.clearGroups();
  return floor;
}

export function createGarden(willows: T.Group[], paving: T.Texture): T.Group {
  const garden = new T.Group();
  const random = randomSource(605);
  // Clip at the last paving course of the causeway so the surfaces never overlap.
  const edge = Math.acos(-12 / 13);
  const plan = new T.Shape();
  plan.absarc(0, 0, 13, -Math.PI / 2 - edge, -Math.PI / 2 + edge, false);
  plan.closePath();
  const surface = new T.Mesh(terraceFloor(plan), new T.MeshLambertMaterial({ map: paving }));
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, 0.65, 60);
  surface.receiveShadow = true;
  const foundation = new T.Mesh(
    new T.ExtrudeGeometry(plan, { depth: 0.895, bevelEnabled: false, curveSegments: 64 }),
    new T.MeshLambertMaterial({ color: 0x6d6c5a }),
  );
  foundation.rotation.x = -Math.PI / 2;
  foundation.position.set(0, -0.25, 60);
  garden.add(surface, foundation);
  const inlay = new T.Mesh(
    new T.PlaneGeometry(5.9, 5.9),
    new T.MeshLambertMaterial({
      map: lotusInlay(),
      alphaTest: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  );
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.set(0, 0.651, 58);
  inlay.receiveShadow = true;
  garden.add(inlay);

  // Collect each family of repeated objects in a single draw.
  function batch(geometry: T.BufferGeometry, capacity: number) {
    const mesh = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(), capacity);
    const part = new T.Object3D();
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    garden.add(mesh);
    return (x: number, y: number, z: number, w: number, h: number, d: number, color: number, a = 0) => {
      part.position.set(x, y, z);
      part.rotation.y = a;
      part.scale.set(w, h, d);
      part.updateMatrix();
      mesh.setMatrixAt(mesh.count, part.matrix);
      mesh.setColorAt(mesh.count++, new T.Color(color).multiplyScalar(0.87 + random() * 0.19));
    };
  }
  const block = batch(new T.BoxGeometry(), 512);
  const drum = batch(new T.CylinderGeometry(1, 1, 1, 64), 12);
  const shrub = batch(new T.DodecahedronGeometry(1, 0), 960);
  const stone = 0xb9b29e,
    light = 0xd8d1ba,
    dark = 0x7e8074;
  const step = (2 * edge) / 66;
  for (let i = 0; i <= 66; i++) {
    const a = -edge + step * (i + 0.5);
    const x = Math.sin(a),
      z = Math.cos(a);
    if (i < 66 && Math.abs(x) > 0.18) {
      block(x * 12.8, 0.56, 60 + z * 12.8, 1.064, 0.35, 0.46, stone, a);
      block(x * 12.77, 0.98, 60 + z * 12.77, 1.075, 0.13, 0.18, light, a);
    }
    if (i % 2 === 0 && Math.abs(Math.sin(a - step / 2)) > 0.16) {
      const px = Math.sin(a - step / 2) * 12.77;
      const pz = Math.cos(a - step / 2) * 12.77 + 60;
      block(px, 0.93, pz, 0.23, 0.51, 0.23, stone, a);
      block(px, 1.2, pz, 0.29, 0.08, 0.29, light, a);
      block(px, 1.27, pz, 0.19, 0.075, 0.19, stone, a);
    }
  }

  for (const [i, [x, z]] of beds.entries()) {
    const tree = willows[i % willows.length].clone();
    tree.position.set(x, 0.82, z);
    tree.rotation.y = Math.atan2(z - 60, -x);
    tree.scale.setScalar(0.84 + random() * 0.25);
    garden.add(tree);
    drum(x, 0.74, z, 1.51, 0.2, 1.51, 0x5f6833);
    for (let j = 0; j < 24; j++) {
      const a = (j * tau) / 24;
      block(x + Math.sin(a) * 1.54, 0.78, z + Math.cos(a) * 1.54, 0.404, 0.3, 0.21, stone, a);
    }
    for (let j = 0; j < 42; j++) {
      const a = (j * tau) / 42,
        r = 1 + random() * 0.28;
      const px = x + Math.sin(a) * r,
        pz = z + Math.cos(a) * r;
      const h = 0.18 + random() * 0.27;
      shrub(px, 0.86, pz, 0.31, h, 0.31, j % 2 ? 0x678137 : 0x476629, a);
      for (let k = 0; k < 2; k++) {
        shrub(
          px + random() * 0.21 - 0.1,
          0.84 + h,
          pz + random() * 0.19 - 0.1,
          0.064,
          0.052,
          0.065,
          random() < 0.65 ? 0xd76a77 : 0xffd7bb,
          a,
        );
      }
    }
  }
  for (const [x, z, a] of benches) {
    block(x, 1.055, z, 2.51, 0.15, 0.63, light, a);
    block(x, 0.95, z, 2.26, 0.082, 0.47, dark, a);
    for (const side of [-0.84, 0.84]) {
      const px = x + side * Math.cos(a),
        pz = z - side * Math.sin(a);
      block(px, 0.8, pz, 0.24, 0.31, 0.41, stone, a);
      block(px, 0.7, pz, 0.4, 0.11, 0.54, dark, a);
    }
  }

  // Tiered plinth, recessed stone tablet and projecting cap.
  block(0, 0.76, steleZ, 1.76, 0.24, 1.17, dark);
  block(0, 0.98, steleZ, 1.42, 0.23, 0.92, stone);
  block(0, 1.14, steleZ, 1.55, 0.1, 1.02, light);
  block(0, 2.24, steleZ, 1.08, 2.11, 0.49, dark);
  block(0, 3.33, steleZ, 1.26, 0.12, 0.67, stone);
  block(0, 3.44, steleZ, 1.42, 0.12, 0.78, light);
  block(0, 3.55, steleZ, 1.04, 0.11, 0.57, dark);
  const engraving = new T.MeshLambertMaterial({ map: inscription() });
  const face = new T.PlaneGeometry(0.95, 1.98);
  for (const side of [-1, 1]) {
    const text = new T.Mesh(face, engraving);
    text.position.set(0, 2.24, steleZ + side * 0.248);
    if (side < 0) text.rotation.y = Math.PI;
    text.receiveShadow = true;
    garden.add(text);
  }
  return garden;
}
