export const span = 15;

/** Walking surface in bridge-local coordinates, including the flat approaches. */
export function bridgeHeight(z: number) {
  if (Math.abs(z) >= span) return 0.65;
  return 0.65 + 2.65 * Math.cos((z * Math.PI) / (2 * span)) ** 2;
}
