import * as T from "three";
import { coast, inside, leifeng } from "../config/geography";
import { foot, stairHeight, summitY, topDistance } from "../baoshi/ridge";

// Local square-root encoded relief. The grid and metre offsets are generated
// by scripts/terrain.py from Copernicus GLO-30. Attribution: /lake/terrain.txt.
const size = 353,
  stride = 32,
  west = -5120,
  north = -5632;
const { smoothstep, lerp } = T.MathUtils;
export async function loadRelief(signal: AbortSignal) {
  try {
    const reply = await fetch("/lake/terrain.bin", { signal });
    if (!reply.ok) throw Error(String(reply.status));
    const data = new Uint8Array(await reply.arrayBuffer());
    if (data.length !== size * size) throw Error("Unexpected grid size");
    return data;
  } catch (error) {
    if (signal.aborted) return null;
    console.warn("高程数据暂不可用，使用简化山形", error);
    return null;
  }
}

// Taper the sampled surface to the hand-drawn waterline. No survey vertex
// should poke through the walking routes or the separate Leifeng hill.
function shoreWeight(x: number, z: number) {
  if (x < -940 || x > 2220 || z < -1800 || z > 1780) return 1;
  if (inside(coast, x, z)) return 0;
  let d2 = 180 ** 2;
  for (let i = 1; i < coast.length; i++) {
    const [a, b] = coast[i - 1],
      [c, d] = coast[i];
    if (
      x < Math.min(a, c) - 180 ||
      x > Math.max(a, c) + 180 ||
      z < Math.min(b, d) - 180 ||
      z > Math.max(b, d) + 180
    )
      continue;
    const u = c - a,
      v = d - b;
    const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
    d2 = Math.min(d2, (a + u * t - x) ** 2 + (b + v * t - z) ** 2);
  }
  const edge = smoothstep(Math.sqrt(d2), 58, 166);
  return edge * smoothstep(Math.hypot(x - leifeng[0], z - leifeng[1]), 105, 186);
}

export function buildRelief(data: Uint8Array | null) {
  const heights = new Float32Array(size * size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = west + i * stride,
        z = north + j * stride;
      const k = j * size + i;
      const y = data
        ? (data[k] / 12) ** 2
        : 77 * Math.exp(-(((x - 850) / 340) ** 2 + ((z + 1860) / 173) ** 2));
      // Submerge the bottom row so dead-flat parts never z-fight the grass.
      heights[k] = y > 1 ? (y - 0.5) * shoreWeight(x, z) - 1 : -1;
    }

  function height(x: number, z: number) {
    const u = (x - west) / stride,
      v = (z - north) / stride;
    const i = Math.min(size - 2, Math.floor(u)),
      j = Math.min(size - 2, Math.floor(v)),
      k = j * size + i;
    const lower = lerp(heights[k], heights[k + 1], u - i);
    const upper = lerp(heights[k + size], heights[k + size + 1], u - i);
    let y = lerp(lower, upper, v - j);
    if (x < 800 || x > 1088 || z < -1952 || z > -1504) return y;
    // Support the stone shelves, leaving the ground just below the paving.
    const top = topDistance(x, z);
    const side = Math.abs(x - foot[0]);
    const step = Math.max(side - 1.8, z - foot[1], -1836 - z);
    const shoulder = 1 - smoothstep(top, 3, 30);
    const variation = Math.sin(0.27 * x + 0.11 * z) * 0.72 + Math.sin(z * 0.53 - x * 0.32) * 0.31;
    y = lerp(y, summitY - 0.28 + variation * smoothstep(top, 2, 14), shoulder);
    // Taper the last flight into the opening in the summit terrace.
    const rim = stairHeight(z) - 0.48 + variation * smoothstep(side, 2.8, 11);
    const width = lerp(3, 31, smoothstep(z, -1829, -1790));
    if (z > -1836) {
      const s = 1 - smoothstep(step, 1, Math.min(width, Math.max(2.5, (-z - 1568) * 0.55)));
      y = lerp(y, rim, s);
    }
    return y;
  }

  // A denser patch under the climbing path shares its boundary vertices
  // with the broad 32 m grid. Beyond 2.8 km sample alternate rows and columns.

  const axis = (lo: number) => {
    const values: number[] = [];
    for (let i = 0; i < size; i++) {
      const n = lo + stride * i;
      if (Math.abs(n) < 2816 || i % 2 === 0) values.push(n);
    }
    return values;
  };
  const xs = axis(west),
    zs = axis(north);
  function grid(xList: number[], zList: number[], detail: boolean) {
    const vertices: number[] = [],
      indices: number[] = [];
    for (let j = 0; j < zList.length; j++)
      for (let i = 0; i < xList.length; i++) {
        const x = xList[i],
          z = zList[j];
        const k = vertices.length / 3;
        vertices.push(x, height(x, z), z);
        if (i === 0 || j === 0) continue;
        if (!detail && x > 800 && x <= 1088 && z > -1952 && z <= -1504) continue;
        const row = k - xList.length;
        if (
          Math.max(vertices[3 * k + 1], vertices[3 * k - 2], vertices[3 * row + 1], vertices[3 * row - 2]) <
          0.48
        )
          continue;
        indices.push(row - 1, k - 1, row, row, k - 1, k);
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  const geo = grid(xs, zs, false);
  const summit = grid(
    Array.from({ length: 145 }, (_, i) => 800 + 2 * i),
    Array.from({ length: 225 }, (_, i) => -1952 + 2 * i),
    true,
  );
  return { geo, summit, height };
}

// Give exposed wooded ridgelines an uneven, leafy silhouette. Interpolate
// both ends from the same height field to keep the roots below the surface.
export function ridgeForest(height: (x: number, z: number) => number, rng: () => number) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let z = -4416; z < 4580; z += 32)
    for (let x = -4864; x < 3500; x += 32) {
      const y = height(x, z);
      if (y < 28 || (x > 762 && x < 1130 && z > -1990 && z < -1480)) continue;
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
