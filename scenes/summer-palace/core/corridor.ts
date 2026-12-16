import * as T from "three";
import { corridorPavilions, longCorridor, shoreDeckY } from "../config/layout";
import type { ImperialTextures } from "./materials";

const TAU = Math.PI * 2;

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
) {
  const start = pos.length / 3;
  const rgb = tmp.setHex(hex);
  pos.push(...a, ...b, ...d, ...e);
  uvs.push(...uv);
  for (let k = 0; k < 4; k++) col.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
  idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
}

/**
 * Build an authentic upturned double-eave octagonal Qing lakeside pavilion
 * (留佳亭、寄澜亭、秋水亭、清遥亭) with curved tile roofs, emerald glazed trim,
 * Suzhou painted architraves, marble octagonal plinth, and gilded lotus finial.
 */
function buildOctagonalPavilion(tex: ImperialTextures) {
  const group = new T.Group();
  const c = new T.Color();
  const rot = Math.PI / 8;

  const marbleMat = new T.MeshStandardMaterial({
    color: 0xf2eee4,
    map: tex.marbleMap,
    bumpMap: tex.marbleBump,
    bumpScale: 0.018,
    roughness: 0.68,
    metalness: 0.02,
  });
  const redMat = new T.MeshStandardMaterial({
    color: 0xa22b21,
    map: tex.timberMap,
    bumpMap: tex.timberMap,
    bumpScale: 0.012,
    roughness: 0.56,
    metalness: 0.04,
  });
  const paintMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.suzhouMap,
    roughness: 0.62,
    metalness: 0.08,
    side: T.DoubleSide,
  });
  const greyRoofMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.roofMap,
    bumpMap: tex.roofBump,
    bumpScale: 0.042,
    roughness: 0.56,
    metalness: 0.06,
    side: T.DoubleSide,
  });
  const greenTrimMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.roofMap,
    bumpMap: tex.roofBump,
    bumpScale: 0.038,
    roughness: 0.28,
    metalness: 0.1,
    side: T.DoubleSide,
  });
  const goldMat = new T.MeshStandardMaterial({ color: 0xe6b94e, roughness: 0.25, metalness: 0.84 });

  // Octagonal marble podium embedded cleanly below deck
  const plinth = new T.Mesh(new T.CylinderGeometry(4.7, 5.05, 1.35, 8), marbleMat);
  plinth.position.y = -0.42;
  plinth.rotation.y = rot;
  plinth.receiveShadow = true;
  group.add(plinth);

  const floorCap = new T.Mesh(new T.CylinderGeometry(4.65, 4.65, 0.18, 8), marbleMat);
  floorCap.position.y = 0.26;
  floorCap.rotation.y = rot;
  floorCap.receiveShadow = true;
  group.add(floorCap);

  // 8 crimson perimeter columns on Hanbaiyu drum bases + lakeside bench seats
  const colR = 3.95;
  const colH = 4.25;
  for (let k = 0; k < 8; k++) {
    const a = rot + (k * TAU) / 8;
    const x = Math.cos(a) * colR;
    const z = Math.sin(a) * colR;

    const drum = new T.Mesh(new T.CylinderGeometry(0.24, 0.3, 0.24, 8), marbleMat);
    drum.position.set(x, 0.38, z);
    group.add(drum);

    const post = new T.Mesh(new T.CylinderGeometry(0.165, 0.18, colH, 10), redMat);
    post.position.set(x, 0.45 + colH / 2, z);
    post.castShadow = post.receiveShadow = true;
    group.add(post);
  }

  // Painted Suzhou octagonal architrave frieze (lower & upper clerestory)
  const lowerFrieze = new T.Mesh(new T.CylinderGeometry(colR + 0.12, colR + 0.12, 0.68, 8, 1, true), paintMat);
  lowerFrieze.position.y = 0.45 + colH - 0.32;
  lowerFrieze.rotation.y = rot;
  group.add(lowerFrieze);

  const upperFrieze = new T.Mesh(new T.CylinderGeometry(2.75, 2.75, 1.35, 8, 1, true), paintMat);
  upperFrieze.position.y = 6.75;
  upperFrieze.rotation.y = rot;
  group.add(upperFrieze);

  // Build true concave upturned double-eave octagonal roofs
  function buildTier(y0: number, inner: number, outer: number, rise: number, sweep: number, rows: number) {
    const gPos: number[] = [],
      gUv: number[] = [],
      gCol: number[] = [],
      gIdx: number[] = [];
    const tPos: number[] = [],
      tUv: number[] = [],
      tCol: number[] = [],
      tIdx: number[] = [];
    const cols = 8;
    const slopeLen = Math.hypot(outer - inner, rise);
    const arcU = ((inner + outer) * Math.PI) / 8 * 0.36;
    const slopeV = slopeLen * 0.36;

    for (let f = 0; f < 8; f++) {
      const a = rot + (f * TAU) / 8;
      const b = rot + ((f + 1) * TAU) / 8;
      const surf = (t: number, s: number): [number, number, number] => {
        const corner = (2 * s - 1) ** 4;
        const r = inner + (outer - inner) * t + 0.2 * corner * t ** 3.2;
        const h = y0 + rise * (1 - t) ** 1.7 + sweep * corner * t ** 2.6;
        const ax = Math.cos(a) * r,
          az = Math.sin(a) * r;
        const bx = Math.cos(b) * r,
          bz = Math.sin(b) * r;
        return [ax + (bx - ax) * s, h, az + (bz - az) * s];
      };
      for (let i = 0; i < rows; i++) {
        const t0 = i / rows,
          t1 = (i + 1) / rows;
        const isTrim = i === rows - 1;
        for (let j = 0; j < cols; j++) {
          const s0 = j / cols,
            s1 = (j + 1) / cols;
          const p = surf(t0, s0),
            q = surf(t1, s0),
            r = surf(t1, s1),
            u = surf(t0, s1);
          const uvs: [number, number, number, number, number, number, number, number] = [
            s0 * arcU,
            t0 * slopeV,
            s0 * arcU,
            t1 * slopeV,
            s1 * arcU,
            t1 * slopeV,
            s1 * arcU,
            t0 * slopeV,
          ];
          if (isTrim) {
            pushQuad(tPos, tUv, tCol, tIdx, p, q, r, u, uvs, 0x2c7252, 1, c);
          } else {
            pushQuad(gPos, gUv, gCol, gIdx, p, q, r, u, uvs, j % 2 ? 0x525d61 : 0x485256, 1, c);
          }
        }
      }
      // Corner hip ridge rib
      const pTop = surf(0, 0);
      const pBot = surf(1, 0);
      const dx = pBot[0] - pTop[0],
        dy = pBot[1] - pTop[1],
        dz = pBot[2] - pTop[2];
      const len = Math.hypot(dx, dy, dz);
      const rib = new T.Mesh(new T.BoxGeometry(0.16, 0.18, len + 0.3), greenTrimMat);
      rib.position.set((pTop[0] + pBot[0]) / 2, (pTop[1] + pBot[1]) / 2 + 0.08, (pTop[2] + pBot[2]) / 2);
      rib.lookAt(pBot[0], pBot[1] + 0.08, pBot[2]);
      group.add(rib);
    }

    for (const [pos, uv, col, idx, mat] of [
      [gPos, gUv, gCol, gIdx, greyRoofMat],
      [tPos, tUv, tCol, tIdx, greenTrimMat],
    ] as const) {
      if (!idx.length) continue;
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const mesh = new T.Mesh(g, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  buildTier(4.65, 2.55, 6.25, 1.75, 0.72, 4);
  buildTier(7.35, 0.16, 4.45, 3.05, 0.85, 5);

  // Turned gilded bronze finial (宝顶)
  const finial = new T.Mesh(new T.LatheGeometry(
    [
      new T.Vector2(0.0, 0),
      new T.Vector2(0.42, 0.05),
      new T.Vector2(0.48, 0.25),
      new T.Vector2(0.22, 0.62),
      new T.Vector2(0.32, 0.95),
      new T.Vector2(0.08, 1.45),
      new T.Vector2(0.02, 1.85),
    ],
    10,
  ), goldMat);
  finial.position.y = 10.35;
  group.add(finial);

  return group;
}

/**
 * Build the iconic 728m Long Corridor (长廊):
 * - Vermilion lacquered columns on Hanbaiyu stone drum plinths
 * - Authentic Suzhou polychrome painted architraves & cross tie-beams
 * - Crimson lakeside bench rails (美人靠) and openwork corner brackets (挂落)
 * - Textured curved grey barrel-tile roof with emerald glazed trim, ridge beam, & dark timber ceiling
 * - Four curved double-eave octagonal lakeside pavilions (留佳、寄澜、秋水、清遥)
 * - Six-sided palace lanterns glowing warmly at night
 */
export function createLongCorridor(night: { value: number }, tex: ImperialTextures) {
  const group = new T.Group();
  const baseY = shoreDeckY;
  const halfW = 2.18;
  const colH = 3.35;
  const roofOverhang = 3.25;
  const ridgeH = 4.78;

  const colPositions: [number, number, number][] = [];
  const crossBeamSpecs: { x: number; y: number; z: number; rotY: number; len: number }[] = [];
  const balusterSpecs: { x: number; y: number; z: number; rotY: number }[] = [];
  const lanternPositions: [number, number, number][] = [];

  const roofGreyPos: number[] = [],
    roofGreyUv: number[] = [],
    roofGreyCol: number[] = [],
    roofGreyIdx: number[] = [];
  const roofGreenPos: number[] = [],
    roofGreenUv: number[] = [],
    roofGreenCol: number[] = [],
    roofGreenIdx: number[] = [];
  const paintPos: number[] = [],
    paintUv: number[] = [],
    paintCol: number[] = [],
    paintIdx: number[] = [];
  const timberPos: number[] = [],
    timberUv: number[] = [],
    timberCol: number[] = [],
    timberIdx: number[] = [];

  const c = new T.Color();

  for (let i = 1; i < longCorridor.length; i++) {
    const [x0, z0] = longCorridor[i - 1];
    const [x1, z1] = longCorridor[i];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    if (segLen < 0.5) continue;
    const ux = (x1 - x0) / segLen;
    const uz = (z1 - z0) / segLen;
    const nx = -uz;
    const nz = ux;
    const segAngle = Math.atan2(ux, uz);

    // Leave open ceremonial break at Paiyun Gate forecourt
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    if (mx > -16 && mx < 25 && mz > -503 && mz < -485) continue;

    // Instanced columns & overhead painted tie-beams every ~3.4m bay
    const bays = Math.max(1, Math.round(segLen / 3.45));
    for (let b = 0; b <= bays; b++) {
      const t = b / bays;
      const px = x0 + (x1 - x0) * t;
      const pz = z0 + (z1 - z0) * t;
      colPositions.push([px + nx * halfW, baseY, pz + nz * halfW]);
      colPositions.push([px - nx * halfW, baseY, pz - nz * halfW]);
      crossBeamSpecs.push({ x: px, y: baseY + colH - 0.14, z: pz, rotY: segAngle, len: halfW * 2 + 0.5 });
      if (b < bays) {
        const bayCenterX = px + ux * (segLen / (2 * bays));
        const bayCenterZ = pz + uz * (segLen / (2 * bays));
        if (b % 2 === 1) {
          lanternPositions.push([bayCenterX, baseY + colH - 0.14, bayCenterZ]);
        }
        // Open slatted crimson backrest balusters (美人靠竖棂) so lake light filters onto floor
        const slatCount = 5;
        for (let s = 1; s <= slatCount; s++) {
          const st = (b + s / (slatCount + 1)) / bays;
          const sx = x0 + (x1 - x0) * st;
          const sz = z0 + (z1 - z0) * st;
          for (const side of [-1, 1]) {
            balusterSpecs.push({
              x: sx + nx * (halfW + 0.05) * side,
              y: baseY + 0.72,
              z: sz + nz * (halfW + 0.05) * side,
              rotY: segAngle,
            });
          }
        }
      }
    }

    const paintRepeat = Math.max(0.5, segLen / 5.2);
    const tileU = segLen * 0.38;

    // Continuous Suzhou painted architraves + openwork cornice + lakeside crimson bench rail (美人靠)
    for (const side of [-1, 1]) {
      const ox = nx * halfW * side;
      const oz = nz * halfW * side;
      // Upper Suzhou polychrome painted frieze (both outer & inner faces via DoubleSide)
      pushQuad(
        paintPos,
        paintUv,
        paintCol,
        paintIdx,
        [x0 + ox, baseY + colH - 0.62, z0 + oz],
        [x1 + ox, baseY + colH - 0.62, z1 + oz],
        [x1 + ox, baseY + colH + 0.08, z1 + oz],
        [x0 + ox, baseY + colH + 0.08, z0 + oz],
        [0, 0, paintRepeat, 0, paintRepeat, 1, 0, 1],
        0xffffff,
        1,
        c,
      );
      // Crimson overhanging timber purlin plate right above frieze
      pushQuad(
        timberPos,
        timberUv,
        timberCol,
        timberIdx,
        [x0 + ox, baseY + colH + 0.06, z0 + oz],
        [x1 + ox, baseY + colH + 0.06, z1 + oz],
        [x1 + ox, baseY + colH + 0.24, z1 + oz],
        [x0 + ox, baseY + colH + 0.24, z0 + oz],
        [0, 0, segLen * 0.4, 0, segLen * 0.4, 0.25, 0, 0.25],
        0x9c2a20,
        1,
        c,
      );
      // Open slatted lakeside bench seat (美人靠): horizontal seat board + upper armrest rail (open between balusters!)
      const seatIn = nx * (halfW - 0.28) * side;
      const seatInZ = nz * (halfW - 0.28) * side;
      // Horizontal bench seat board
      pushQuad(
        timberPos,
        timberUv,
        timberCol,
        timberIdx,
        [x0 + seatIn, baseY + 0.46, z0 + seatInZ],
        [x1 + seatIn, baseY + 0.46, z1 + seatInZ],
        [x1 + ox, baseY + 0.46, z1 + oz],
        [x0 + ox, baseY + 0.46, z0 + oz],
        [0, 0, segLen * 0.4, 0, segLen * 0.4, 0.35, 0, 0.35],
        0x92281e,
        1.04,
        c,
      );
      // Slim lower seat apron bar
      pushQuad(
        timberPos,
        timberUv,
        timberCol,
        timberIdx,
        [x0 + seatIn, baseY + 0.36, z0 + seatInZ],
        [x1 + seatIn, baseY + 0.36, z1 + seatInZ],
        [x1 + seatIn, baseY + 0.46, z1 + seatInZ],
        [x0 + seatIn, baseY + 0.46, z0 + seatInZ],
        [0, 0, segLen * 0.4, 0, segLen * 0.4, 0.12, 0, 0.12],
        0x7b2018,
        0.92,
        c,
      );
      // Slim top curved armrest rail (寻杖) leaving open view between balusters
      const railOut = nx * (halfW + 0.12) * side;
      const railOutZ = nz * (halfW + 0.12) * side;
      pushQuad(
        timberPos,
        timberUv,
        timberCol,
        timberIdx,
        [x0 + railOut, baseY + 0.88, z0 + railOutZ],
        [x1 + railOut, baseY + 0.88, z1 + railOutZ],
        [x1 + railOut, baseY + 0.99, z1 + railOutZ],
        [x0 + railOut, baseY + 0.99, z0 + railOutZ],
        [0, 0, segLen * 0.4, 0, segLen * 0.4, 0.15, 0, 0.15],
        0xa83024,
        1.05,
        c,
      );
    }

    // Curved 2-slope barrel-tile roof: grey cylindrical tile main slope + emerald green glazed trim + raised ridge
    const ridgeA: [number, number, number] = [x0, baseY + ridgeH, z0];
    const ridgeB: [number, number, number] = [x1, baseY + ridgeH, z1];
    // Raised grey tile ridge cap (正脊)
    pushQuad(
      roofGreyPos,
      roofGreyUv,
      roofGreyCol,
      roofGreyIdx,
      [x0, baseY + ridgeH - 0.04, z0],
      [x1, baseY + ridgeH - 0.04, z1],
      [x1, baseY + ridgeH + 0.24, z1],
      [x0, baseY + ridgeH + 0.24, z0],
      [0, 0, tileU, 0, tileU, 0.25, 0, 0.25],
      0x6b7476,
      1.06,
      c,
    );

    for (const side of [-1, 1]) {
      const midA: [number, number, number] = [x0 + nx * 1.95 * side, baseY + colH + 0.62, z0 + nz * 1.95 * side];
      const midB: [number, number, number] = [x1 + nx * 1.95 * side, baseY + colH + 0.62, z1 + nz * 1.95 * side];
      const eaveA: [number, number, number] = [
        x0 + nx * roofOverhang * side,
        baseY + colH - 0.04,
        z0 + nz * roofOverhang * side,
      ];
      const eaveB: [number, number, number] = [
        x1 + nx * roofOverhang * side,
        baseY + colH - 0.04,
        z1 + nz * roofOverhang * side,
      ];
      // Main grey barrel-tile slope
      pushQuad(
        roofGreyPos,
        roofGreyUv,
        roofGreyCol,
        roofGreyIdx,
        ridgeA,
        ridgeB,
        midB,
        midA,
        [0, 0, tileU, 0, tileU, 1.15, 0, 1.15],
        0x555f63,
        1,
        c,
      );
      // Emerald glazed eave trim border (绿琉璃剪边)
      pushQuad(
        roofGreenPos,
        roofGreenUv,
        roofGreenCol,
        roofGreenIdx,
        midA,
        midB,
        eaveB,
        eaveA,
        [0, 0, tileU, 0, tileU, 0.72, 0, 0.72],
        0x2e7555,
        1,
        c,
      );
      // Warm timber ceiling soffit & longitudinal roof purlin visible when walking inside the corridor
      pushQuad(
        timberPos,
        timberUv,
        timberCol,
        timberIdx,
        [x0, baseY + ridgeH - 0.26, z0],
        [x1, baseY + ridgeH - 0.26, z1],
        [midB[0], midB[1] - 0.22, midB[2]],
        [midA[0], midA[1] - 0.22, midA[2]],
        [0, 0, segLen * 0.35, 0, segLen * 0.35, 0.9, 0, 0.9],
        0x844732,
        0.96,
        c,
      );
      // Warm reddish-brown central ridge purlin beam inside ceiling
      if (side === 1) {
        pushQuad(
          timberPos,
          timberUv,
          timberCol,
          timberIdx,
          [x0 - nx * 0.14, baseY + ridgeH - 0.36, z0 - nz * 0.14],
          [x1 - nx * 0.14, baseY + ridgeH - 0.36, z1 - nz * 0.14],
          [x1 + nx * 0.14, baseY + ridgeH - 0.36, z1 + nz * 0.14],
          [x0 + nx * 0.14, baseY + ridgeH - 0.36, z0 + nz * 0.14],
          [0, 0, segLen * 0.35, 0, segLen * 0.35, 0.2, 0, 0.2],
          0x9c3224,
          1.0,
          c,
        );
      }
    }
  }

  // Batched vermilion timber columns + Hanbaiyu stone drum plinths (磉墩)
  const dummy = new T.Object3D();
  const plinthGeom = new T.CylinderGeometry(0.22, 0.27, 0.24, 8);
  plinthGeom.translate(0, 0.12, 0);
  const plinthMat = new T.MeshStandardMaterial({
    color: 0xf0ece2,
    map: tex.marbleMap,
    bumpMap: tex.marbleBump,
    bumpScale: 0.015,
    roughness: 0.68,
  });
  const plinths = new T.InstancedMesh(plinthGeom, plinthMat, colPositions.length);

  const colGeom = new T.CylinderGeometry(0.145, 0.165, colH - 0.2, 10);
  colGeom.translate(0, 0.2 + (colH - 0.2) / 2, 0);
  const colMat = new T.MeshStandardMaterial({
    color: 0xa12c22,
    map: tex.timberMap,
    bumpMap: tex.timberMap,
    bumpScale: 0.012,
    roughness: 0.56,
    metalness: 0.04,
  });
  const cols = new T.InstancedMesh(colGeom, colMat, colPositions.length);

  for (let i = 0; i < colPositions.length; i++) {
    dummy.position.set(...colPositions[i]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plinths.setMatrixAt(i, dummy.matrix);
    cols.setMatrixAt(i, dummy.matrix);
  }
  cols.castShadow = cols.receiveShadow = true;
  plinths.receiveShadow = true;
  group.add(plinths, cols);

  // Instanced transverse painted tie-beams (过梁穿插枋) across corridor bays
  const beamGeom = new T.BoxGeometry(1, 0.34, 0.22);
  const beamMat = new T.MeshStandardMaterial({ color: 0xffffff, map: tex.suzhouMap, roughness: 0.62 });
  const crossBeams = new T.InstancedMesh(beamGeom, beamMat, crossBeamSpecs.length);
  for (let i = 0; i < crossBeamSpecs.length; i++) {
    const b = crossBeamSpecs[i];
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(0, b.rotY, 0);
    dummy.scale.set(b.len, 1, 1);
    dummy.updateMatrix();
    crossBeams.setMatrixAt(i, dummy.matrix);
  }
  group.add(crossBeams);

  // Merged textured corridor roof, Suzhou friezes, and timber soffits/benches
  const meshBatches: [number[], number[], number[], number[], T.Material][] = [
    [
      roofGreyPos,
      roofGreyUv,
      roofGreyCol,
      roofGreyIdx,
      new T.MeshStandardMaterial({
        vertexColors: true,
        map: tex.roofMap,
        bumpMap: tex.roofBump,
        bumpScale: 0.044,
        roughness: 0.58,
        metalness: 0.05,
        side: T.DoubleSide,
      }),
    ],
    [
      roofGreenPos,
      roofGreenUv,
      roofGreenCol,
      roofGreenIdx,
      new T.MeshStandardMaterial({
        vertexColors: true,
        map: tex.roofMap,
        bumpMap: tex.roofBump,
        bumpScale: 0.038,
        roughness: 0.28,
        metalness: 0.1,
        side: T.DoubleSide,
      }),
    ],
    [
      paintPos,
      paintUv,
      paintCol,
      paintIdx,
      new T.MeshStandardMaterial({
        vertexColors: true,
        map: tex.suzhouMap,
        roughness: 0.6,
        metalness: 0.08,
        side: T.DoubleSide,
      }),
    ],
    [
      timberPos,
      timberUv,
      timberCol,
      timberIdx,
      new T.MeshStandardMaterial({
        vertexColors: true,
        map: tex.timberMap,
        bumpMap: tex.timberMap,
        bumpScale: 0.012,
        roughness: 0.62,
        side: T.DoubleSide,
      }),
    ],
  ];

  for (const [pos, uv, col, idx, mat] of meshBatches) {
    if (!idx.length) continue;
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

  // Instanced open wooden backrest balusters (美人靠竖棂)
  if (balusterSpecs.length) {
    const slatGeo = new T.BoxGeometry(0.065, 0.48, 0.05);
    const slats = new T.InstancedMesh(slatGeo, colMat, balusterSpecs.length);
    for (let i = 0; i < balusterSpecs.length; i++) {
      const s = balusterSpecs[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      slats.setMatrixAt(i, dummy.matrix);
    }
    slats.castShadow = slats.receiveShadow = true;
    group.add(slats);
  }

  // Six-sided imperial palace lanterns with suspension rod, carved wooden top/bottom rims, & crimson tassel
  const lanternMat = new T.MeshStandardMaterial({
    color: 0xffe09c,
    emissive: 0xffa63d,
    emissiveIntensity: 0.35,
    roughness: 0.38,
  });
  if (lanternPositions.length) {
    const lGeom = new T.CylinderGeometry(0.17, 0.135, 0.36, 6);
    const lanterns = new T.InstancedMesh(lGeom, lanternMat, lanternPositions.length);
    const capGeom = new T.CylinderGeometry(0.22, 0.2, 0.07, 6);
    const rodGeom = new T.CylinderGeometry(0.016, 0.016, 1.05, 5);
    const tasselGeom = new T.ConeGeometry(0.045, 0.24, 6);
    const frameMat = new T.MeshStandardMaterial({ color: 0x7a1c15, roughness: 0.48 });
    const brassMat = new T.MeshStandardMaterial({ color: 0xc99c42, roughness: 0.35, metalness: 0.65 });
    const tasselMat = new T.MeshStandardMaterial({ color: 0xb2241c, roughness: 0.72 });

    const topCaps = new T.InstancedMesh(capGeom, frameMat, lanternPositions.length);
    const botCaps = new T.InstancedMesh(capGeom, frameMat, lanternPositions.length);
    const rods = new T.InstancedMesh(rodGeom, brassMat, lanternPositions.length);
    const tassels = new T.InstancedMesh(tasselGeom, tasselMat, lanternPositions.length);
    for (let i = 0; i < lanternPositions.length; i++) {
      const [lx, ly, lz] = lanternPositions[i];
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(lx, ly, lz);
      dummy.updateMatrix();
      lanterns.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx, ly + 0.2, lz);
      dummy.updateMatrix();
      topCaps.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx, ly - 0.2, lz);
      dummy.scale.set(0.84, 0.85, 0.84);
      dummy.updateMatrix();
      botCaps.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx, ly + 0.72, lz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rods.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx, ly - 0.35, lz);
      dummy.rotation.set(Math.PI, 0, 0);
      dummy.updateMatrix();
      tassels.setMatrixAt(i, dummy.matrix);
    }
    group.add(lanterns, topCaps, botCaps, rods, tassels);
  }

  // Place the 4 authentic double-eave octagonal lakeside pavilions (留佳、寄澜、秋水、清遥)
  for (const { point } of corridorPavilions) {
    const pav = buildOctagonalPavilion(tex);
    pav.position.set(point[0], baseY, point[1]);
    group.add(pav);
  }

  function updateNight() {
    lanternMat.emissiveIntensity = 0.22 + night.value * 2.4;
  }
  updateNight();

  return { group, updateNight };
}
