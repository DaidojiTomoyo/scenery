import * as T from "three";
import { randomSource } from "@/shared/random";
import { createWillow } from "@/models/vegetation/willow";
import type { Span } from "./routes";

// Beyond the detailed canopy, crossed silhouettes give every tree parallax
// and a reflection without loading thousands of branch meshes.
export function distantLeaves() {
  const canvas = document.createElement("canvas");
  const size = matchMedia("(pointer: coarse)").matches ? 256 : 384;
  canvas.width = size * 4;
  canvas.height = size;
  const c = canvas.getContext("2d")!;
  const rand = randomSource(456);
  c.scale(size / 384, size / 384);
  for (let tile = 0; tile < 4; tile++) {
    c.save();
    c.translate(tile * 384, 0);
    c.beginPath();
    c.rect(7, 4, 370, 380);
    c.clip();
    const lean = (tile - 1.5) * 18;
    // The individual thin branches vanish from the mip chain across the
    // lake. Keep a solid, tapered trunk and an irregular understorey below.
    c.fillStyle = "#544539";
    c.beginPath();
    c.moveTo(173, 384);
    c.quadraticCurveTo(183 + lean, 281, 189, 144);
    c.quadraticCurveTo(203 + lean, 254, 210, 384);
    c.fill();
    const undergrowth = randomSource(881 + tile);
    for (let i = 0; i < 80; i++) {
      const u = undergrowth();
      const size = 9 + undergrowth() * 21;
      const h = Math.sin(u * Math.PI) * (12 + undergrowth() * 33);
      c.fillStyle = `hsl(${72 + undergrowth() * 46} 26% ${16 + h * 0.17 + undergrowth() * 9}%)`;
      c.beginPath();
      c.ellipse(83 + 220 * u, 383 - h, size * 1.5, size, 0, 0, Math.PI * 2);
      c.fill();
    }
    const branch = (x: number, y: number, length: number, brightness: number) => {
      // Broken clusters and hanging sprays, with cool pockets of shadow
      // under the crown. Strokes read as small branches at the LOD transition.
      for (let i = 0; i < 21; i++) {
        const u = x + (rand() - 0.5) * 52,
          v = y + rand() * 19;
        const dy = length * (0.31 + rand() * 0.69);
        const spread = (rand() - 0.45) * 26;
        const tone = brightness + rand() * 12;
        c.strokeStyle = `hsl(${91 + rand() * 24} 30% ${tone}%)`;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(u, v);
        c.quadraticCurveTo(u + spread, v - 11, u + spread, v + dy);
        c.stroke();
        c.fillStyle = `hsl(${99 + tile * 4} 32% ${tone + 4}%)`;
        for (let k = 0; k < dy; k += 3) {
          const t = k / dy;
          c.fillRect(u + spread * Math.sqrt(t) + rand() * 7 - 4, v + k, 1 + rand() * 4, 2 + rand() * 5);
        }
      }
    };
    c.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const x = 63 + 256 * rand();
      const y = 53 + Math.abs(x - 191 - lean) * 0.28 + rand() * 81;
      c.lineWidth = rand() * 2 + 2;
      c.strokeStyle = "#493e32";
      c.beginPath();
      c.moveTo(192, 384);
      c.bezierCurveTo(192 + lean, 245, 187, 195, x, y + 15);
      c.stroke();
      for (let j = 0; j < 4; j++) {
        branch(x + 34 * (rand() - 0.5), y - j * 9, 74 + rand() * 83, 22 + j * 3 - y * 0.036);
      }
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.21,
    alphaToCoverage: true,
    emissive: 0x192723,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
       float variant = fract(dot(instanceMatrix[3].xz, vec2(.323,.736)) + instanceMatrix[0].x);
       vMapUv.x = (vMapUv.x + floor(4. * variant)) * .25;`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
         normal = normalize(normal * .35 + mat3(viewMatrix) * vec3(0.,1.,0.));`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
         diffuseColor.rgb /= mix(.18, 1., diffuseColor.a);
         diffuseColor.rgb *= mix(vec3(.56,.69,.74), vec3(1.2,1.08,.96), smoothstep(.2,.95,vMapUv.y));`,
      );
  };
  return material;
}

export function treesAlong(spans: Span[], group: T.Group, leaves: T.Material) {
  const random = randomSource(3412);
  const trees: { x: number; z: number; yaw: number; size: number; phase: number }[] = [];
  const nextTree = new Map<number, number>();
  spans.forEach(({ a, b, yaw, half, kind, left, right, path }, i) => {
    if (kind === "pier") return;
    for (const side of [-1, 1]) {
      // Even spans carry lanterns and benches. Let neighbouring trees keep
      // their own spacing on the two sides of the causeway.
      const key = 2 * path + (side < 0 ? 0 : 1);
      if (!(side < 0 ? left : right) || i % 2 === 0 || a.s < (nextTree.get(key) ?? 0)) continue;
      const t = 0.18 + random() * 0.64;
      const offset = side * (half + 0.69 + random() * 0.46);
      const x = a.x + (b.x - a.x) * t + Math.cos(yaw) * offset;
      const z = a.z + (b.z - a.z) * t - Math.sin(yaw) * offset;
      // Leave an open view from the landings to the three island buildings.
      if (
        (x >= 616 && x <= 662 && z >= -1220 && z <= -1176) ||
        (Math.abs(x - 940) < 4.2 && z < -1550) ||
        (x >= 770 && x <= 790 && z >= -242 && z <= -226) ||
        (x >= 350 && x <= 368 && z >= -173 && z <= -159)
      )
        continue;
      nextTree.set(key, a.s + 4.9 + random() * 9.1);
      trees.push({
        x,
        z,
        yaw: yaw + (side > 0 ? Math.PI : 0) + (random() - 0.5) * 1.2,
        size: 0.74 + 0.41 * random(),
        phase: random() * Math.PI,
      });
    }
  });
  const plane = new T.PlaneGeometry(10, 9.5).translate(0, 4.75, 0);
  const distant = new T.InstancedMesh(plane, leaves, trees.length * 2);
  const obj = new T.Object3D();
  const color = new T.Color();
  function proxy(i: number, visible: boolean) {
    const { x, z, size, phase } = trees[i];
    obj.position.set(x, 0.57, z);
    const stretch = size * (1.27 + Math.sin(x * 0.63 + z * 0.47) * 0.28);
    const height = size * (1 + 0.16 * Math.sin(x * 0.21 + z * 0.17));
    if (visible) obj.scale.set(stretch, height, stretch);
    else obj.scale.setScalar(0);
    for (let j = 0; j < 2; j++) {
      obj.rotation.y = phase + (j * Math.PI) / 2;
      obj.rotation.z = Math.sin(phase * 13 + j) * 0.19;
      obj.updateMatrix();
      const index = 2 * i + j;
      distant.setMatrixAt(index, obj.matrix);
      distant.instanceMatrix.addUpdateRange(index * 16, 16);
    }
  }
  trees.forEach((_, i) => {
    proxy(i, true);
    color
      .set(0xc0d3dc)
      .lerp(new T.Color(0xd3d6ab), random())
      .multiplyScalar(0.72 + random() * 0.27);
    distant.setColorAt(2 * i, color);
    distant.setColorAt(2 * i + 1, color);
  });
  distant.instanceMatrix.clearUpdateRanges();
  distant.computeBoundingSphere();
  group.add(distant);

  const templates = [createWillow(231, -0.72), createWillow(358, 0.82), createWillow(133, 0.18)];
  const pool = Array.from({ length: 18 }, (_, index) => {
    const tree = templates[index % templates.length].clone();
    tree.visible = false;
    group.add(tree);
    return { tree, id: -1 };
  });
  return (x: number, z: number) => {
    const near: number[] = [];
    function distance(i: number) {
      return (trees[i].x - x) ** 2 + (trees[i].z - z) ** 2;
    }
    for (let i = 0; i < trees.length; i++) if (distance(i) < 47 * 47) near.push(i);
    near.sort((a, b) => distance(a) - distance(b));
    const ids = new Set(near.slice(0, pool.length));
    for (const slot of pool) {
      if (slot.id === -1) continue;
      if (ids.delete(slot.id)) continue;
      proxy(slot.id, true);
      slot.id = -1;
      slot.tree.visible = false;
    }
    for (const id of ids) {
      const slot = pool.find((p, i) => p.id < 0 && i % 3 === id % 3) ?? pool.find((p) => p.id < 0)!;
      proxy(id, false);
      slot.id = id;
      const t = trees[id];
      slot.tree.position.set(t.x, 0.58, t.z);
      slot.tree.rotation.y = t.yaw;
      const width = t.size * (0.94 + 0.11 * Math.sin(t.phase * 9));
      slot.tree.scale.set(width, t.size, width * (1 + 0.14 * Math.cos(t.phase * 7)));
      slot.tree.visible = true;
    }
    if (distant.instanceMatrix.updateRanges.length) distant.instanceMatrix.needsUpdate = true;
  };
}
