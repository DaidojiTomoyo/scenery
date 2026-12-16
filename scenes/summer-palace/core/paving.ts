import * as T from "three";
import { paving } from "@/models/materials/paving";
import { plazas, polylineLength, shoreDeckY, walkPaths, type PathSpec } from "../config/layout";

function buildRibbon(
  spec: PathSpec,
  positions: number[],
  uvs: number[],
  colors: number[],
  indices: number[],
  curbPos: number[],
  curbCol: number[],
  curbIdx: number[],
) {
  const c = new T.Color();
  const half = spec.width / 2;
  const totalLen = polylineLength(spec.points) || 1;
  const isBridge = spec.kind === "bridge";
  const isStair = spec.kind === "stair";
  const hex =
    spec.kind === "corridor"
      ? 0xc7c0b0
      : isBridge
        ? 0xe2ddd0
        : isStair
          ? 0xbcb6a6
          : 0xcbc5b6;
  const curbHex = isBridge ? 0xdad5c9 : isStair ? 0x8e887a : 0x888276;

  let acc = 0;
  for (let i = 1; i < spec.points.length; i++) {
    const a = spec.points[i - 1];
    const b = spec.points[i];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segLen < 0.05) continue;
    const steps = isBridge ? 10 : isStair ? Math.max(4, Math.ceil(segLen / 4)) : 1;
    const dx = (b[0] - a[0]) / segLen;
    const dz = (b[1] - a[1]) / segLen;
    const nx = -dz * half;
    const nz = dx * half;

    for (let s = 0; s < steps; s++) {
      const f0 = s / steps;
      const f1 = (s + 1) / steps;
      const d0 = acc + f0 * segLen;
      const d1 = acc + f1 * segLen;
      const t0 = d0 / totalLen;
      const t1 = d1 / totalLen;
      const y0 = spec.heightAt ? spec.heightAt(t0) : shoreDeckY;
      const y1 = spec.heightAt ? spec.heightAt(t1) : shoreDeckY;
      const x0 = a[0] + (b[0] - a[0]) * f0;
      const z0 = a[1] + (b[1] - a[1]) * f0;
      const x1 = a[0] + (b[0] - a[0]) * f1;
      const z1 = a[1] + (b[1] - a[1]) * f1;

      const start = positions.length / 3;
      const col = c.setHex(hex);
      const shade = isStair && s % 2 === 1 ? 0.93 : 1.0;
      positions.push(
        x0 - nx,
        y0,
        z0 - nz,
        x0 + nx,
        y0,
        z0 + nz,
        x1 + nx,
        y1,
        z1 + nz,
        x1 - nx,
        y1,
        z1 - nz,
      );
      uvs.push(0, d0 * 0.16, 1, d0 * 0.16, 1, d1 * 0.16, 0, d1 * 0.16);
      for (let k = 0; k < 4; k++) colors.push(col.r * shade, col.g * shade, col.b * shade);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);

      // Subtle weathered granite side skirt / curb
      const skirtDrop = isBridge ? 1.5 : isStair ? 2.0 : 1.3;
      const railUp = isBridge ? 0.86 : isStair ? 0.36 : 0.1;
      const cCol = c.setHex(curbHex);
      for (const side of [-1, 1]) {
        const sx0 = x0 + nx * side;
        const sz0 = z0 + nz * side;
        const sx1 = x1 + nx * side;
        const sz1 = z1 + nz * side;
        const kStart = curbPos.length / 3;
        curbPos.push(
          sx0,
          y0 - skirtDrop,
          sz0,
          sx1,
          y1 - skirtDrop,
          sz1,
          sx1,
          y1 + railUp,
          sz1,
          sx0,
          y0 + railUp,
          sz0,
        );
        for (let k = 0; k < 4; k++) {
          const sh = k < 2 ? 0.72 : 0.96;
          curbCol.push(cCol.r * sh, cCol.g * sh, cCol.b * sh);
        }
        curbIdx.push(kStart, kStart + 1, kStart + 2, kStart, kStart + 2, kStart + 3);
      }
    }
    acc += segLen;
  }
}

export function createPaving() {
  const group = new T.Group();
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const curbPos: number[] = [];
  const curbCol: number[] = [];
  const curbIdx: number[] = [];

  for (const spec of walkPaths) {
    buildRibbon(spec, positions, uvs, colors, indices, curbPos, curbCol, curbIdx);
  }

  const tileMap = paving(true);
  tileMap.wrapS = tileMap.wrapT = T.RepeatWrapping;

  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  const roadMat = new T.MeshLambertMaterial({ map: tileMap, vertexColors: true, side: T.DoubleSide });
  const mesh = new T.Mesh(geom, roadMat);
  mesh.receiveShadow = true;
  group.add(mesh);

  const curbGeom = new T.BufferGeometry();
  curbGeom.setAttribute("position", new T.Float32BufferAttribute(curbPos, 3));
  curbGeom.setAttribute("color", new T.Float32BufferAttribute(curbCol, 3));
  curbGeom.setIndex(curbIdx);
  curbGeom.computeVertexNormals();
  const curbMesh = new T.Mesh(curbGeom, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  curbMesh.receiveShadow = curbMesh.castShadow = true;
  group.add(curbMesh);

  // Flagstone-textured granite plazas & mountain terraces
  const plazaMat = new T.MeshLambertMaterial({ map: tileMap, color: 0xd0cabe });
  const rimMat = new T.MeshLambertMaterial({ color: 0xbeb8aa });
  for (const p of plazas) {
    const disc = new T.CylinderGeometry(1, 1.06, 2.2, 24);
    disc.scale(p.rx, 1, p.rz);
    const uv = disc.attributes.uv as T.BufferAttribute;
    const pos = disc.attributes.position as T.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * 0.18, pos.getZ(i) * 0.18);
    const m = new T.Mesh(disc, plazaMat);
    m.position.set(p.x, p.y - 1.12, p.z);
    m.receiveShadow = true;
    group.add(m);

    if (p.y > 5) {
      const cap = new T.CylinderGeometry(1.01, 1.01, 0.22, 24);
      cap.scale(p.rx, 1, p.rz);
      const r = new T.Mesh(cap, rimMat);
      r.position.set(p.x, p.y - 0.12, p.z);
      r.receiveShadow = true;
      group.add(r);
    }
  }

  return group;
}
