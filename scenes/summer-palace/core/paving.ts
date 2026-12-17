import * as T from "three";
import { plazas, polylineLength, shoreDeckY, walkPaths, type PathSpec } from "../config/layout";
import { applyArchitecturalWeathering, type ImperialTextures } from "./materials";

function pushQuad(
  pos: number[],
  uvs: number[],
  col: number[],
  idx: number[],
  a: [number, number, number],
  b: [number, number, number],
  d: [number, number, number],
  e: [number, number, number],
  uv: [number, number, number, number, number, number, number, number],
  hex: number,
  shade = 1,
  tmp = new T.Color(),
  shadeTop = shade,
) {
  const start = pos.length / 3;
  const rgb = tmp.setHex(hex);
  pos.push(...a, ...b, ...d, ...e);
  uvs.push(...uv);
  col.push(
    rgb.r * shade,
    rgb.g * shade,
    rgb.b * shade,
    rgb.r * shade,
    rgb.g * shade,
    rgb.b * shade,
    rgb.r * shadeTop,
    rgb.g * shadeTop,
    rgb.b * shadeTop,
    rgb.r * shadeTop,
    rgb.g * shadeTop,
    rgb.b * shadeTop,
  );
  idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
}

function insidePlaza(x: number, z: number, y: number, pad = 0.8) {
  for (const p of plazas) {
    if (Math.abs(p.y - y) > 0.6) continue;
    const nx = (x - p.x) / (p.rx + pad);
    const nz = (z - p.z) / (p.rz + pad);
    if (nx * nx + nz * nz < 1) return true;
  }
  return false;
}

/**
 * Single-span imperial stone arch bridge with open water vault,
 * Poly Haven ashlar masonry spandrel walls, real flagstone deck, and Hanbaiyu marble balustrades.
 */
