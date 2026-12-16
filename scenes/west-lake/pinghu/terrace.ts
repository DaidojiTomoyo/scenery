import * as T from "three";
import type { Pavilion } from "@/models/architecture/pavilion";
import { randomSource } from "@/shared/random";
import { lamplight } from "@/models/materials/lamplight";
import { lightWestHall } from "../lighting";
import { bankStone } from "@/models/materials/stone";
import { paving } from "@/models/materials/paving";
import { beds, decks, deckY, rails, westHall, library, stele, gate } from "./court";

// Bake the contact shade at the foot of each wall and below projecting eaves.
// A single indexed surface keeps the stone courses aligned across all bridges.
function floor(night: { value: number }) {
  const xyz: number[] = [],
    uv: number[] = [],
    rgb: number[] = [],
    indices: number[] = [];
  const shadows = [
    [...library, 6.85, 4.6],
    [...stele, 2.58, 2.58],
    [...westHall, 2.7, 2.7],
    ...beds.map(([l, r, n, s]) => [(l + r) / 2, (n + s) / 2, (r - l) / 2, (s - n) / 2]),
  ];
  function shade(x: number, z: number) {
    const wall = Math.max(0, Math.abs(x - gate[0]) - 7, 0.95 - Math.abs(x - gate[0]));
    let value = 1 - 0.72 * Math.exp(-3 * (wall ** 2 + (z - gate[1]) ** 2));
    for (const [cx, cz, r, d] of shadows) {
      const dist = Math.max(0, Math.abs(x - cx) - r) ** 2 + Math.max(0, Math.abs(z - cz) - d) ** 2;
      value *= 1 - 0.46 * Math.exp(-dist * 2.8) - 0.23 * Math.exp(-dist * 0.32);
    }
    return value;
  }
  for (const [l, r, n, s] of decks) {
    const w = Math.ceil((r - l) * 2.5),
      h = Math.ceil((s - n) * 2.5);
    for (let i = 0; i <= h; i++)
      for (let j = 0; j <= w; j++) {
        const x = l + ((r - l) * j) / w,
          z = n + ((s - n) * i) / h;
        const k = xyz.length / 3;
        xyz.push(x, deckY, z);
        const ao = shade(x, z);
        rgb.push(ao * 0.77, ao * 0.81, ao * 0.85);
        uv.push((x - 639) / 4.55 + 0.5, (z + 1170) / 9.1);
        if (i < h && j < w) indices.push(k, k + w + 1, k + 1, k + 1, k + w + 1, k + w + 2);
      }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const map = paving(true);
  const mesh = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ map, bumpMap: map, bumpScale: 0.007, vertexColors: true }),
  );
  lamplight(
    mesh,
    [
      [library[0], deckY + 2.4, library[1] + 4.8],
      [library[0], deckY + 2.4, library[1] - 4.8],
      [stele[0], deckY + 2.85, stele[1] + 2.25],
      [gate[0] - 2.12, deckY + 3, gate[1] - 0.6],
      [gate[0] + 2.12, deckY + 3, gate[1] - 0.6],
    ],
    night,
    5,
  );
  mesh.receiveShadow = true;
  return mesh;
}

