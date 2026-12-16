export const beds = [
  [-6.9, 54.6],
  [7.6, 55.2],
  [-8.4, 63],
  [8.6, 63],
  [-3.6, 69.2],
  [3.6, 69.2],
];
export const benches = [
  [-6.7, 59, Math.PI / 2],
  [6.7, 59, Math.PI / 2],
  [-4.3, 65.7, -0.55],
  [4.3, 65.7, 0.55],
];
export const steleZ = 62.4;

export function canEnterGarden(x: number, z: number): boolean {
  if (z < 48) return z >= 47.4 && Math.abs(x) <= 2.33;
  if (Math.hypot(x, z - 60) > 12.25) return false;
  if (Math.abs(x) < 1.16 && Math.abs(z - steleZ) < 0.91) return false;
  for (const [cx, cz] of beds) if (Math.hypot(x - cx, z - cz) < 1.88) return false;
  for (const [cx, cz, a] of benches) {
    const dx = x - cx,
      dz = z - cz;
    if (
      Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < 1.53 &&
      Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < 0.56
    )
      return false;
  }
  return true;
}