function buildImperialArchBridge(
  spec: PathSpec,
  roadMat: T.Material,
  ashlarMat: T.Material,
  marbleMat: T.Material,
) {
  const group = new T.Group();
  const a = spec.points[0];
  const b = spec.points[spec.points.length - 1];
  const spanLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / spanLen;
  const dz = (b[1] - a[1]) / spanLen;
  const nx = -dz;
  const nz = dx;
  const halfW = spec.width / 2;
  const deckY = (t: number) => (spec.heightAt ? spec.heightAt(t) : shoreDeckY);

  const archHalf = 0.28;
  const vaultY = (t: number) => {
    const u = (t - 0.5) / archHalf;
    if (Math.abs(u) >= 1) return -1.2;
    return -0.25 + (deckY(0.5) - 0.34) * Math.sqrt(Math.max(0, 1 - u * u));
  };

  const c = new T.Color();
  const deckPos: number[] = [],
    deckUv: number[] = [],
    deckCol: number[] = [],
    deckIdx: number[] = [];
  const wallPos: number[] = [],
    wallUv: number[] = [],
    wallCol: number[] = [],
    wallIdx: number[] = [];
  const railPos: number[] = [],
    railUv: number[] = [],
    railCol: number[] = [],
    railIdx: number[] = [];

  const segs = 28;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const d0 = t0 * spanLen;
    const d1 = t1 * spanLen;
    const x0 = a[0] + dx * d0,
      z0 = a[1] + dz * d0;
    const x1 = a[0] + dx * d1,
      z1 = a[1] + dz * d1;
    const y0 = deckY(t0),
      y1 = deckY(t1);
    const v0 = vaultY(t0),
      v1 = vaultY(t1);

    pushQuad(
      deckPos,
      deckUv,
      deckCol,
      deckIdx,
      [x0 - nx * halfW, y0, z0 - nz * halfW],
      [x0 + nx * halfW, y0, z0 + nz * halfW],
      [x1 + nx * halfW, y1, z1 + nz * halfW],
      [x1 - nx * halfW, y1, z1 - nz * halfW],
      [0, d0 * 0.24, spec.width * 0.24, d0 * 0.24, spec.width * 0.24, d1 * 0.24, 0, d1 * 0.24],
      0xf2efe6,
      1,
      c,
    );

    if (v0 > -0.6 || v1 > -0.6) {
      pushQuad(
        wallPos,
        wallUv,
        wallCol,
        wallIdx,
        [x0 + nx * halfW, v0, z0 + nz * halfW],
        [x0 - nx * halfW, v0, z0 - nz * halfW],
        [x1 - nx * halfW, v1, z1 - nz * halfW],
        [x1 + nx * halfW, v1, z1 + nz * halfW],
        [0, d0 * 0.3, 1.5, d0 * 0.3, 1.5, d1 * 0.3, 0, d1 * 0.3],
        0xffffff,
        0.58,
        c,
      );
    }

    for (const side of [-1, 1]) {
      const sx0 = x0 + nx * halfW * side;
      const sz0 = z0 + nz * halfW * side;
      const sx1 = x1 + nx * halfW * side;
      const sz1 = z1 + nz * halfW * side;

      pushQuad(
        wallPos,
        wallUv,
        wallCol,
        wallIdx,
        [sx0, v0, sz0],
        [sx1, v1, sz1],
        [sx1, y1, sz1],
        [sx0, y0, sz0],
        [d0 * 0.28, v0 * 0.28, d1 * 0.28, v1 * 0.28, d1 * 0.28, y1 * 0.28, d0 * 0.28, y0 * 0.28],
        0xf6f4ee,
        0.72,
        c,
        0.98,
      );

      const rIn = halfW - 0.14;
      const rOut = halfW + 0.04;
      const ix0 = x0 + nx * rIn * side,
        iz0 = z0 + nz * rIn * side;
      const ix1 = x1 + nx * rIn * side,
        iz1 = z1 + nz * rIn * side;
      const ox0 = x0 + nx * rOut * side,
        oz0 = z0 + nz * rOut * side;
      const ox1 = x1 + nx * rOut * side,
        oz1 = z1 + nz * rOut * side;
      const railH = 0.94;
      pushQuad(
        railPos,
        railUv,
        railCol,
        railIdx,
        [ox0, y0 - 0.04, oz0],
        [ox1, y1 - 0.04, oz1],
        [ox1, y1 + railH, oz1],
        [ox0, y0 + railH, oz0],
        [d0 * 0.35, 0, d1 * 0.35, 0, d1 * 0.35, 0.5, d0 * 0.35, 0.5],
        0xffffff,
        0.88,
        c,
        1.0,
      );
      pushQuad(
        railPos,
        railUv,
        railCol,
        railIdx,
        [ix1, y1 - 0.04, iz1],
        [ix0, y0 - 0.04, iz0],
        [ix0, y0 + railH, iz0],
        [ix1, y1 + railH, iz1],
        [d1 * 0.35, 0, d0 * 0.35, 0, d0 * 0.35, 0.5, d1 * 0.35, 0.5],
        0xf6f4ee,
        0.84,
        c,
        0.96,
      );
      pushQuad(
        railPos,
        railUv,
        railCol,
        railIdx,
        [ix0, y0 + railH, iz0],
        [ox0, y0 + railH, oz0],
        [ox1, y1 + railH, oz1],
        [ix1, y1 + railH, iz1],
        [0, d0 * 0.35, 0.2, d0 * 0.35, 0.2, d1 * 0.35, 0, d1 * 0.35],
        0xffffff,
        1.02,
        c,
      );
    }
  }

  for (const [pos, uv, col, idx, mat] of [
    [deckPos, deckUv, deckCol, deckIdx, roadMat],
    [wallPos, wallUv, wallCol, wallIdx, ashlarMat],
    [railPos, railUv, railCol, railIdx, marbleMat],
  ] as const) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }

  const postCount = Math.max(6, Math.round(spanLen / 1.85));
  const shaftGeo = new T.BoxGeometry(0.24, 1.18, 0.24);
  shaftGeo.translate(0, 0.54, 0);
  const budGeo = new T.LatheGeometry(
    [
      new T.Vector2(0.0, 0),
      new T.Vector2(0.145, 0.03),
      new T.Vector2(0.11, 0.09),
      new T.Vector2(0.135, 0.17),
      new T.Vector2(0.075, 0.25),
      new T.Vector2(0.015, 0.31),
    ],
    8,
  );
  budGeo.translate(0, 1.13, 0);

  const totalPosts = (postCount + 1) * 2;
  const shafts = new T.InstancedMesh(shaftGeo, marbleMat, totalPosts);
  const buds = new T.InstancedMesh(budGeo, marbleMat, totalPosts);
  const dummy = new T.Object3D();
  let pIdx = 0;
  for (let i = 0; i <= postCount; i++) {
    const t = i / postCount;
    const d = t * spanLen;
    const y = deckY(t);
    for (const side of [-1, 1]) {
      const px = a[0] + dx * d + nx * (halfW - 0.05) * side;
      const pz = a[1] + dz * d + nz * (halfW - 0.05) * side;
      dummy.position.set(px, y, pz);
      dummy.rotation.set(0, Math.atan2(dx, dz), 0);
      dummy.updateMatrix();
      shafts.setMatrixAt(pIdx, dummy.matrix);
      buds.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;
    }
  }
  shafts.castShadow = shafts.receiveShadow = true;
  buds.castShadow = true;
  group.add(shafts, buds);

  return group;
}

