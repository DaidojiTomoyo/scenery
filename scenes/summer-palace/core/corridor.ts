import * as T from "three";
import { corridorPavilions, longCorridor, shoreDeckY } from "../config/layout";

const TAU = Math.PI * 2;

// Build the iconic 728m Long Corridor (长廊):
// - Instanced crimson timber columns along both sides
// - Continuous blue-green Suzhou painted lintel beams & curved grey-tile / green-trim roof
// - Four octagonal lakeside pavilions (留佳、寄澜、秋水、清遥)
// - Night-lit palace lanterns hanging beneath the central ridge
export function createLongCorridor(night: { value: number }) {
  const group = new T.Group();
  const baseY = shoreDeckY;
  const halfW = 2.15;
  const colH = 3.25;
  const roofOverhang = 3.15;
  const ridgeH = 4.65;

  const colPositions: [number, number, number][] = [];
  const lanternPositions: [number, number, number][] = [];
  const roofPos: number[] = [];
  const roofCol: number[] = [];
  const roofIdx: number[] = [];
  const beamPos: number[] = [];
  const beamCol: number[] = [];
  const beamIdx: number[] = [];
  const c = new T.Color();

  function pushQuad(
    pos: number[],
    col: number[],
    idx: number[],
    a: [number, number, number],
    b: [number, number, number],
    d: [number, number, number],
    e: [number, number, number],
    hex: number,
  ) {
    const start = pos.length / 3;
    const rgb = c.setHex(hex);
    pos.push(...a, ...b, ...d, ...e);
    for (let k = 0; k < 4; k++) col.push(rgb.r, rgb.g, rgb.b);
    idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  for (let i = 1; i < longCorridor.length; i++) {
    const [x0, z0] = longCorridor[i - 1];
    const [x1, z1] = longCorridor[i];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    if (segLen < 0.5) continue;
    const ux = (x1 - x0) / segLen;
    const uz = (z1 - z0) / segLen;
    const nx = -uz;
    const nz = ux;

    // Skip roof/columns right across the open Paiyun Gate forecourt gap (x in [-16, 26], z around -495)
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const inGateForecourt = mx > -16 && mx < 25 && mz > -503 && mz < -485;
    if (inGateForecourt) continue;

    // Instanced columns every ~3.4m
    const bays = Math.max(1, Math.round(segLen / 3.4));
    for (let b = 0; b <= bays; b++) {
      const t = b / bays;
      const px = x0 + (x1 - x0) * t;
      const pz = z0 + (z1 - z0) * t;
      colPositions.push([px + nx * halfW, baseY, pz + nz * halfW]);
      colPositions.push([px - nx * halfW, baseY, pz - nz * halfW]);
      if (b < bays && b % 3 === 1) {
        lanternPositions.push([px + ux * (segLen / (2 * bays)), baseY + colH + 0.15, pz + uz * (segLen / (2 * bays))]);
      }
    }

    // Continuous painted blue-green Suzhou frieze beams (苏式彩画额枋) along both eaves
    for (const side of [-1, 1]) {
      const ox = nx * halfW * side;
      const oz = nz * halfW * side;
      pushQuad(
        beamPos,
        beamCol,
        beamIdx,
        [x0 + ox, baseY + colH - 0.52, z0 + oz],
        [x1 + ox, baseY + colH - 0.52, z1 + oz],
        [x1 + ox, baseY + colH + 0.06, z1 + oz],
        [x0 + ox, baseY + colH + 0.06, z0 + oz],
        0x22515f,
      );
      // Warm vermilion railing / bench rail (美人靠) along the lakeside
      pushQuad(
        beamPos,
        beamCol,
        beamIdx,
        [x0 + ox, baseY + 0.42, z0 + oz],
        [x1 + ox, baseY + 0.42, z1 + oz],
        [x1 + ox, baseY + 0.72, z1 + oz],
        [x0 + ox, baseY + 0.72, z0 + oz],
        0x992e22,
      );
    }

    // Curved 2-slope imperial roof (grey-blue tiles + green glazed trim edge)
    const ridgeA: [number, number, number] = [x0, baseY + ridgeH, z0];
    const ridgeB: [number, number, number] = [x1, baseY + ridgeH, z1];
    for (const side of [-1, 1]) {
      const midA: [number, number, number] = [x0 + nx * 1.9 * side, baseY + colH + 0.55, z0 + nz * 1.9 * side];
      const midB: [number, number, number] = [x1 + nx * 1.9 * side, baseY + colH + 0.55, z1 + nz * 1.9 * side];
      const eaveA: [number, number, number] = [
        x0 + nx * roofOverhang * side,
        baseY + colH - 0.05,
        z0 + nz * roofOverhang * side,
      ];
      const eaveB: [number, number, number] = [
        x1 + nx * roofOverhang * side,
        baseY + colH - 0.05,
        z1 + nz * roofOverhang * side,
      ];
      pushQuad(roofPos, roofCol, roofIdx, ridgeA, ridgeB, midB, midA, 0x4b5558);
      pushQuad(roofPos, roofCol, roofIdx, midA, midB, eaveB, eaveA, 0x2c6a4d);
    }
  }

  // Batched crimson timber columns
  const colGeom = new T.CylinderGeometry(0.145, 0.16, colH, 8);
  colGeom.translate(0, colH / 2, 0);
  const colMat = new T.MeshLambertMaterial({ color: 0x9b2c21 });
  const cols = new T.InstancedMesh(colGeom, colMat, colPositions.length);
  const dummy = new T.Object3D();
  for (let i = 0; i < colPositions.length; i++) {
    dummy.position.set(...colPositions[i]);
    dummy.updateMatrix();
    cols.setMatrixAt(i, dummy.matrix);
  }
  cols.castShadow = cols.receiveShadow = true;
  group.add(cols);

  // Merged roof & painted beams
  for (const [pos, col, idx] of [
    [roofPos, roofCol, roofIdx],
    [beamPos, beamCol, beamIdx],
  ]) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }

  // Night-glowing crimson/gold palace lanterns suspended down the center of Long Corridor
  if (lanternPositions.length) {
    const lGeom = new T.CylinderGeometry(0.16, 0.14, 0.36, 8);
    const lMat = new T.MeshBasicMaterial({ color: 0xffd27a });
    const lanterns = new T.InstancedMesh(lGeom, lMat, lanternPositions.length);
    for (let i = 0; i < lanternPositions.length; i++) {
      dummy.position.set(...lanternPositions[i]);
      dummy.updateMatrix();
      lanterns.setMatrixAt(i, dummy.matrix);
    }
    group.add(lanterns);
    lanterns.userData.nightOnly = true;
  }

  // Four octagonal lakeside pavilions embedded along the corridor (留佳、寄澜、秋水、清遥)
  const roofMat = new T.MeshLambertMaterial({ color: 0x2c6c4e, side: T.DoubleSide });
  const upperMat = new T.MeshLambertMaterial({ color: 0x4b5659, side: T.DoubleSide });
  const redMat = new T.MeshLambertMaterial({ color: 0x9b2c21 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xe2b149, roughness: 0.3, metalness: 0.7 });
  for (const { point } of corridorPavilions) {
    const pav = new T.Group();
    pav.position.set(point[0], baseY, point[1]);
    for (let k = 0; k < 8; k++) {
      const a = (k * TAU) / 8 + Math.PI / 8;
      const post = new T.Mesh(new T.CylinderGeometry(0.16, 0.17, 4.4, 8), redMat);
      post.position.set(Math.cos(a) * 3.8, 2.2, Math.sin(a) * 3.8);
      post.castShadow = true;
      pav.add(post);
    }
    const lowerEave = new T.Mesh(new T.ConeGeometry(5.8, 2.2, 8), roofMat);
    lowerEave.position.y = 5.1;
    lowerEave.rotation.y = Math.PI / 8;
    lowerEave.castShadow = true;
    pav.add(lowerEave);

    const upperEave = new T.Mesh(new T.ConeGeometry(4.1, 3.0, 8), upperMat);
    upperEave.position.y = 7.4;
    upperEave.rotation.y = Math.PI / 8;
    upperEave.castShadow = true;
    pav.add(upperEave);

    const finial = new T.Mesh(new T.ConeGeometry(0.26, 1.1, 8), goldMat);
    finial.position.y = 9.3;
    pav.add(finial);

    group.add(pav);
  }

  // Update night lantern visibility when time changes
  function updateNight() {
    const active = night.value > 0.25;
    group.traverse((child) => {
      if (child.userData.nightOnly) child.visible = active;
    });
  }
  updateNight();

  return { group, updateNight };
}
