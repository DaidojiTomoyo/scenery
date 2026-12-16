import * as T from "three";
import { randomSource } from "@/shared/random";
import { Joinery, point, lift } from "@/models/joinery";
import type { ShoreMaterials } from "../shore";
import { grassyHeight, groveTree, hill, onHill, shore } from "../config/riyue";
import { offset, segment } from "../config/survey";
import type { Point } from "../config/layout";

function wear(x: number, z: number) {
  const u = x - groveTree[0],
    v = z - groveTree[1];
  const base = Math.hypot(u + 0.3 * Math.sin(v * 3), v * 0.89 + 0.2 * Math.cos(u * 2));
  const path = Math.abs(u - v * 0.24 - 0.86 * Math.sin(v * 0.16));
  return (
    1 -
    T.MathUtils.smoothstep(base, 1, 3.26) +
    0.25 * (1 - T.MathUtils.smoothstep(path, 0, 2)) * T.MathUtils.smoothstep(v, 0, 6)
  );
}

export function lawn(mat: ShoreMaterials, compact: boolean) {
  const group = new T.Group(),
    stone = new Joinery();
  const vertices: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    triangles: number[] = [];
  const rim: Point[] = [];
  const rand = randomSource(9403);
  for (const [i, a] of hill.entries()) {
    const b = hill[(i + 1) % hill.length],
      s = segment(a, b);
    const n = Math.ceil(s.length / 1.36);
    for (let j = 0; j < n; j++) rim.push(offset(a, b, j / n));
    // The lakeside strip of short grass terminates at a fitted stone wall.
    if (i < shore.length - 1) {
      const at = (d: number, h: number) => point(a[0] + s.ux * d, h, a[1] + s.uz * d);
      const count = Math.ceil(s.length / 1.08);
      for (let j = 0; j < count; j++) {
        const left = at((j * s.length) / count, 0.64),
          right = at(((j + 1) * s.length) / count, 0.64);
        stone.beam(left, right, 0.19, rand() < 0.5 ? 0x918a72 : 0x999582);
        stone.face(
          lift(left, -0.06),
          lift(right, -0.06),
          lift(right, -0.92),
          lift(left, -0.92),
          0x776b58,
          0,
          "stone",
        );
      }
    }
  }
  const rings = compact ? 30 : 46;
  for (let j = 0; j <= rings; j++)
    for (const [i, p] of rim.entries()) {
      const [x, z] = offset(groveTree, p, j / rings);
      const u = x - groveTree[0],
        v = z - groveTree[1];
      const k = vertices.length / 3;
      vertices.push(u, grassyHeight(x, z), v);
      uv.push((u * 0.92 + v * 0.39) / 2.64, (v * 0.92 - u * 0.39) / 5.28);
      const w = wear(x, z);
      const patch =
        1 +
        0.117 * Math.sin(u * 0.51 + Math.sin(v * 0.42)) +
        0.044 * Math.sin(v * 2.9 + u * 0.37) +
        0.076 * rand();
      colors.push((1.09 + 1.65 * w) * patch, (1.36 + 0.22 * w) * patch, (1.08 + 0.4 * w) * patch);
      if (!j) continue;
      const n = rim.length,
        q = j * n + ((i + 1) % n);
      if (j > 1) triangles.push(k - n, k, q - n);
      triangles.push(k, q, q - n);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  const turf = mat.grass.clone();
  turf.vertexColors = true;
  // Cross two finer passes of the existing grass fibre texture. The vertex
  // colours describe larger variations such as the bare soil at the roots.
  turf.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      vec2 st=vMapUv * vec2(1.,2.);
      vec2 rot=mat2(.8,.6,-.6,.8)*st;
      vec3 blades=texture2D(map,st*vec2(2.16,1.08)).rgb;
      vec3 fine=texture2D(map,rot*vec2(4.08,2.04)).rgb;
      float patchiness=texture2D(map,st*.055).g;
      diffuseColor.rgb*=mix(blades,fine,.38)*(.924+patchiness*.50);
    `,
    );
  };
  const field = new T.Mesh(geo, turf);
  field.receiveShadow = true;
  field.position.set(groveTree[0], 0, groveTree[1]);
  group.add(field, stone.mesh(), shoreGrass(compact));
  return group;
}

// Short, irregular tufts are densest at the unworn edges. Keep the centre
// low enough for the floodlights and the multi-stem root flare to show.
function shoreGrass(compact: boolean) {
  const random = randomSource(3178);
  const positions: number[] = [],
    colors: number[] = [];
  const tint = new T.Color();
  const [cx, cz] = groveTree;
  for (let i = 0; i < (compact ? 9300 : 20900); ++i) {
    const u = random() * 94 - 56,
      v = random() * 86 - 43;
    if (!onHill(cx + u, cz + v, 0.44)) continue;
    const worn = wear(cx + u, cz + v);
    if (random() < worn) continue;
    const scale = (0.29 + random() * 0.76) * (0.92 + 0.33 * Math.sin(u * 0.62 + v * 0.23));
    tint.setHSL(0.175 + random() * 0.074, 0.31 + random() * 0.28, 0.31 + random() * 0.23);
    for (let j = 0; j < 5; j++) {
      const x = u + (random() - 0.5) * 0.51,
        z = v + (random() - 0.5) * 0.51;
      const y = grassyHeight(cx + x, cz + z) - 0.012;
      const a = random() * Math.PI * 2,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const h = 0.022 + random() * 0.119 * scale * (1 - worn);
      const w = 0.006 + random() * 0.013;
      positions.push(
        x + w * dx,
        y,
        z + w * dz,
        x - w * dx,
        y,
        z - w * dz,
        x + h * dz * 0.56,
        y + h,
        z - h * dx * 0.49,
      );
      for (const k of [0.24, 0.44, 1.29]) colors.push(tint.r * k, tint.g * k, tint.b * k);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  geo.setAttribute("normal", new T.BufferAttribute(normals, 3));
  const blades = new T.Mesh(geo, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }));
  blades.receiveShadow = true;
  const lod = new T.LOD().addLevel(blades, 0).addLevel(new T.Group(), 84, 0.08);
  lod.position.set(cx, 0, cz);
  return lod;
}