function buildRibbon(
  spec: PathSpec,
  positions: number[],
  uvs: number[],
  colors: number[],
  indices: number[],
  curbPos: number[],
  curbUv: number[],
  curbCol: number[],
  curbIdx: number[],
  marblePosts: [number, number, number][],
) {
  const c = new T.Color();
  const half = spec.width / 2;
  const totalLen = polylineLength(spec.points) || 1;
  const isStair = spec.kind === "stair";
  const hex = spec.kind === "corridor" ? 0xf2eee4 : isStair ? 0xece8de : 0xf0ece2;
  const curbHex = isStair ? 0xf6f4ee : 0xeeece4;

  let acc = 0;
  for (let i = 1; i < spec.points.length; i++) {
    const a = spec.points[i - 1];
    const b = spec.points[i];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segLen < 0.05) continue;
    const steps = isStair ? Math.max(8, Math.ceil(segLen / 0.78)) : Math.max(1, Math.ceil(segLen / 3.5));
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

      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const my = (y0 + y1) * 0.5;
      const inPlaza = !isStair && insidePlaza(mx, mz, my, -0.4);

      const uW = spec.width * 0.24;
      if (isStair && Math.abs(y1 - y0) > 0.05) {
        const treadY = Math.max(y0, y1);
        const lowY = Math.min(y0, y1);
        const riseFront = y1 > y0;
        const rx = riseFront ? x0 : x1;
        const rz = riseFront ? z0 : z1;
        pushQuad(
          positions,
          uvs,
          colors,
          indices,
          [rx - nx, lowY, rz - nz],
          [rx + nx, lowY, rz + nz],
          [rx + nx, treadY, rz + nz],
          [rx - nx, treadY, rz - nz],
          [0, 0, uW, 0, uW, 0.2, 0, 0.2],
          hex,
          0.7,
          c,
          0.8,
        );
        pushQuad(
          positions,
          uvs,
          colors,
          indices,
          [x0 - nx, treadY, z0 - nz],
          [x0 + nx, treadY, z0 + nz],
          [x1 + nx, treadY, z1 + nz],
          [x1 - nx, treadY, z1 - nz],
          [0, d0 * 0.24, uW, d0 * 0.24, uW, d1 * 0.24, 0, d1 * 0.24],
          hex,
          s % 2 === 0 ? 1.0 : 0.96,
          c,
        );
      } else if (!inPlaza) {
        pushQuad(
          positions,
          uvs,
          colors,
          indices,
          [x0 - nx, y0, z0 - nz],
          [x0 + nx, y0, z0 + nz],
          [x1 + nx, y1, z1 + nz],
          [x1 - nx, y1, z1 - nz],
          [0, d0 * 0.24, uW, d0 * 0.24, uW, d1 * 0.24, 0, d1 * 0.24],
          hex,
          1,
          c,
        );
      }

      if (!inPlaza) {
        const skirtDrop = isStair ? 2.8 : 1.45;
        const railUp = isStair ? 0.68 : 0.08;
        const stairAtPlaza = isStair && insidePlaza(mx, mz, my, 0.6);
        if (!stairAtPlaza) {
          for (const side of [-1, 1]) {
            const sx0 = x0 + nx * side;
            const sz0 = z0 + nz * side;
            const sx1 = x1 + nx * side;
            const sz1 = z1 + nz * side;
            if (insidePlaza((sx0 + sx1) * 0.5, (sz0 + sz1) * 0.5, my, 0.5)) continue;
            pushQuad(
              curbPos,
              curbUv,
              curbCol,
              curbIdx,
              [sx0, y0 - skirtDrop, sz0],
              [sx1, y1 - skirtDrop, sz1],
              [sx1, y1 + railUp, sz1],
              [sx0, y0 + railUp, sz0],
              [d0 * 0.26, 0, d1 * 0.26, 0, d1 * 0.26, 0.85, d0 * 0.26, 0.85],
              curbHex,
              0.66,
              c,
              0.96,
            );
            const inX0 = sx0 - (nx / half) * 0.24 * side;
            const inZ0 = sz0 - (nz / half) * 0.24 * side;
            const inX1 = sx1 - (nx / half) * 0.24 * side;
            const inZ1 = sz1 - (nz / half) * 0.24 * side;
            pushQuad(
              curbPos,
              curbUv,
              curbCol,
              curbIdx,
              [inX0, y0 + railUp, inZ0],
              [sx0, y0 + railUp, sz0],
              [sx1, y1 + railUp, sz1],
              [inX1, y1 + railUp, inZ1],
              [0, d0 * 0.26, 0.16, d0 * 0.26, 0.16, d1 * 0.26, 0, d1 * 0.26],
              0xf7f5ef,
              0.98,
              c,
            );
          }
        }
      }

      if (isStair && s % 5 === 0 && !insidePlaza(mx, mz, my, 0.8)) {
        for (const side of [-1, 1]) {
          marblePosts.push([x0 + nx * side * 0.96, y0 + 0.62, z0 + nz * side * 0.96]);
        }
      }
    }
    acc += segLen;
  }
}

