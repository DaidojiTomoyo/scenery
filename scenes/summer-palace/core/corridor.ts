import * as T from "three";
import { corridorPavilions, longCorridor, shoreDeckY } from "../config/layout";
import { applyArchitecturalWeathering, type ImperialTextures } from "./materials";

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

/**
 * Upturned double-eave octagonal Qing lakeside pavilion (留佳、寄澜、秋水、清遥)
 * with full Poly Haven photogrammetry normal/roughness maps and real Summer Palace Suzhou paintings.
 */
function buildOctagonalPavilion(tex: ImperialTextures, paintIdx: number) {
  const group = new T.Group();
  const c = new T.Color();
  const rot = Math.PI / 8;

  const marbleMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.marbleMap,
    normalMap: tex.marbleNormal,
    normalScale: new T.Vector2(0.65, 0.65),
    roughnessMap: tex.marbleRough,
    roughness: 0.78,
    metalness: 0.02,
  });
  applyArchitecturalWeathering(marbleMat, { waterline: true, patinaStrength: 0.13 });

  const redMat = new T.MeshStandardMaterial({
    color: 0x9b281e,
    map: tex.timberMap,
    normalMap: tex.timberNormal,
    normalScale: new T.Vector2(0.55, 0.55),
    roughnessMap: tex.timberRough,
    roughness: 0.68,
    metalness: 0.04,
  });
  applyArchitecturalWeathering(redMat, { waterline: false, patinaStrength: 0.08 });

  const paintMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: paintIdx % 2 === 0 ? tex.suzhouReal1 : tex.suzhouReal2,
    normalMap: tex.timberNormal,
    normalScale: new T.Vector2(0.28, 0.28),
    roughness: 0.66,
    metalness: 0.05,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(paintMat, { waterline: false, patinaStrength: 0.08 });

  const greyRoofMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.glazedGrey,
    normalMap: tex.tileNormal,
    normalScale: new T.Vector2(0.85, 0.85),
    roughnessMap: tex.tileRough,
    roughness: 0.82,
    metalness: 0.03,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(greyRoofMat, { waterline: false, patinaStrength: 0.11 });

  const greenTrimMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.glazedGreen,
    normalMap: tex.tileNormal,
    normalScale: new T.Vector2(0.7, 0.7),
    roughnessMap: tex.tileRough,
    roughness: 0.42,
    metalness: 0.08,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(greenTrimMat, { waterline: false, patinaStrength: 0.09 });

  const goldMat = new T.MeshStandardMaterial({ color: 0xe6b94e, roughness: 0.24, metalness: 0.84 });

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

  const colR = 3.95;
  const colH = 4.25;
  for (let k = 0; k < 8; k++) {
    const a = rot + (k * TAU) / 8;
    const x = Math.cos(a) * colR;
    const z = Math.sin(a) * colR;
    const drum = new T.Mesh(new T.CylinderGeometry(0.24, 0.3, 0.26, 10), marbleMat);
    drum.position.set(x, 0.38, z);
    group.add(drum);
    const post = new T.Mesh(new T.CylinderGeometry(0.165, 0.18, colH, 12), redMat);
    post.position.set(x, 0.45 + colH / 2, z);
    post.castShadow = post.receiveShadow = true;
    group.add(post);
  }

  const lowerFrieze = new T.Mesh(new T.CylinderGeometry(colR + 0.12, colR + 0.12, 0.68, 8, 1, true), paintMat);
  lowerFrieze.position.y = 0.45 + colH - 0.32;
  lowerFrieze.rotation.y = rot;
  group.add(lowerFrieze);

  const upperFrieze = new T.Mesh(new T.CylinderGeometry(2.75, 2.75, 1.35, 8, 1, true), paintMat);
  upperFrieze.position.y = 6.75;
  upperFrieze.rotation.y = rot;
  group.add(upperFrieze);

  function buildTier(y0: number, inner: number, outer: number, rise: number, sweep: number, rows: number) {
    const gPos: number[] = [],
      gUv: number[] = [],
      gCol: number[] = [],
      gIdx: number[] = [];
    const tPos: number[] = [],
      tUv: number[] = [],
      tCol: number[] = [],
      tIdx: number[] = [];
    const cols = 10;
    const slopeLen = Math.hypot(outer - inner, rise);
    const arcU = ((inner + outer) * Math.PI) / 8 * 0.34;
    const slopeV = slopeLen * 0.34;

    for (let f = 0; f < 8; f++) {
      const a = rot + (f * TAU) / 8;
      const b = rot + ((f + 1) * TAU) / 8;
      const surf = (t: number, s: number, lift = 0): [number, number, number] => {
        const corner = (2 * s - 1) ** 4;
        const r = inner + (outer - inner) * t + 0.2 * corner * t ** 3.2;
        const h = y0 + rise * (1 - t) ** 1.7 + sweep * corner * t ** 2.6 + lift;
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
        const ao0 = 0.94 + 0.08 * (1 - t0);
        const ao1 = 0.88 + 0.1 * (1 - t1);
        for (let j = 0; j < cols; j++) {
          const s0 = j / cols,
            s1 = (j + 1) / cols;
          const rib0 = j % 2 === 0 ? 0.04 : -0.01;
          const rib1 = (j + 1) % 2 === 0 ? 0.04 : -0.01;
          const p = surf(t0, s0, rib0),
            q = surf(t1, s0, rib0),
            r = surf(t1, s1, rib1),
            u = surf(t0, s1, rib1);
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
            pushQuad(tPos, tUv, tCol, tIdx, p, q, r, u, uvs, 0xffffff, ao0, c, ao1);
          } else {
            pushQuad(gPos, gUv, gCol, gIdx, p, q, r, u, uvs, j % 2 ? 0xfbfaf7 : 0xf0efec, ao0, c, ao1);
          }
        }
      }
      const pTop = surf(0, 0, 0.08);
      const pBot = surf(1, 0, 0.08);
      const len = Math.hypot(pBot[0] - pTop[0], pBot[1] - pTop[1], pBot[2] - pTop[2]);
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

  const finial = new T.Mesh(
    new T.LatheGeometry(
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
    ),
    goldMat,
  );
  finial.position.y = 10.35;
  group.add(finial);

  return group;
}

