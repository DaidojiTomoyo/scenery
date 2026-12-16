// WGS84 projected into the same east/south metre frame as the elevation grid.
// A site's local +Z axis is its front. Angles are in radians.
export type Point = [number, number];

export function frame([x, z]: Point, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return {
    angle,
    world(u: number, v: number): Point {
      return [x + c * u + s * v, z - s * u + c * v];
    },
    local(a: number, b: number): Point {
      return [(a - x) * c - (b - z) * s, (a - x) * s + (b - z) * c];
    },
  };
}

export const walkSpeed = 1.5;
export const village: Point = [-198, 2922];
export const villageAngle = Math.PI / 4;
export const { world: villageWorld, local: villageLocal } = frame(village, villageAngle);
export const slope: Point = [-1469, 3354];