export function createPaving(tex: ImperialTextures) {
  const group = new T.Group();
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const curbPos: number[] = [];
  const curbUv: number[] = [];
  const curbCol: number[] = [];
  const curbIdx: number[] = [];
  const marblePosts: [number, number, number][] = [];

  // Real Poly Haven CC0 photogrammetry stone flagstones with tangent normal & roughness maps!
  const roadMat = new T.MeshStandardMaterial({
    map: tex.pavingMap,
    normalMap: tex.pavingNormal,
    normalScale: new T.Vector2(0.85, 0.85),
    roughnessMap: tex.pavingRough,
    roughness: 0.88,
    metalness: 0.02,
    vertexColors: true,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(roadMat, { waterline: true, patinaStrength: 0.14 });

  const ashlarMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.ashlarMap,
    normalMap: tex.ashlarNormal,
    normalScale: new T.Vector2(1.05, 1.05),
    roughnessMap: tex.ashlarRough,
    roughness: 0.94,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(ashlarMat, { waterline: true, patinaStrength: 0.16 });

  const marbleMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.marbleMap,
    normalMap: tex.marbleNormal,
    normalScale: new T.Vector2(0.65, 0.65),
    roughnessMap: tex.marbleRough,
    roughness: 0.78,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(marbleMat, { waterline: true, patinaStrength: 0.12 });

  for (const spec of walkPaths) {
    if (spec.kind === "bridge") {
      group.add(buildImperialArchBridge(spec, roadMat, ashlarMat, marbleMat));
    } else {
      buildRibbon(spec, positions, uvs, colors, indices, curbPos, curbUv, curbCol, curbIdx, marblePosts);
    }
  }

  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  const mesh = new T.Mesh(geom, roadMat);
  mesh.receiveShadow = true;
  group.add(mesh);

  const curbGeom = new T.BufferGeometry();
  curbGeom.setAttribute("position", new T.Float32BufferAttribute(curbPos, 3));
  curbGeom.setAttribute("uv", new T.Float32BufferAttribute(curbUv, 2));
  curbGeom.setAttribute("color", new T.Float32BufferAttribute(curbCol, 3));
  curbGeom.setIndex(curbIdx);
  curbGeom.computeVertexNormals();
  const curbMesh = new T.Mesh(curbGeom, ashlarMat);
  curbMesh.receiveShadow = curbMesh.castShadow = true;
  group.add(curbMesh);

  if (marblePosts.length) {
    const postGeo = new T.CylinderGeometry(0.11, 0.13, 0.56, 6);
    postGeo.translate(0, 0.24, 0);
    const posts = new T.InstancedMesh(postGeo, marbleMat, marblePosts.length);
    const dummy = new T.Object3D();
    for (let i = 0; i < marblePosts.length; i++) {
      dummy.position.set(...marblePosts[i]);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    }
    posts.castShadow = true;
    group.add(posts);
  }

  // Flagstone imperial plazas & mountain courtyards with real Poly Haven photogrammetry slabs!
  const plazaTopMat = new T.MeshStandardMaterial({
    map: tex.pavingMap,
    normalMap: tex.pavingNormal,
    normalScale: new T.Vector2(0.85, 0.85),
    roughnessMap: tex.pavingRough,
    color: 0xf4f0e8,
    roughness: 0.88,
    metalness: 0.02,
  });
  applyArchitecturalWeathering(plazaTopMat, { waterline: true, patinaStrength: 0.14 });

  const plazaWallMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.ashlarMap,
    normalMap: tex.ashlarNormal,
    normalScale: new T.Vector2(1.05, 1.05),
    roughnessMap: tex.ashlarRough,
    roughness: 0.94,
  });
  applyArchitecturalWeathering(plazaWallMat, { waterline: true, patinaStrength: 0.16 });

  for (const p of plazas) {
    const wallH = p.y > 5 ? 4.8 : 2.2;
    const disc = new T.CylinderGeometry(1, 1.04, wallH, 40);
    disc.scale(p.rx, 1, p.rz);
    const uv = disc.attributes.uv as T.BufferAttribute;
    const pos = disc.attributes.position as T.BufferAttribute;
    const nor = disc.attributes.normal as T.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(nor.getY(i)) > 0.5) {
        uv.setXY(i, pos.getX(i) * 0.24, pos.getZ(i) * 0.24);
      } else {
        uv.setXY(i, Math.atan2(pos.getZ(i), pos.getX(i)) * Math.max(p.rx, p.rz) * 0.26, pos.getY(i) * 0.28);
      }
    }
    const m = new T.Mesh(disc, [plazaWallMat, plazaTopMat, plazaWallMat]);
    m.position.set(p.x, p.y - wallH / 2 - 0.008, p.z);
    m.receiveShadow = true;
    group.add(m);

    const rimMat = p.y > 5 ? marbleMat : ashlarMat;
    const ring = new T.Mesh(new T.CylinderGeometry(1.01, 1.02, 0.2, 40, 1, true), rimMat);
    ring.scale.set(p.rx, 1, p.rz);
    ring.position.set(p.x, p.y - 0.1, p.z);
    ring.receiveShadow = true;
    group.add(ring);
  }

  // Carved lakeside Hanbaiyu low mooring posts flanking the outer edges of Marble Boat quay (leaving broadside hull view clean!)
  const quay = plazas[4];
  const qPostGeo = new T.BoxGeometry(0.24, 0.82, 0.24);
  qPostGeo.translate(0, 0.41, 0);
  const qBudGeo = new T.SphereGeometry(0.125, 8, 6);
  qBudGeo.translate(0, 0.88, 0);
  for (const ang of [Math.PI * 0.56, Math.PI * 0.64, Math.PI * 1.24, Math.PI * 1.32]) {
    const px = quay.x + Math.cos(ang) * (quay.rx - 0.45);
    const pz = quay.z + Math.sin(ang) * (quay.rz - 0.45);
    const post = new T.Mesh(qPostGeo, marbleMat);
    post.position.set(px, quay.y, pz);
    post.castShadow = post.receiveShadow = true;
    const bud = new T.Mesh(qBudGeo, marbleMat);
    bud.position.set(px, quay.y, pz);
    bud.castShadow = true;
    group.add(post, bud);
  }

  return group;
}
