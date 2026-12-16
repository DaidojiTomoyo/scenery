import * as T from "three";

// Give exposed wooded ridgelines an uneven, leafy silhouette. Interpolate
// both ends from the same height field to keep the roots below the surface.
export function ridgeForest(
  height: (x: number, z: number) => number,
  rng: () => number,
  [west, north, east, south]: [number, number, number, number],
  exclude?: (x: number, z: number) => boolean,
) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let z = north; z < south; z += 32)
    for (let x = west; x < east; x += 32) {
      const y = height(x, z);
      if (y < 28 || exclude?.(x, z)) continue;
      const dx = height(x + 32, z) - height(x - 32, z);
      const dz = height(x, z + 32) - height(x, z - 32);
      const crest = Math.max(
        2 * y - height(x - 64, z) - height(x + 64, z),
        2 * y - height(x, z - 64) - height(x, z + 64),
      );
      if (crest < 3.6 || Math.abs(dx) + Math.abs(dz) > 55) continue;
      // Orient the stand across the slope, with an irregular canopy crest.
      const a = Math.atan2(dx, -dz) + (rng() - 0.5) * 0.87;
      const w = 17 + rng() * 8;
      const rise = 6 + 6 * rng(),
        u = rng() * 2;
      let k = positions.length / 3;
      for (const side of [-1, 0, 1]) {
        // A shallow bend leaves a visible crown even when seen along
        // the contour, where a single flat stand collapses to a spike.
        const bend = side === 0 ? 0.37 * w : 0;
        const px = x + Math.cos(a) * w * side - Math.sin(a) * bend,
          pz = z + Math.sin(a) * w * side + Math.cos(a) * bend;
        const ground = height(px, pz);
        positions.push(px, ground - 9, pz, px, ground + rise + 3 * rng(), pz);
        uv.push(u + side * 0.43, 0, u + side * 0.43, 1);
      }
      for (let j = 0; j < 2; j++, k += 2) indices.push(k, k + 1, k + 2, k + 1, k + 2, k + 3);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return geo;
}
