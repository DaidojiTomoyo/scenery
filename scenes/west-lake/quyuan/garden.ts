import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { sedgeMap, turf } from "@/models/materials/ground";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { treeBeds } from "@/models/vegetation/botany";
import { Grove } from "@/models/vegetation/grove";
import type { LotusMaterials } from "@/models/vegetation/lotus";
import { bankBatch } from "@/shared/instances";
import { randomSource } from "@/shared/random";
import { createLotusBridges } from "./bridges";
import { createLotusGallery } from "./gallery";
import { createLotusHall } from "./hall";
import { banks, quX, quZ } from "./layout";
import { createPondLotus } from "./lotus-beds";
import { pondAir } from "./pond-air";

type GardenAssets = { willows: readonly T.Group[]; pathMap: T.Texture };
const { cos, sin, PI } = Math;

// A slab of garden stone with an inset inscription at the end of the west walk.
// The bevel, irregular edge and block behind the lettering are actual geometry.
function monument(root: T.Group, stone: T.MeshLambertMaterial) {
  const shape = new T.Shape();
  shape.moveTo(-0.92, 0);
  for (const [x, y] of [
    [-0.76, 0.5],
    [-0.79, 1.3],
    [-0.57, 1.89],
    [-0.5, 2.62],
    [-0.28, 2.87],
    [0.12, 2.74],
    [0.52, 2.78],
    [0.74, 2.3],
    [0.59, 1.82],
    [0.78, 1.24],
    [0.73, 0.5],
    [0.98, 0],
  ]) {
    shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: 0.59,
    bevelThickness: 0.12,
    bevelSize: 0.082,
    bevelSegments: 3,
  });
  const { uv, position } = geometry.attributes;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) * 0.44, 0.06 + position.getY(i) * 0.3);
  const slab = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ map: stone.map, bumpMap: stone.map, bumpScale: 0.014, color: 0xe5dfce }),
  );
  slab.castShadow = slab.receiveShadow = true;
  slab.rotation.y = PI / 2;
  slab.position.set(-26.12, 0.51, 0.04);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'bold 200px "Kaiti SC",KaiTi,STKaiti,serif';
  Array.from("曲院風荷").forEach((letter, i) => {
    for (const [offset, ink] of [
      [4, "#fff0ce"],
      [0, "#732416"],
      [2, "#aa3520"],
    ] as const) {
      ctx.fillStyle = ink;
      ctx.fillText(letter, 128, 128 + 256 * i + offset);
    }
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const label = new T.Mesh(
    new T.PlaneGeometry(0.54, 2.16),
    new T.MeshLambertMaterial({ map, alphaTest: 0.3 }),
  );
  label.receiveShadow = true;
  label.position.set(0, 1.46, 0.713);
  slab.add(label);
  root.add(slab);
}

function westWalk(root: T.Group, pathMap: T.Texture, stone: T.MeshLambertMaterial) {
  const paving = new T.MeshLambertMaterial({
    map: pathMap,
    bumpMap: pathMap,
    bumpScale: 0.007,
    color: 0xeeeae4,
  });
  const court = new T.Mesh(new T.CircleGeometry(3.47, 48), paving);
  court.position.set(-21.8, 0.65, 0);
  court.rotation.x = -PI / 2;
  const span = new T.PlaneGeometry(15.8, 2.34);
  // Orient long stone courses across the footbridge.
  for (let i = 0; i < 4; i++) {
    const uv = span.attributes.uv;
    uv.setXY(i, uv.getY(i) * 0.49 + 0.25, uv.getX(i) * 1.65);
  }
  const path = new T.Mesh(span, paving);
  path.position.set(-13.9, 0.648, 0);
  path.rotation.x = -PI / 2;
  path.receiveShadow = court.receiveShadow = true;
  root.add(court, path);
  const footings = bankBatch(),
    obj = new T.Object3D(),
    color = new T.Color();
  function block(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    footings.push(obj.matrix, color.set(tint));
  }
  for (let i = 0; i < 14; i++) {
    const x = -6 - (i + 0.5) * 0.945;
    block(x, 0.517, 0, 0.943, 0.258, 2.34, 0xb4ab9a);
    for (const side of [-1, 1]) block(x, 0.671, side * 1.099, 0.937, 0.112, 0.14, 0xe2dbcc);
    if (i % 3 === 1 && i <= 7) block(x, 0.04, 0, 0.47, 0.81, 2.07, 0x969485);
  }
  const walls = stone.clone();
  walls.vertexColors = false;
  const foundation = footings.mesh(new T.BoxGeometry(), walls);
  foundation.castShadow = true;
  root.add(foundation);
  monument(root, stone);
}

function islands(
  root: T.Group,
  trees: T.Texture,
  { willows, pathMap }: GardenAssets,
  compact: boolean,
  sprig?: T.Texture,
) {
  const rand = randomSource(23201);
  const grove = new Grove(),
    earth = turf(),
    stone = bankStone(rand);
  earth.vertexColors = false;
  earth.map!.wrapS = T.RepeatWrapping;
  const pebble = bankBatch(),
    blades = bankBatch(),
    obj = new T.Object3D(),
    color = new T.Color();
  for (const [cx, cz, rx, rz] of banks) {
    const rim = (a: number) => 1 + 0.049 * sin(5 * a + cx) + 0.033 * cos(9 * a + cz);
    const height = (r: number) => 0.605 - 0.84 * T.MathUtils.smoothstep(r, 0.68, 1.05);
    const land = new T.RingGeometry(0.001, 1.055, 72, 9);
    const { position, uv } = land.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i),
        v = position.getY(i),
        r = Math.hypot(u, v);
      const scale = rim(Math.atan2(v, u));
      position.setXYZ(i, rx * u * scale, height(r), -rz * v * scale);
      uv.setXY(i, u * rx * 0.27, v * rz * 0.13);
    }
    land.computeVertexNormals();
    const mound = new T.Mesh(land, earth);
    mound.position.set(cx, 0, cz);
    mound.receiveShadow = true;
    root.add(mound);
    const length = PI * (rx + rz);
    for (let i = 0; i < length * 2.6; i++) {
      const a = ((i + 0.17 * rand()) * 2) / 2.6 / (rx + rz);
      const r = 0.883 + 0.14 * rand(),
        s = rim(a) * r;
      const x = cx + rx * cos(a) * s,
        z = cz - rz * sin(a) * s;
      if (cx === -22 && x > -22 && Math.abs(z) < 1.48) continue;
      const w = 0.29 + rand() ** 2 * 0.63;
      const h = w * (0.51 + 0.57 * rand());
      obj.position.set(x, Math.max(0.081, height(r)) - 0.13 * h, z);
      obj.rotation.set(rand() * 0.44, rand() * PI, 0.32 - rand() * 0.64);
      obj.scale.set(w * 1.28, h, w * 0.81);
      obj.updateMatrix();
      pebble.push(obj.matrix, color.set(0xc1c5b9).multiplyScalar(0.54 + rand() * 0.73));
    }
    for (let i = 0; i < length * (compact ? 8 : 14); i++) {
      const a = 2 * PI * rand(),
        r = 0.59 + rand() * 0.41,
        s = r * rim(a);
      const x = cx + rx * cos(a) * s,
        z = cz - rz * sin(a) * s;
      if (cx === -22 && x > -22 && Math.abs(z) < 1.46) continue;
      const h = (0.21 + 0.76 * rand()) * (0.74 + 0.29 * sin(a * 14));
      obj.position.set(x, Math.max(-0.08, height(r)) - 0.046, z);
      obj.scale.set(0.43 + h * 0.77, h, 1);
      obj.rotation.set(-0.37 * rand(), rand() * PI, 0.26 * rand());
      obj.updateMatrix();
      blades.push(obj.matrix, color.set(0xc4e59a).multiplyScalar(0.62 + 0.62 * rand()));
    }
    // Taller shrubs fill the gaps under the tree crowns, away from the path.
    for (let i = 0; i < length * 0.91; i++) {
      const a = 2 * PI * rand(),
        s = 0.39 + 0.38 * rand(),
        x = cx + rx * cos(a) * s,
        z = cz - rz * sin(a) * s;
      if (cx === -22 && Math.abs(z) < 4.2 && x > -27) continue;
      const size = 0.81 + rand() ** 2 * 2.43;
      grove.add(x, 0.26, z, size * 1.38, size, rand() < 0.38 ? 0xe2eab8 : 0x99c8aa);
    }
  }
  const rocks = pebble.mesh(rockGeometry(8, 5), stone);
  rocks.castShadow = true;
  const grass = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  for (let i = 0; i < 4; i++) grass.attributes.normal.setXYZ(i, 0, 1, 0);
  const reeds = new T.MeshLambertMaterial({
    map: sedgeMap(rand),
    alphaTest: 0.21,
    alphaToCoverage: true,
    side: T.DoubleSide,
    emissive: 0x161e07,
  });
  reeds.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\nnormal*=faceDirection;",
    );
  };
  const edge = new T.LOD();
  edge.addLevel(new T.Group().add(rocks, blades.mesh(grass, reeds)), 0).addLevel(new T.Group(), 131, 0.1);
  root.add(edge, grove.mesh(trees));
  const bed = treeBeds(root, compact, sprig);
  for (const [i, [x, z, size, turn]] of [
    [-24.2, -4.66, 1.13, PI],
    [-27.6, 2.25, 1.16, -0.56],
    [-17.86, 4.56, 0.92, 0.22],
    [-10, -15, 1.37, 2.77],
    [2, -16, 1.21, -1.22],
    [6.2, -13.9, 0.79, 0],
    [30, 6.3, 1.36, 2.65],
  ].entries()) {
    const tree = bed(x, 0.59, z, size, 631 + i, i > 2);
    tree.rotation.y = turn;
  }
  for (const [i, [x, z, angle, size]] of [
    [-6.9, 26.53, 2.92, 1.17],
    [-3, -14.2, -1.82, 1.04],
    [28.75, 11.67, -0.21, 0.91],
    [-16.91, -3.27, 2.33, 0.95],
  ].entries()) {
    const tree = willows[i % willows.length].clone();
    tree.position.set(x, 0.58, z);
    tree.rotation.y = angle;
    tree.scale.setScalar(size);
    root.add(tree);
  }
  westWalk(root, pathMap, stone);
}

export function lotusGarden(
  environment: Environment,
  assets: GardenAssets,
  lotus: LotusMaterials,
  compact: boolean,
  sprig?: T.Texture,
) {
  const root = new T.Group();
  root.position.set(quX, 0, quZ);
  const { night } = environment.uniforms;
  const hall = createLotusHall(night);
  hall.position.y = 0.65;
  root.add(hall, createLotusBridges(night), createLotusGallery(night));
  islands(root, environment.trees, assets, compact, sprig);
  root.add(createPondLotus(lotus, compact), pondAir(environment.uniforms));
  return root;
}
