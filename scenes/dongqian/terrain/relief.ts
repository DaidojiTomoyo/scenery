import * as T from "three";
import { assetUrl } from "@/shared/assets";
import { grid, readGrid } from "./grid";

const { width, depth, dx, dz } = grid;
const midX = (width - 1) / 2,
  midZ = (depth - 1) / 2;

export async function loadGrid(signal: AbortSignal) {
  try {
    const response = await fetch(assetUrl("/dongqian/terrain.bin"), { signal });
    if (!response.ok) throw Error(String(response.status));
    return readGrid(await response.arrayBuffer());
  } catch (error) {
    signal.throwIfAborted();
    console.warn("东钱湖高程不可用，显示简化远山", error);
    return null;
  }
}

// Keep distant hills behind the lake even if the local grid fails to load.
function fallback(x: number, z: number) {
  const d = Math.hypot(x, z);
  if (d < 3800) return 0;
  const a = Math.atan2(x, z);
  const h = 226 + 107 * Math.cos(a * 3) + 76 * Math.sin(a * 8) + 39 * Math.cos(a * 19);
  return h * Math.exp(-(((d - 4850) / 645) ** 2)) * T.MathUtils.smoothstep(d, 3800, 4420);
}

// The native spacing is retained throughout the lake. Using the same
// non-uniform axes in neighbouring tiles keeps the distant ridges watertight.
function axis(count: number, step: number) {
  const values: number[] = [];
  for (let k = 0; k < count; k++) {
    const offset = Math.abs(k - (count - 1) / 2);
    const distance = offset * step;
    const stride = distance <= 3700 ? 1 : distance <= 4600 ? 2 : 8;
    if (offset % stride === 0) values.push(k);
  }
  return values;
}

export function buildRelief(data: Int16Array | null) {
  const field = new Float32Array(width * depth);
  for (let j = 0; j < depth; j++) {
    for (let i = 0; i < width; i++) {
      const k = j * width + i;
      const y = data ? data[k] / 10 : fallback((i - midX) * dx, (j - midZ) * dz);
      field[k] = y > 0 ? y : -0.75;
    }
  }
  const xs = axis(width, dx),
    zs = axis(depth, dz);
  const n = xs.length;
  const vertices = new Float32Array(3 * n * zs.length);
  // Let the normal and reflected cameras cull offscreen terrain separately.
  // All sixteen patches share positions and normals along their boundaries.
  const sections = Array.from({ length: 16 }, () => ({
    faces: [] as number[],
    bounds: new T.Box3(),
  }));
  const band = (coord: number) => (coord <= -2560 ? 0 : coord <= 0 ? 1 : coord <= 2560 ? 2 : 3);
  const corner = new T.Vector3();
  for (let j = 0; j < zs.length; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      vertices[3 * k] = (xs[i] - midX) * dx;
      vertices[3 * k + 1] = field[zs[j] * width + xs[i]];
      vertices[3 * k + 2] = (zs[j] - midZ) * dz;
      if (!i || !j) continue;
      const r = k - n;
      if (
        Math.max(vertices[3 * k + 1], vertices[3 * r + 1], vertices[3 * k - 2], vertices[3 * r - 2]) <= 0.44
      )
        continue;
      const { faces, bounds } = sections[4 * band(vertices[3 * k + 2]) + band(vertices[3 * k])];
      faces.push(r - 1, k - 1, r, r, k - 1, k);
      for (const v of [r - 1, r, k - 1, k]) bounds.expandByPoint(corner.fromArray(vertices, 3 * v));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(vertices, 3));
  geometry.setIndex(sections.flatMap((section) => section.faces));
  geometry.computeVertexNormals();
  const patches = sections
    .filter(({ faces }) => faces.length)
    .map(({ faces, bounds }) => {
      const patch = new T.BufferGeometry();
      patch.setAttribute("position", geometry.attributes.position);
      patch.setAttribute("normal", geometry.attributes.normal);
      patch.setIndex(faces);
      patch.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
      return patch;
    });

  // The forest is confined to the full-resolution interior of the grid.
  function height(x: number, z: number) {
    const u = x / dx + midX,
      v = z / dz + midZ;
    const i = Math.floor(u),
      j = Math.floor(v);
    const k = j * width + i;
    const { lerp } = T.MathUtils;
    const a = lerp(field[k], field[k + 1], u - i);
    const b = lerp(field[k + width], field[k + width + 1], u - i);
    return lerp(a, b, v - j);
  }
  return { patches, height };
}
