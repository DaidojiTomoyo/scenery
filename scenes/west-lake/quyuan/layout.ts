import type { Point } from "../config/geography";

export const quX = -345;
export const quZ = -1153;

// Local metres, relative to the hall. Share the banks with the boat collision
// test so the stern can swing round a point without clipping through the rocks.
export const banks = [
  [-22, 0, 10, 9],
  [-7, 28, 4.5, 5],
  [-3, -15, 13, 5],
  [30, 9, 5, 7],
] as const;

export function archRise(z: number) {
  return Math.abs(z - 14) < 7 ? 0.33 * (1 + Math.cos(((z - 14) * Math.PI) / 7)) : 0;
}

export function onQuyuan(x: number, z: number) {
  return x > quX - 26 && x < quX + 24 && z > quZ - 5 && z < quZ + 41;
}

export function pondWalk(x: number, z: number) {
  const ax = Math.abs(x),
    az = Math.abs(z);
  // Open doors between the paired benches and screens at the four corners.
  if (ax < 6 && az < 3.68 && (ax < 1.94 || az < 1.24 || (ax < 4.31 && az < 2.3))) return true;
  if ((x + 21.8) ** 2 + z * z < 3.04 ** 2 || (x >= -22 && x <= -5 && az < 0.86)) return true;
  if (ax < 0.84 && z > 3 && z <= 39) return true;
  if (az < 0.84 && x >= 5 && x < 15.84) return true;
  if (Math.abs(x - 15) < 0.84 && z >= 0 && z < 11.84) return true;
  if (Math.abs(z - 11) < 0.84 && x >= 15 && x < 22.84) return true;
  if (Math.abs(x - 22) < (z > 11.5 && z < 26.5 ? 0.73 : 0.84) && z >= 11 && z <= 39) return true;
  if (Math.abs(z - 27) < 0.84 && x >= 0 && x <= 22) return true;
  return Math.abs(z - 39) < 0.84 && x >= -7.4 && x < 22.84;
}

export function pondObstruction(x: number, z: number) {
  if (x < -40 || x > 43 || z < -28 || z > 46) return false;
  if (x > -12 && x < 29 && z > -10 && z < 46) return true;
  return banks.some(([u, v, w, d]) => ((x - u) / (w + 6)) ** 2 + ((z - v) / (d + 6)) ** 2 < 1);
}

export const pondLandings: Point[] = [
  [0, -3],
  [-22, 2.5],
  [15, 0],
  [22, 11],
  [22, 27],
  [22, 39],
  [0, 39],
].map(([x, z]) => [x + quX, z + quZ]);
