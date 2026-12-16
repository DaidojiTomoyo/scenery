// Baoshi hillside. Distances are relative to the edges of the stone paths,
// negative on the paving. The terrain, foot constraints and planting share them.
export const summitY = 64.65;
export const baochu = [896, -1840] as const;
export const lookout = [995, -1870] as const;
export const foot = [940, -1573] as const;

export function stairHeight(z: number) {
  const d = Math.min(264, Math.max(0, foot[1] - z));
  // Smooth the camera over each flight, retaining the level landings.
  const flights = Math.floor(d / 12);
  return 0.65 + ((flights + Math.min(1, (d % 12) / 9)) * (summitY - 0.65)) / 22;
}

export function topDistance(x: number, z: number) {
  const a = x - 940,
    b = z + 1840;
  const t = Math.max(0, Math.min(1, (55 * a - 30 * b) / (55 * 55 + 30 * 30)));
  return Math.min(
    Math.max(Math.abs(x - 917) - 29, Math.abs(b) - 9),
    Math.max(Math.abs(x - lookout[0]), Math.abs(z - lookout[1])) - 6,
    Math.hypot(a - t * 55, b + t * 30) - 2,
  );
}

export function onRidge(x: number, z: number) {
  if (x < 888 || x > 1001 || z > foot[1] + 0.6 || z < -1876) return false;
  if (Math.abs(x - foot[0]) < 1.47 && z >= -1837) return true;
  if (z >= -1834 && Math.abs(x - foot[0]) < 2.38) return false;
  if (z > -1831 || topDistance(x, z) > -0.42) return false;
  return Math.hypot(x - baochu[0], z - baochu[1]) > 5.73;
}

export function ridgeHeight(x: number, z: number) {
  return Math.abs(x - foot[0]) < 1.8 && z >= -1834 ? stairHeight(z) : summitY;
}