/**
 * Authentic 728m Summer Palace Long Corridor (长廊):
 * - 6 real Public Domain Summer Palace beam paintings (三打白骨精/牛郎织女/王羲之爱鹅/蓝桥捣药/伯牙抚琴/韩康卖药)
 * - Poly Haven CC0 photogrammetry normal + roughness maps on stone paving, ashlar walls, marble plinths, & timber
 * - Authentic Beijing north retaining wall crowned by imperial red-plaster garden parapet & tiled wall coping
 * - Exposed timber roof rafters (椽子), gilded blue-and-gold rafter end tips (万寿椽头), and natural daytime palace lanterns
 */
export function createLongCorridor(night: { value: number }, tex: ImperialTextures) {
  const group = new T.Group();
  const baseY = shoreDeckY;
  const halfW = 2.18;
  const colH = 3.35;
  const roofOverhang = 3.25;
  const ridgeH = 4.78;

  const colPositions: [number, number, number][] = [];
  const crossBeamsA: { x: number; y: number; z: number; rotY: number; len: number }[] = [];
  const crossBeamsB: { x: number; y: number; z: number; rotY: number; len: number }[] = [];
  const rafterSpecs: { x: number; y: number; z: number; rotY: number; tilt: number; len: number }[] = [];
  const rafterTipSpecs: { x: number; y: number; z: number; rotY: number }[] = [];
  const balusterSpecs: { x: number; y: number; z: number; rotY: number }[] = [];
  const bollardPositions: [number, number, number][] = [];
  const pilasterSpecs: { x: number; y: number; z: number; rotY: number }[] = [];
  const lanternPositions: [number, number, number][] = [];

  const roofGreyPos: number[] = [],
    roofGreyUv: number[] = [],
    roofGreyCol: number[] = [],
    roofGreyIdx: number[] = [];
  const roofGreenPos: number[] = [],
    roofGreenUv: number[] = [],
    roofGreenCol: number[] = [],
    roofGreenIdx: number[] = [];
  const paint1Pos: number[] = [],
    paint1Uv: number[] = [],
    paint1Col: number[] = [],
    paint1Idx: number[] = [];
  const paint2Pos: number[] = [],
    paint2Uv: number[] = [],
    paint2Col: number[] = [],
    paint2Idx: number[] = [];
  const timberPos: number[] = [],
    timberUv: number[] = [],
    timberCol: number[] = [],
    timberIdx: number[] = [];
  const retainPos: number[] = [],
    retainUv: number[] = [],
    retainCol: number[] = [],
    retainIdx: number[] = [];
  const wallRedPos: number[] = [],
    wallRedUv: number[] = [],
    wallRedCol: number[] = [],
    wallRedIdx: number[] = [];
  const apronPos: number[] = [],
    apronUv: number[] = [],
    apronCol: number[] = [],
    apronIdx: number[] = [];

  const c = new T.Color();
  let bayCounter = 0;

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
    const hillSide = nz < 0 ? 1 : -1;
    const lakeSide = -hillSide;

    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    if (mx > -16 && mx < 25 && mz > -503 && mz < -485) continue;

    const bays = Math.max(1, Math.round(segLen / 3.45));
    for (let b = 0; b <= bays; b++) {
      const t = b / bays;
      const px = x0 + (x1 - x0) * t;
      const pz = z0 + (z1 - z0) * t;
      colPositions.push([px + nx * halfW, baseY, pz + nz * halfW]);
      colPositions.push([px - nx * halfW, baseY, pz - nz * halfW]);

      const beamSpec = { x: px, y: baseY + colH - 0.14, z: pz, rotY: segAngle, len: halfW * 2 + 0.5 };
      if (bayCounter % 2 === 0) crossBeamsA.push(beamSpec);
      else crossBeamsB.push(beamSpec);
      bayCounter++;

      // Vertical stone/brick pilasters breaking up the north hillside retaining wall every 2 bays!
      if (b % 2 === 0) {
        pilasterSpecs.push({
          x: px + nx * (halfW + 1.12) * hillSide,
          y: baseY + 1.55,
          z: pz + nz * (halfW + 1.12) * hillSide,
          rotY: segAngle,
        });
      }

      if (b < bays) {
        const bayCenterX = px + ux * (segLen / (2 * bays));
        const bayCenterZ = pz + uz * (segLen / (2 * bays));
        if (b % 2 === 1) {
          lanternPositions.push([bayCenterX, baseY + colH - 0.14, bayCenterZ]);
        }
        if (b % 3 === 1) {
          bollardPositions.push([
            bayCenterX + nx * (halfW + 5.65) * lakeSide,
            baseY - 0.04,
            bayCenterZ + nz * (halfW + 5.65) * lakeSide,
          ]);
        }
        // Exposed interior roof rafters (椽子) + blue-gold painted rafter-end tips (万寿椽头, matching real photo!)
        for (let r = 1; r <= 3; r++) {
          const rt = (b + r / 4) / bays;
          const rx = x0 + (x1 - x0) * rt;
          const rz = z0 + (z1 - z0) * rt;
          for (const side of [-1, 1]) {
            rafterSpecs.push({
              x: rx + nx * 1.05 * side,
              y: baseY + (ridgeH + colH + 0.2) * 0.5 - 0.22,
              z: rz + nz * 1.05 * side,
              rotY: segAngle,
              tilt: side * 0.48,
              len: 2.35,
            });
            rafterTipSpecs.push({
              x: rx + nx * (halfW - 0.05) * side,
              y: baseY + colH + 0.14,
              z: rz + nz * (halfW - 0.05) * side,
              rotY: segAngle,
            });
          }
        }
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

    // 3 paintings per 2048x512 real museum strip -> 1 strip repeat every ~11.5m shows all 3 distinct stories crisply!
    const paintRepeat = Math.max(0.35, segLen / 11.5);
    const tileU = segLen * 0.36;
    const useStrip1 = i % 2 === 0;
    const pPos = useStrip1 ? paint1Pos : paint2Pos;
    const pUv = useStrip1 ? paint1Uv : paint2Uv;
    const pCol = useStrip1 ? paint1Col : paint2Col;
    const pIdx = useStrip1 ? paint1Idx : paint2Idx;

    // 1. NORTH HILLSIDE RETAINING WALL: weathered Beijing grey ashlar plinth + imperial cinnabar garden wall + glazed tile coping!
    const wallDist = halfW + 1.18;
    const wx0 = x0 + nx * wallDist * hillSide;
    const wz0 = z0 + nz * wallDist * hillSide;
    const wx1 = x1 + nx * wallDist * hillSide;
    const wz1 = z1 + nz * wallDist * hillSide;
    const stoneTopY = baseY + 1.55;
    const redTopY = baseY + 3.05;
    const wallBotY = baseY - 1.3;
    // Lower weathered granite ashlar retaining base
    pushQuad(
      retainPos,
      retainUv,
      retainCol,
      retainIdx,
      [wx0, wallBotY, wz0],
      [wx1, wallBotY, wz1],
      [wx1, stoneTopY, wz1],
      [wx0, stoneTopY, wz0],
      [0, 0, segLen * 0.3, 0, segLen * 0.3, 0.85, 0, 0.85],
      0xf2f0ea,
      0.58,
      c,
      0.95,
    );
    // Upper imperial Beijing cinnabar garden wall panel (红墙) crowning the granite retaining base!
    pushQuad(
      wallRedPos,
      wallRedUv,
      wallRedCol,
      wallRedIdx,
      [wx0, stoneTopY, wz0],
      [wx1, stoneTopY, wz1],
      [wx1, redTopY, wz1],
      [wx0, redTopY, wz0],
      [0, 0, segLen * 0.25, 0, segLen * 0.25, 0.6, 0, 0.6],
      0xf6f0ea,
      0.86,
      c,
      0.98,
    );
    // Sloped grey barrel-tile wall coping eave (墙顶筒瓦压顶) protecting the red garden wall!
    const capInX0 = x0 + nx * (wallDist - 0.28) * hillSide;
    const capInZ0 = z0 + nz * (wallDist - 0.28) * hillSide;
    const capInX1 = x1 + nx * (wallDist - 0.28) * hillSide;
    const capInZ1 = z1 + nz * (wallDist - 0.28) * hillSide;
    const capOutX0 = x0 + nx * (wallDist + 0.42) * hillSide;
    const capOutZ0 = z0 + nz * (wallDist + 0.42) * hillSide;
    const capOutX1 = x1 + nx * (wallDist + 0.42) * hillSide;
    const capOutZ1 = z1 + nz * (wallDist + 0.42) * hillSide;
    pushQuad(
      roofGreyPos,
      roofGreyUv,
      roofGreyCol,
      roofGreyIdx,
      [capInX0, redTopY - 0.04, capInZ0],
      [capInX1, redTopY - 0.04, capInZ1],
      [capOutX1, redTopY + 0.28, capOutZ1],
      [capOutX0, redTopY + 0.28, capOutZ0],
      [0, 0, tileU, 0, tileU, 0.45, 0, 0.45],
      0xf6f5f2,
      0.92,
      c,
      1.04,
    );
    // Stone drainage apron right behind north columns
    const drainX0 = x0 + nx * (halfW + 0.12) * hillSide;
    const drainZ0 = z0 + nz * (halfW + 0.12) * hillSide;
    const drainX1 = x1 + nx * (halfW + 0.12) * hillSide;
    const drainZ1 = z1 + nz * (halfW + 0.12) * hillSide;
    pushQuad(
      apronPos,
      apronUv,
      apronCol,
      apronIdx,
      [drainX0, baseY + 0.015, drainZ0],
      [drainX1, baseY + 0.015, drainZ1],
      [wx1, baseY + 0.015, wz1],
      [wx0, baseY + 0.015, wz0],
      [0, 0, segLen * 0.26, 0, segLen * 0.26, 0.36, 0, 0.36],
      0xe6e2d8,
      0.74,
      c,
      0.64,
    );

    // 2. SOUTH LAKESIDE GRANITE PROMENADE APRON (real Poly Haven stone flagstones!)
    const apronIn = halfW + 0.1;
    const apronOut = halfW + 6.4;
    const ax0 = x0 + nx * apronIn * lakeSide;
    const az0 = z0 + nz * apronIn * lakeSide;
    const ax1 = x1 + nx * apronIn * lakeSide;
    const az1 = z1 + nz * apronIn * lakeSide;
    const bx0 = x0 + nx * apronOut * lakeSide;
    const bz0 = z0 + nz * apronOut * lakeSide;
    const bx1 = x1 + nx * apronOut * lakeSide;
    const bz1 = z1 + nz * apronOut * lakeSide;
    pushQuad(
      apronPos,
      apronUv,
      apronCol,
      apronIdx,
      [ax0, baseY - 0.03, az0],
      [ax1, baseY - 0.03, az1],
      [bx1, baseY - 0.06, bz1],
      [bx0, baseY - 0.06, bz0],
      [0, 0, segLen * 0.24, 0, segLen * 0.24, 1.5, 0, 1.5],
      0xf0ece2,
      0.88,
      c,
      0.98,
    );
    pushQuad(
      retainPos,
      retainUv,
      retainCol,
      retainIdx,
      [bx0, baseY - 1.4, bz0],
      [bx1, baseY - 1.4, bz1],
      [bx1, baseY - 0.04, bz1],
      [bx0, baseY - 0.04, bz0],
      [0, 0, segLen * 0.28, 0, segLen * 0.28, 0.55, 0, 0.55],
      0xeeece4,
      0.6,
      c,
      0.95,
    );

    // 3. Continuous REAL Summer Palace Suzhou painted architraves + crimson benches (美人靠)
    for (const side of [-1, 1]) {
      const ox = nx * halfW * side;
      const oz = nz * halfW * side;
      pushQuad(
        pPos,
        pUv,
        pCol,
        pIdx,
        [x0 + ox, baseY + colH - 0.66, z0 + oz],
        [x1 + ox, baseY + colH - 0.66, z1 + oz],
        [x1 + ox, baseY + colH + 0.08, z1 + oz],
        [x0 + ox, baseY + colH + 0.08, z0 + oz],
        [0, 0, paintRepeat, 0, paintRepeat, 1, 0, 1],
        0xffffff,
        0.96,
        c,
        0.84,
      );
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
        0x98281e,
        0.88,
        c,
        0.74,
      );
      const seatIn = nx * (halfW - 0.28) * side;
      const seatInZ = nz * (halfW - 0.28) * side;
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
        0x91271e,
        1.02,
        c,
        0.96,
      );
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
        0x761e17,
        0.86,
        c,
        0.92,
      );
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
        0xa42d22,
        0.98,
        c,
        1.04,
      );
    }

    // 4. Curved 2-slope barrel-tile roof with Poly Haven tile normal/roughness
    const ridgeA: [number, number, number] = [x0, baseY + ridgeH, z0];
    const ridgeB: [number, number, number] = [x1, baseY + ridgeH, z1];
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
      0xf6f5f2,
      1.04,
      c,
      1.08,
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
        0xfaf9f6,
        1.0,
        c,
        0.92,
      );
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
        0xffffff,
        0.98,
        c,
        0.88,
      );
      pushQuad(
        timberPos,
        timberUv,
        timberCol,
        timberIdx,
        [x0, baseY + ridgeH - 0.24, z0],
        [x1, baseY + ridgeH - 0.24, z1],
        [midB[0], midB[1] - 0.2, midB[2]],
        [midA[0], midA[1] - 0.2, midA[2]],
        [0, 0, segLen * 0.35, 0, segLen * 0.35, 0.9, 0, 0.9],
        0x783e2b,
        0.84,
        c,
        0.96,
      );
      if (side === 1) {
        pushQuad(
          timberPos,
          timberUv,
          timberCol,
          timberIdx,
          [x0 - nx * 0.14, baseY + ridgeH - 0.34, z0 - nz * 0.14],
          [x1 - nx * 0.14, baseY + ridgeH - 0.34, z1 - nz * 0.14],
          [x1 + nx * 0.14, baseY + ridgeH - 0.34, z1 + nz * 0.14],
          [x0 + nx * 0.14, baseY + ridgeH - 0.34, z0 + nz * 0.14],
          [0, 0, segLen * 0.35, 0, segLen * 0.35, 0.2, 0, 0.2],
          0x942c20,
          0.95,
          c,
          0.95,
        );
      }
    }
  }

  // Batched vermilion timber columns + carved Hanbaiyu stone drum plinths (with Poly Haven normals!)
  const dummy = new T.Object3D();
  const plinthGeom = new T.LatheGeometry(
    [
      new T.Vector2(0.28, 0.0),
      new T.Vector2(0.28, 0.07),
      new T.Vector2(0.24, 0.15),
      new T.Vector2(0.26, 0.22),
      new T.Vector2(0.19, 0.28),
      new T.Vector2(0.16, 0.31),
    ],
    12,
  );
  const plinthMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.marbleMap,
    normalMap: tex.marbleNormal,
    normalScale: new T.Vector2(0.6, 0.6),
    roughnessMap: tex.marbleRough,
    roughness: 0.78,
  });
  applyArchitecturalWeathering(plinthMat, { waterline: true, patinaStrength: 0.14 });
  const plinths = new T.InstancedMesh(plinthGeom, plinthMat, colPositions.length);

  const colGeom = new T.CylinderGeometry(0.142, 0.162, colH - 0.26, 12);
  colGeom.translate(0, 0.26 + (colH - 0.26) / 2, 0);
  const colMat = new T.MeshStandardMaterial({
    color: 0x9b281e,
    map: tex.timberMap,
    normalMap: tex.timberNormal,
    normalScale: new T.Vector2(0.55, 0.55),
    roughnessMap: tex.timberRough,
    roughness: 0.66,
    metalness: 0.04,
  });
  applyArchitecturalWeathering(colMat, { waterline: false, patinaStrength: 0.09 });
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

  // Interleaved REAL Summer Palace Suzhou painted transverse tie-beams (6 distinct museum paintings!)
  const beamGeom = new T.BoxGeometry(1, 0.42, 0.22);
  const beamUv = beamGeom.attributes.uv as T.BufferAttribute;
  // Scale U to 1/3 of the 3-panel museum strip so each transverse tie-beam displays 1 complete historical story cleanly!
  for (let i = 0; i < beamUv.count; i++) beamUv.setX(i, beamUv.getX(i) * 0.333);

  for (const [specs, map] of [
    [crossBeamsA, tex.suzhouReal1],
    [crossBeamsB, tex.suzhouReal2],
  ] as const) {
    if (!specs.length) continue;
    const beamMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      map,
      normalMap: tex.timberNormal,
      normalScale: new T.Vector2(0.28, 0.28),
      roughness: 0.66,
      metalness: 0.05,
    });
    applyArchitecturalWeathering(beamMat, { waterline: false, patinaStrength: 0.08 });
    const mesh = new T.InstancedMesh(beamGeom, beamMat, specs.length);
    for (let i = 0; i < specs.length; i++) {
      const b = specs[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.len, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    group.add(mesh);
  }

  // Exposed interior timber rafters + authentic blue-and-gold rafter end tips (万寿椽头)
  if (rafterSpecs.length) {
    const rafterGeo = new T.BoxGeometry(1, 0.09, 0.09);
    const rafterMat = new T.MeshStandardMaterial({
      color: 0x873221,
      map: tex.timberMap,
      normalMap: tex.timberNormal,
      roughness: 0.66,
    });
    const rafters = new T.InstancedMesh(rafterGeo, rafterMat, rafterSpecs.length);
    for (let i = 0; i < rafterSpecs.length; i++) {
      const r = rafterSpecs[i];
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, r.rotY, r.tilt);
      dummy.scale.set(r.len, 1, 1);
      dummy.updateMatrix();
      rafters.setMatrixAt(i, dummy.matrix);
    }
    group.add(rafters);
  }
  if (rafterTipSpecs.length) {
    const tipGeo = new T.BoxGeometry(0.11, 0.11, 0.14);
    const tipMat = new T.MeshStandardMaterial({ color: 0x22497a, roughness: 0.52, metalness: 0.18 });
    const tips = new T.InstancedMesh(tipGeo, tipMat, rafterTipSpecs.length);
    for (let i = 0; i < rafterTipSpecs.length; i++) {
      const t = rafterTipSpecs[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tips.setMatrixAt(i, dummy.matrix);
    }
    group.add(tips);
  }

  // Vertical stone pilasters breaking up the north hillside retaining wall
  if (pilasterSpecs.length) {
    const pilGeo = new T.BoxGeometry(0.36, 3.1, 0.34);
    const pilMat = new T.MeshStandardMaterial({
      color: 0xf4f2ec,
      map: tex.ashlarMap,
      normalMap: tex.ashlarNormal,
      normalScale: new T.Vector2(0.95, 0.95),
      roughnessMap: tex.ashlarRough,
      roughness: 0.92,
    });
    applyArchitecturalWeathering(pilMat, { waterline: true, patinaStrength: 0.15 });
    const pilasters = new T.InstancedMesh(pilGeo, pilMat, pilasterSpecs.length);
    for (let i = 0; i < pilasterSpecs.length; i++) {
      const p = pilasterSpecs[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pilasters.setMatrixAt(i, dummy.matrix);
    }
    pilasters.castShadow = pilasters.receiveShadow = true;
    group.add(pilasters);
  }

  // Merged photographic PBR meshes (roof, 2 Suzhou real painting strips, timber, stone retaining wall, red garden wall, paving apron)
  const roofGreyMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.glazedGrey,
    normalMap: tex.tileNormal,
    normalScale: new T.Vector2(0.85, 0.85),
    roughnessMap: tex.tileRough,
    roughness: 0.82,
    metalness: 0.03,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(roofGreyMat, { waterline: false, patinaStrength: 0.12 });

  const roofGreenMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.glazedGreen,
    normalMap: tex.tileNormal,
    normalScale: new T.Vector2(0.7, 0.7),
    roughnessMap: tex.tileRough,
    roughness: 0.42,
    metalness: 0.08,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(roofGreenMat, { waterline: false, patinaStrength: 0.1 });

  const suzhouMat1 = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.suzhouReal1,
    normalMap: tex.timberNormal,
    normalScale: new T.Vector2(0.28, 0.28),
    roughness: 0.66,
    metalness: 0.05,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(suzhouMat1, { waterline: false, patinaStrength: 0.08 });

  const suzhouMat2 = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.suzhouReal2,
    normalMap: tex.timberNormal,
    normalScale: new T.Vector2(0.28, 0.28),
    roughness: 0.66,
    metalness: 0.05,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(suzhouMat2, { waterline: false, patinaStrength: 0.08 });

  const timberMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.timberMap,
    normalMap: tex.timberNormal,
    normalScale: new T.Vector2(0.5, 0.5),
    roughnessMap: tex.timberRough,
    roughness: 0.66,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(timberMat, { waterline: false, patinaStrength: 0.09 });

  const retainMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.ashlarMap,
    normalMap: tex.ashlarNormal,
    normalScale: new T.Vector2(1.05, 1.05),
    roughnessMap: tex.ashlarRough,
    roughness: 0.94,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(retainMat, { waterline: true, patinaStrength: 0.17 });

  const wallRedMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.wallMap,
    normalMap: tex.wallNormal,
    normalScale: new T.Vector2(0.75, 0.75),
    roughnessMap: tex.wallRough,
    roughness: 0.9,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(wallRedMat, { waterline: false, patinaStrength: 0.14 });

  const apronMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.pavingMap,
    normalMap: tex.pavingNormal,
    normalScale: new T.Vector2(0.85, 0.85),
    roughnessMap: tex.pavingRough,
    roughness: 0.88,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(apronMat, { waterline: true, patinaStrength: 0.14 });

  const meshBatches: [number[], number[], number[], number[], T.Material][] = [
    [roofGreyPos, roofGreyUv, roofGreyCol, roofGreyIdx, roofGreyMat],
    [roofGreenPos, roofGreenUv, roofGreenCol, roofGreenIdx, roofGreenMat],
    [paint1Pos, paint1Uv, paint1Col, paint1Idx, suzhouMat1],
    [paint2Pos, paint2Uv, paint2Col, paint2Idx, suzhouMat2],
    [timberPos, timberUv, timberCol, timberIdx, timberMat],
    [retainPos, retainUv, retainCol, retainIdx, retainMat],
    [wallRedPos, wallRedUv, wallRedCol, wallRedIdx, wallRedMat],
    [apronPos, apronUv, apronCol, apronIdx, apronMat],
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

  if (bollardPositions.length) {
    const bolGeo = new T.CylinderGeometry(0.11, 0.135, 0.72, 8);
    bolGeo.translate(0, 0.36, 0);
    const bolMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.ashlarMap,
      normalMap: tex.ashlarNormal,
      normalScale: new T.Vector2(0.85, 0.85),
      roughness: 0.88,
    });
    applyArchitecturalWeathering(bolMat, { waterline: true, patinaStrength: 0.15 });
    const bollards = new T.InstancedMesh(bolGeo, bolMat, bollardPositions.length);
    for (let i = 0; i < bollardPositions.length; i++) {
      dummy.position.set(...bollardPositions[i]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bollards.setMatrixAt(i, dummy.matrix);
    }
    bollards.castShadow = bollards.receiveShadow = true;
    group.add(bollards);
  }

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

  // Six-sided imperial palace lanterns (aged parchment + dark wooden cage ribs; natural in daylight, glowing warmly at night)
  const lanternMat = new T.MeshStandardMaterial({
    color: 0xe6d3ad,
    emissive: 0xff9d36,
    emissiveIntensity: 0.03,
    roughness: 0.62,
  });
  if (lanternPositions.length) {
    const lGeom = new T.CylinderGeometry(0.165, 0.13, 0.35, 6);
    const lanterns = new T.InstancedMesh(lGeom, lanternMat, lanternPositions.length);
    const capGeom = new T.CylinderGeometry(0.22, 0.195, 0.075, 6);
    const ribGeom = new T.CylinderGeometry(0.185, 0.148, 0.36, 6, 1, true);
    const rodGeom = new T.CylinderGeometry(0.016, 0.016, 1.05, 5);
    const tasselGeom = new T.ConeGeometry(0.045, 0.24, 6);
    const frameMat = new T.MeshStandardMaterial({ color: 0x6b1812, roughness: 0.48 });
    const ribMat = new T.MeshStandardMaterial({ color: 0x5c140f, wireframe: true, roughness: 0.5 });
    const brassMat = new T.MeshStandardMaterial({ color: 0xc99c42, roughness: 0.35, metalness: 0.65 });
    const tasselMat = new T.MeshStandardMaterial({ color: 0x9e1f18, roughness: 0.72 });

    const topCaps = new T.InstancedMesh(capGeom, frameMat, lanternPositions.length);
    const botCaps = new T.InstancedMesh(capGeom, frameMat, lanternPositions.length);
    const ribs = new T.InstancedMesh(ribGeom, ribMat, lanternPositions.length);
    const rods = new T.InstancedMesh(rodGeom, brassMat, lanternPositions.length);
    const tassels = new T.InstancedMesh(tasselGeom, tasselMat, lanternPositions.length);
    for (let i = 0; i < lanternPositions.length; i++) {
      const [lx, ly, lz] = lanternPositions[i];
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(lx, ly, lz);
      dummy.updateMatrix();
      lanterns.setMatrixAt(i, dummy.matrix);
      ribs.setMatrixAt(i, dummy.matrix);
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
    group.add(lanterns, ribs, topCaps, botCaps, rods, tassels);
  }

  for (const [idx, { point }] of corridorPavilions.entries()) {
    const pav = buildOctagonalPavilion(tex, idx);
    pav.position.set(point[0], baseY, point[1]);
    group.add(pav);
  }

  function updateNight() {
    lanternMat.emissiveIntensity = 0.03 + night.value * 2.5;
  }
  updateNight();

  return { group, updateNight };
}