export function terrace(pavilion: Pavilion, night: { value: number }) {
  const court = new T.Group();
  const hall = pavilion.clone();
  lightWestHall(hall, night);
  hall.position.set(westHall[0], deckY, westHall[1]);
  court.add(floor(night), hall);

  const rand = randomSource(1997);
  const stone = bankStone(rand);
  // Project stone grain in world metres rather than stretching one tile per beam.
  stone.map!.wrapS = stone.map!.wrapT = T.RepeatWrapping;
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      vec3 p = (instanceMatrix * vec4(position,1.)).xyz;
      vec3 n = abs(mat3(instanceMatrix)*normal);
      vec2 grain = n.y>.001 ? p.xz : vec2(n.x>.001?p.z:p.x, p.y);
      vMapUv=grain*.76;
      vBumpMapUv=vMapUv;
    `,
    );
  };
  const blocks: T.Matrix4[] = [];
  const piece = new T.Object3D();
  const colors: T.Color[] = [];
  const granite = 0xe3e3e1;
  function block(x: number, y: number, z: number, w: number, h: number, d: number, c = granite, angle = 0) {
    piece.position.set(x, deckY + y, z);
    piece.scale.set(w, h, d);
    piece.rotation.y = angle;
    piece.updateMatrix();
    blocks.push(piece.matrix.clone());
    colors.push(new T.Color(c).multiplyScalar(0.88 + 0.25 * rand()));
  }
  for (const [l, r, n, s] of decks) {
    // Recess the foundations on the narrow spans to let water pass below.
    const bridge = r - l < 5;
    block((l + r) / 2, -0.145, (n + s) / 2, r - l, 0.285, s - n, 0xadb3b0);
    if (!bridge) block((l + r) / 2, -0.62, (n + s) / 2, r - l - 0.12, 0.74, s - n - 0.12, 0x646957);
    else
      for (let z = n + 1.25; z < s; z += 2.75) {
        block((l + r) / 2, -0.33, z, r - l - 0.12, 0.22, 0.44, 0xaaaa98);
        for (const x of [l + 0.47, r - 0.47]) block(x, -0.68, z, 0.36, 0.84, 0.36, 0x838776);
      }
  }
  for (const [l, r, n, s] of beds) {
    const x = (l + r) * 0.5,
      z = (n + s) * 0.5;
    block(x, 0.038, z, r - l, 0.08, s - n, 0x665432);
    for (const px of [l, r]) block(px, 0.101, z, 0.18, 0.24, s - n + 0.18);
    for (const pz of [n, s]) block(x, 0.101, pz, r - l - 0.18, 0.24, 0.18);
  }

  const posts = new Set<string>();
  for (const [l, r, n, s] of rails) {
    const len = r - l + s - n,
      count = Math.max(1, Math.round(len / 1.86));
    const step = len / count;
    const turn = l === r ? -Math.PI / 2 : 0;
    for (let i = 0; i <= count; i++) {
      const x = l + ((r - l) * i) / count,
        z = n + ((s - n) * i) / count;
      const key = x.toFixed(2) + "," + z.toFixed(2);
      if (!posts.has(key)) {
        posts.add(key);
        block(x, 0.393, z, 0.18, 0.86, 0.18);
        block(x, 0.106, z, 0.26, 0.24, 0.26, 0xc4c5b5);
        block(x, 0.833, z, 0.215, 0.074, 0.215);
        block(x, 0.896, z, 0.162, 0.065, 0.162, 0xd4d2c8);
        block(x, 0.956, z, 0.147, 0.093, 0.147, granite, Math.PI / 4);
      }
      if (i === count) continue;
      const bar = (u: number, y: number, w: number, h: number, d: number, c?: number) => {
        block(x + u * Math.cos(turn), y, z - u * Math.sin(turn), w, h, d, c, turn);
      };
      bar(step / 2, 0.032, step - 0.015, 0.14, 0.29, 0xb8b7af);
      bar(step / 2, 0.704, step - 0.11, 0.118, 0.152);
      bar(step / 2, 0.239, step - 0.13, 0.092, 0.106, 0xc7cbc8);
      for (const u of [0.22, 0.78]) bar(step * u, 0.455, 0.069, 0.39, 0.081);
      if (step > 1.1) {
        // A recessed open rectangle and slender ears between the stone posts.
        for (const y of [0.35, 0.58]) bar(step * 0.5, y, step * 0.32, 0.056, 0.066);
        for (const u of [0.34, 0.66]) bar(step * u, 0.466, 0.056, 0.194, 0.065);
        for (const u of [0.28, 0.72]) bar(step * u, 0.466, 0.12 * step, 0.056, 0.066);
      }
    }
  }
  const cube = new T.BoxGeometry();
  cube.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      Array.from(cube.attributes.position.array, (_, i) =>
        cube.attributes.position.getY(Math.floor(i / 3)) < 0 ? 0.72 : 1,
      ),
      3,
    ),
  );
  const mesh = new T.InstancedMesh(cube, stone, blocks.length);
  blocks.forEach((b, i) => {
    mesh.setMatrixAt(i, b);
    mesh.setColorAt(i, colors[i]);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  court.add(mesh);
  return court;
}

// Text follows each mesh in 3D, including the reverse faces of the door and tablet.
export function inscribe(model: T.Group, site: string) {
  function panel(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    both = false,
    ink = false,
  ) {
    const canvas = document.createElement("canvas");
    const vertical = h > w;
    const count = text.length;
    canvas.width = vertical ? 128 : 128 * count;
    canvas.height = vertical ? 128 * count : 128;
    const c = canvas.getContext("2d")!;
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.font = 'bold 116px "Kaiti SC", KaiTi, STKaiti, serif';
    c.fillStyle = ink ? "#282521" : "#ffdc83";
    c.shadowColor = "#1e1009";
    c.shadowOffsetY = 2;
    c.shadowBlur = 3;
    [...text].forEach((ch, i) => c.fillText(ch, vertical ? 64 : 128 * i + 64, vertical ? 128 * i + 69 : 69));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    const plane = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    plane.position.set(x, y, z);
    model.add(plane);
    if (both) {
      const back = plane.clone();
      back.position.z = -z;
      back.rotation.y = Math.PI;
      model.add(back);
    }
  }
  if (site === "moon-gate") panel("清風朗月", 0, 3.52, 0.345, 1.53, 0.36, true, true);
  if (site === "library") panel("平湖秋月", 0, 3.32, 4.098, 1.38, 0.406, true);
  if (site === "imperial") {
    panel("平湖秋月", 0, 1.66, 0.235, 0.46, 1.78, true);
    panel("佳景四時最好秋光何況月", 2.12, 1.59, 2.325, 0.173, 2.18);
    panel("靜觀萬物欲平天下有如湖", -2.12, 1.59, 2.325, 0.173, 2.18);
  }
}
