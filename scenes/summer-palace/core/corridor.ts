import * as T from "three";
import { paving } from "@/models/materials/paving";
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
 * Build an authentic upturned double-eave octagonal Qing lakeside pavilion
 * (留佳亭、寄澜亭、秋水亭、清遥亭) using photographic PBR tile, marble, and Suzhou frieze textures.
 */
function buildOctagonalPavilion(tex: ImperialTextures) {
  const group = new T.Group();
  const c = new T.Color();
  const rot = Math.PI / 8;

  const marbleMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.marbleMap,
    bumpMap: tex.marbleMap,
    bumpScale: 0.022,
    roughness: 0.72,
    metalness: 0.02,
  });
  applyArchitecturalWeathering(marbleMat, { waterline: true, patinaStrength: 0.13 });

  const redMat = new T.MeshStandardMaterial({
    color: 0x9b281e,
    map: tex.timberMap,
    bumpMap: tex.timberMap,
    bumpScale: 0.014,
    roughness: 0.56,
    metalness: 0.04,
  });
  applyArchitecturalWeathering(redMat, { waterline: false, patinaStrength: 0.08 });

  const paintMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.suzhouMap,
    bumpMap: tex.suzhouMap,
    bumpScale: 0.01,
    roughness: 0.64,
    metalness: 0.06,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(paintMat, { waterline: false, patinaStrength: 0.08 });

  const greyRoofMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.glazedGrey,
    bumpMap: tex.glazedGrey,
    bumpScale: 0.052,
    roughness: 0.72,
    metalness: 0.03,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(greyRoofMat, { waterline: false, patinaStrength: 0.11 });

  const greenTrimMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.glazedGreen,
    bumpMap: tex.glazedGreen,
    bumpScale: 0.042,
    roughness: 0.28,
    metalness: 0.08,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(greenTrimMat, { waterline: false, patinaStrength: 0.09 });

  const goldMat = new T.MeshStandardMaterial({ color: 0xe6b94e, roughness: 0.26, metalness: 0.8 });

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

  // 8 crimson perimeter columns on Hanbaiyu drum bases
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

  // True concave upturned double-eave octagonal roofs (neutral white vertex colors so photo albedo shines!)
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
    const arcU = ((inner + outer) * Math.PI) / 8 * 0.34;
    const slopeV = slopeLen * 0.34;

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
        // Subtle vertical roof weathering & under-ridge AO
        const ao0 = 0.94 + 0.08 * (1 - t0);
        const ao1 = 0.88 + 0.1 * (1 - t1);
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
            pushQuad(tPos, tUv, tCol, tIdx, p, q, r, u, uvs, 0xffffff, ao0, c, ao1);
          } else {
            pushQuad(gPos, gUv, gCol, gIdx, p, q, r, u, uvs, j % 2 ? 0xfbfaf7 : 0xf2f1ee, ao0, c, ao1);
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
 * Build the iconic 728m Long Corridor (长廊) with photographic PBR materials:
 * - Vermilion lacquered columns on Hanbaiyu stone drum plinths
 * - Photographic Suzhou polychrome painted architraves & cross tie-beams
 * - Exposed timber ceiling rafters (椽子) & openwork corner spandrel brackets (挂落)
 * - Continuous Beijing grey-stone hillside retaining wall (条石挡土墙) hiding bare north DEM slope
 * - Continuous granite lakeside promenade apron & stone mooring bollards on south flank hiding bare DEM strip
 * - Four curved double-eave octagonal lakeside pavilions (留佳、寄澜、秋水、清遥)
 * - Six-sided imperial palace lanterns with wooden lattice frames (natural in daylight, glowing warmly at night)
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
  const rafterSpecs: { x: number; y: number; z: number; rotY: number; tilt: number; len: number }[] = [];
  const balusterSpecs: { x: number; y: number; z: number; rotY: number }[] = [];
  const bollardPositions: [number, number, number][] = [];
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
  const retainPos: number[] = [],
    retainUv: number[] = [],
    retainCol: number[] = [],
    retainIdx: number[] = [];
  const apronPos: number[] = [],
    apronUv: number[] = [],
    apronCol: number[] = [],
    apronIdx: number[] = [];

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

    // Determine which normal side faces north (Longevity Hill) vs south (Kunming Lake)
    const hillSide = nz < 0 ? 1 : -1;
    const lakeSide = -hillSide;

    // Leave open ceremonial break at Paiyun Gate forecourt
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    if (mx > -16 && mx < 25 && mz > -503 && mz < -485) continue;

    // Instanced columns, overhead tie-beams, exposed timber ceiling rafters, & lakeside bollards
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
        // Lakeside low stone bollard along outer granite apron every 3 bays
        if (b % 3 === 1) {
          bollardPositions.push([
            bayCenterX + nx * (halfW + 5.65) * lakeSide,
            baseY - 0.04,
            bayCenterZ + nz * (halfW + 5.65) * lakeSide,
          ]);
        }
        // Exposed interior roof rafters (椽子) spaced 3 per bay on both roof slopes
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
          }
        }
        // Open slatted crimson backrest balusters (美人靠竖棂)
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

    const paintRepeat = Math.max(0.5, segLen / 5.4);
    const tileU = segLen * 0.36;

    // 1. NORTH HILLSIDE RETAINING WALL (北京条石/虎皮石挡土墙) — hides bare steep green DEM slope cleanly!
    const wallDist = halfW + 1.18;
    const wx0 = x0 + nx * wallDist * hillSide;
    const wz0 = z0 + nz * wallDist * hillSide;
    const wx1 = x1 + nx * wallDist * hillSide;
    const wz1 = z1 + nz * wallDist * hillSide;
    const wallTopY = baseY + 2.95;
    const wallBotY = baseY - 1.3;
    // Main ashlar retaining wall face with dark ground-contact AO fading up to sunlit stone
    pushQuad(
      retainPos,
      retainUv,
      retainCol,
      retainIdx,
      [wx0, wallBotY, wz0],
      [wx1, wallBotY, wz1],
      [wx1, wallTopY, wz1],
      [wx0, wallTopY, wz0],
      [0, 0, segLen * 0.28, 0, segLen * 0.28, 1.1, 0, 1.1],
      0xf4f2ec,
      0.62,
      c,
      0.98,
    );
    // Projecting granite stone coping slab topping the retaining wall (条石压顶)
    const capInX0 = x0 + nx * (wallDist - 0.14) * hillSide;
    const capInZ0 = z0 + nz * (wallDist - 0.14) * hillSide;
    const capInX1 = x1 + nx * (wallDist - 0.14) * hillSide;
    const capInZ1 = z1 + nz * (wallDist - 0.14) * hillSide;
    const capOutX0 = x0 + nx * (wallDist + 0.52) * hillSide;
    const capOutZ0 = z0 + nz * (wallDist + 0.52) * hillSide;
    const capOutX1 = x1 + nx * (wallDist + 0.52) * hillSide;
    const capOutZ1 = z1 + nz * (wallDist + 0.52) * hillSide;
    pushQuad(
      retainPos,
      retainUv,
      retainCol,
      retainIdx,
      [capInX0, wallTopY + 0.04, capInZ0],
      [capInX1, wallTopY + 0.04, capInZ1],
      [capOutX1, wallTopY + 0.04, capOutZ1],
      [capOutX0, wallTopY + 0.04, capOutZ0],
      [0, 0, segLen * 0.28, 0, segLen * 0.28, 0.22, 0, 0.22],
      0xf7f5ef,
      0.98,
      c,
      1.02,
    );
    // Low stone drainage channel & curb strip right behind north corridor columns (散水石阶)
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
      [0, 0, segLen * 0.28, 0, segLen * 0.28, 0.36, 0, 0.36],
      0xcfc9bc,
      0.76,
      c,
      0.66,
    );

    // 2. SOUTH LAKESIDE GRANITE PROMENADE APRON (滨湖花岗岩条石步道) — hides blurry DEM strip beside lake!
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
      [0, 0, segLen * 0.28, 0, segLen * 0.28, 1.25, 0, 1.25],
      0xd8d2c6,
      0.9,
      c,
      1.0,
    );
    // Stone outer embankment skirt dropping cleanly from lakeside apron below terrain/water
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

    // 3. Continuous Suzhou painted architraves + openwork cornice + lakeside crimson bench rail (美人靠)
    for (const side of [-1, 1]) {
      const ox = nx * halfW * side;
      const oz = nz * halfW * side;
      // Upper Suzhou polychrome painted frieze (neutral white vertex color + top under-eave AO)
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
        0.96,
        c,
        0.84,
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
        0x98281e,
        0.88,
        c,
        0.74,
      );
      // Open slatted lakeside bench seat (美人靠): horizontal seat board + upper armrest rail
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

    // 4. Curved 2-slope barrel-tile roof (neutral white vertex colors so photo tile textures shine!)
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
        0xfaf9f6,
        1.0,
        c,
        0.92,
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
        0xffffff,
        0.98,
        c,
        0.88,
      );
      // Warm timber ceiling soffit inside corridor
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
      // Warm crimson central ridge purlin beam inside ceiling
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

  // Batched vermilion timber columns + Hanbaiyu stone drum plinths (磉墩)
  const dummy = new T.Object3D();
  const plinthGeom = new T.CylinderGeometry(0.22, 0.28, 0.25, 10);
  plinthGeom.translate(0, 0.125, 0);
  const plinthMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.marbleMap,
    bumpMap: tex.marbleMap,
    bumpScale: 0.022,
    roughness: 0.72,
  });
  applyArchitecturalWeathering(plinthMat, { waterline: true, patinaStrength: 0.14 });
  const plinths = new T.InstancedMesh(plinthGeom, plinthMat, colPositions.length);

  const colGeom = new T.CylinderGeometry(0.145, 0.165, colH - 0.2, 10);
  colGeom.translate(0, 0.2 + (colH - 0.2) / 2, 0);
  const colMat = new T.MeshStandardMaterial({
    color: 0x9b281e,
    map: tex.timberMap,
    bumpMap: tex.timberMap,
    bumpScale: 0.014,
    roughness: 0.56,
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

  // Instanced transverse photographic Suzhou painted tie-beams (过梁穿插枋)
  const beamGeom = new T.BoxGeometry(1, 0.36, 0.22);
  const beamMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.suzhouMap,
    bumpMap: tex.suzhouMap,
    bumpScale: 0.01,
    roughness: 0.64,
    metalness: 0.06,
  });
  applyArchitecturalWeathering(beamMat, { waterline: false, patinaStrength: 0.08 });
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

  // Instanced exposed interior timber ceiling rafters (椽子)
  if (rafterSpecs.length) {
    const rafterGeo = new T.BoxGeometry(1, 0.09, 0.09);
    const rafterMat = new T.MeshStandardMaterial({
      color: 0x873221,
      map: tex.timberMap,
      roughness: 0.64,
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

  // Merged photographic corridor roof, Suzhou friezes, timber soffits, north retaining wall, & south granite apron
  const roofGreyMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.glazedGrey,
    bumpMap: tex.glazedGrey,
    bumpScale: 0.052,
    roughness: 0.72,
    metalness: 0.03,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(roofGreyMat, { waterline: false, patinaStrength: 0.12 });

  const roofGreenMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.glazedGreen,
    bumpMap: tex.glazedGreen,
    bumpScale: 0.042,
    roughness: 0.28,
    metalness: 0.08,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(roofGreenMat, { waterline: false, patinaStrength: 0.1 });

  const suzhouMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.suzhouMap,
    bumpMap: tex.suzhouMap,
    bumpScale: 0.01,
    roughness: 0.64,
    metalness: 0.06,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(suzhouMat, { waterline: false, patinaStrength: 0.08 });

  const timberMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.timberMap,
    bumpMap: tex.timberMap,
    bumpScale: 0.014,
    roughness: 0.62,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(timberMat, { waterline: false, patinaStrength: 0.09 });

  const retainMat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex.ashlarMap,
    bumpMap: tex.ashlarMap,
    bumpScale: 0.048,
    roughness: 0.9,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  applyArchitecturalWeathering(retainMat, { waterline: true, patinaStrength: 0.17 });

  const tileMap = paving(true);
  tileMap.wrapS = tileMap.wrapT = T.RepeatWrapping;
  const apronMat = new T.MeshLambertMaterial({
    vertexColors: true,
    map: tileMap,
    side: T.DoubleSide,
  });

  const meshBatches: [number[], number[], number[], number[], T.Material][] = [
    [roofGreyPos, roofGreyUv, roofGreyCol, roofGreyIdx, roofGreyMat],
    [roofGreenPos, roofGreenUv, roofGreenCol, roofGreenIdx, roofGreenMat],
    [paintPos, paintUv, paintCol, paintIdx, suzhouMat],
    [timberPos, timberUv, timberCol, timberIdx, timberMat],
    [retainPos, retainUv, retainCol, retainIdx, retainMat],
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

  // Lakeside granite mooring bollards lining the south promenade apron
  if (bollardPositions.length) {
    const bolGeo = new T.CylinderGeometry(0.11, 0.135, 0.72, 8);
    bolGeo.translate(0, 0.36, 0);
    const bolMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.ashlarMap,
      bumpMap: tex.ashlarMap,
      bumpScale: 0.028,
      roughness: 0.86,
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

  // Six-sided imperial palace lanterns (aged parchment + dark crimson wooden cage ribs; natural in daylight, warm glow at night)
  const lanternMat = new T.MeshStandardMaterial({
    color: 0xe6d3ad,
    emissive: 0xff9d36,
    emissiveIntensity: 0.04,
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

  // Place the 4 authentic double-eave octagonal lakeside pavilions (留佳、寄澜、秋水、清遥)
  for (const { point } of corridorPavilions) {
    const pav = buildOctagonalPavilion(tex);
    pav.position.set(point[0], baseY, point[1]);
    group.add(pav);
  }

  function updateNight() {
    lanternMat.emissiveIntensity = 0.04 + night.value * 2.5;
  }
  updateNight();

  return { group, updateNight };
}
