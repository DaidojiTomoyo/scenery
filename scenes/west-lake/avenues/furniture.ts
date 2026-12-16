import * as T from "three";
import { randomSource } from "@/shared/random";
import { timber } from "@/models/materials/timber";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { sedgeMap } from "@/models/materials/ground";
import type { Span } from "./routes";

// Octagonal section with four long faces and four narrow chamfers. The grain
// follows the timber's length both on upright posts and horizontal rails.
function joinery() {
  const geo = new T.CylinderGeometry(1, 1, 1, 8, 1, false, Math.PI / 8);
  const { position, uv } = geo.attributes;
  const bevel = (v: number) => Math.sign(v) * (Math.abs(v) > 0.6 ? 0.5 : 0.404);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    position.setXYZ(i, bevel(x), position.getY(i), bevel(z));
    uv.setXY(i, uv.getY(i), uv.getX(i));
  }
  geo.computeVertexNormals();
  const map = timber(false);
  return new T.InstancedMesh(
    geo,
    new T.MeshPhongMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.002,
      specular: 0x241f1b,
      shininess: 33,
    }),
    2200,
  );
}

// All nearby trails share the same instance buffers. Refresh on distance steps,
// never allocating materials, textures or geometries as the user walks.
export function furniture(spans: Span[], group: T.Group, night: { value: number }) {
  const cube = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 4096);
  const rails = joinery();
  rails.castShadow = true;
  // The lantern shade is the only ivory part in this instance buffer.
  // Reuse the existing batch and leave benches and railings unlit.
  cube.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += night * step(.51, diffuseColor.g) * vec3(2.2,1.02,.31);",
      );
  };
  const rocks = new T.InstancedMesh(rockGeometry(7, 5), bankStone(randomSource(125)), 900);
  const blade = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  for (let i = 0; i < 4; i++) blade.attributes.normal.setXYZ(i, 0, 1, 0);
  const grass = new T.InstancedMesh(
    blade,
    new T.MeshLambertMaterial({
      map: sedgeMap(randomSource(54)),
      side: T.DoubleSide,
      alphaTest: 0.17,
      alphaToCoverage: true,
      emissive: 0x202907,
    }),
    5800,
  );
  grass.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\nnormal *= faceDirection;",
    );
  };
  const pools = [cube, rails, rocks, grass];
  const obj = new T.Object3D(),
    color = new T.Color();
  for (const mesh of pools) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0, color);
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  cube.castShadow = true;
  return (x: number, z: number) => {
    for (const mesh of pools) mesh.count = 0;
    spans.forEach(({ a, b, kind, left, right, length, yaw, half }, i) => {
      const d = (a.x - x) ** 2 + (a.z - z) ** 2;
      if (d > 110 ** 2) return;
      let rand = randomSource(i * 461 + 72);
      function piece(
        mesh: T.InstancedMesh,
        u: number,
        y: number,
        t: number,
        w: number,
        h: number,
        len: number,
        hex: number,
        turn = 0,
      ) {
        if (mesh.count >= mesh.instanceMatrix.count) return;
        obj.position.set(
          a.x + (b.x - a.x) * t + (a.nx + (b.nx - a.nx) * t) * u,
          y,
          a.z + (b.z - a.z) * t + (a.nz + (b.nz - a.nz) * t) * u,
        );
        const horizontal = mesh === rails && len > 0.28;
        obj.scale.set(w, horizontal ? len : h, horizontal ? h : len);
        obj.rotation.set(horizontal ? Math.PI / 2 : 0, yaw + turn, 0, "YXZ");
        if (mesh === rocks) {
          obj.rotation.x = rand() * 0.76 - 0.38;
          obj.rotation.z = rand() * 0.7 - 0.35;
        }
        obj.updateMatrix();
        mesh.setMatrixAt(mesh.count, obj.matrix);
        const patina = 0.965 + 0.13 * Math.sin(i * 18.13 + t * 17 + u * 41 + h * 13);
        mesh.setColorAt(mesh.count++, color.set(hex).multiplyScalar(patina));
      }
      for (const side of [-1, 1]) {
        if (!(side < 0 ? left : right)) continue;
        rand = randomSource(i * 461 + 72 + side * 277);
        // This planting strip opens directly onto the Pinghu courtyard.
        if (kind === "island" && side === 1 && a.x >= 619 && a.x <= 661 && Math.abs(a.z + 1192) < 0.1)
          continue;
        const edge = side * half;
        if (kind === "pier") {
          const u = edge - side * 0.11;
          const next = spans[i + 1];
          const connected = next?.a === b && (side < 0 ? next.left : next.right);
          for (const t of connected ? [0, 0.5] : [0, 0.5, 1]) {
            piece(rails, u, 0.73, t, 0.146, 1.78, 0.146, 0x835037);
            piece(rails, u, 0.723, t, 0.187, 0.151, 0.187, 0x50493c);
            piece(rails, u, 0.83, t, 0.165, 0.061, 0.165, 0x6b5344);
            piece(rails, u, 1.635, t, 0.18, 0.049, 0.18, 0x4e372e);
            piece(rails, u, 1.686, t, 0.15, 0.056, 0.15, 0x976149);
            piece(rails, u, 1.72, t, 0.107, 0.022, 0.107, 0x77503e);
            if (d < 24 ** 2) {
              for (const y of [0.966, 1.49]) {
                piece(cube, u - side * 0.074, y, t, 0.009, 0.028, 0.028, 0x342b25);
              }
            }
          }
          const dx = b.x - a.x + (b.nx - a.nx) * u;
          const dz = b.z - a.z + (b.nz - a.nz) * u;
          for (const y of [0.97, 1.49]) {
            const angle = Math.atan2(dx, dz) - yaw;
            piece(rails, u, y, 0.5, 0.081, 0.092, Math.hypot(dx, dz), 0x965c46, angle);
            if (y > 1.1) piece(rails, u, y + 0.056, 0.5, 0.108, 0.025, Math.hypot(dx, dz), 0xbc8464, angle);
          }
          continue;
        }
        for (let j = 0; j < 3; j++) {
          piece(cube, edge, 0.595, (j + 0.5) / 3, 0.14, 0.14, length / 3 - 0.008, 0xa9a393);
        }
        // Keep the stair entrance and its margins free of boulders and benches.
        if (kind === "shore" && a.z < -1550 && Math.abs(a.x - 940) < 8) continue;
        // Alternate lanterns and wooden benches on the planting strip.
        if (i % 12 === (side < 0 ? 2 : 8)) {
          const u = edge + 0.49 * side;
          piece(cube, u, 1.8, 0.5, 0.095, 2.42, 0.095, 0x332e25);
          piece(cube, u, 0.81, 0.5, 0.23, 0.45, 0.23, 0x534d41);
          piece(cube, u, 3.19, 0.5, 0.3, 0.46, 0.3, 0xffe1a8);
          for (const y of [2.94, 3.44]) piece(cube, u, y, 0.5, 0.43, 0.076, 0.43, 0x392f20);
          piece(cube, u, 3.52, 0.5, 0.29, 0.1, 0.29, 0x514739);
        } else if (i % 12 === (side < 0 ? 6 : 4) && length > 2) {
          const u = edge + 0.58 * side;
          for (const t of [0.31, 0.69]) piece(cube, u, 0.83, t, 0.44, 0.49, 0.12, 0x474336);
          for (let j = -2; j <= 2; j++) piece(cube, u + j * 0.109, 1.08, 0.5, 0.1, 0.078, 1.81, 0x985a32);
        }
        if (d < 45 ** 2)
          for (let j = 0; j < 5; j++) {
            const r = 0.17 + rand() ** 1.45 * 0.32;
            const shift = 0.21 * Math.sin(a.s * 0.83 + side) + 0.24 * rand();
            piece(
              rocks,
              edge + side * (1.41 + shift),
              0.16 + 0.16 * rand(),
              (j + rand() * 0.81) / 5,
              r * (0.82 + rand() * 0.63),
              r * (0.65 + rand() * 0.38),
              r * (1.03 + rand() * 0.61),
              rand() < 0.42 ? 0x989e85 : 0xc0bcb3,
              rand() * Math.PI,
            );
          }
        if (d < 34 ** 2)
          for (let j = 0; j < 126; j++) {
            const offset = ((j % 6) + rand()) / 6;
            const u = edge + side * (0.11 + offset * 1.21);
            const t = (Math.floor(j / 6) + rand()) / 21;
            const patch = Math.sin(a.s * 1.5 + t * length * 1.5 + side * 2.6 + offset * 2.5);
            const height = (0.119 + (0.165 + 0.087 * patch) * rand()) * (0.82 + offset * 0.41);
            const tint = rand() < 0.45 ? 0xc4e7b0 : 0xefe8b6;
            const turn = rand() * Math.PI;
            if (d > 19 ** 2 && (j + Math.floor(j / 6)) % 3 !== 0) continue;
            piece(grass, u, 0.58 - Math.max(0, offset - 0.4) * 0.24, t, 0.48, height, 1, tint, turn);
          }
      }
    });
    for (const mesh of pools) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.boundingSphere = null;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  };
}
