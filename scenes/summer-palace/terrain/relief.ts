import * as T from "three";
import { assetUrl } from "@/shared/assets";
import { islands, pointInPolygon, walkPaths, water, plazas, segmentProject, shoreDeckY } from "../config/layout";
import { grid, readGrid } from "./grid";

const { width, depth, dx, dz } = grid;
const midX = (width - 1) / 2;
const midZ = (depth - 1) / 2;

export async function loadGrid(signal: AbortSignal) {
  try {
    const response = await fetch(assetUrl("/summer-palace/terrain.bin"), { signal });
    if (!response.ok) throw Error(String(response.status));
    return readGrid(await response.arrayBuffer());
  } catch (error) {
    signal.throwIfAborted();
    console.warn("颐和园高程暂不可用，显示简化山体", error);
    return null;
  }
}

// Graceful fallback topography preserving Longevity Hill, Jade Spring Hill, and Western Hills
// if terrain.bin is temporarily unreachable.
function fallback(x: number, z: number) {
  const longevity = 60 * Math.exp(-(((x + 5) / 240) ** 2 + ((z + 690) / 140) ** 2));
  const jadeSpring = 98 * Math.exp(-(((x + 2180) / 260) ** 2 + ((z + 92) / 260) ** 2));
  const western = x < -2600 ? 240 * T.MathUtils.smoothstep(-x, 2600, 5600) : 0;
  return longevity + jadeSpring + western;
}

const waterRings = [water.kunmingNorth, water.kunmingSouth, water.westLake, water.farmingCove];
const islandRings = [islands.zhichun, islands.zhichunWest, ...islands.westCauseway];

function depressNearWalk(x: number, z: number, raw: number) {
  // Keep DEM vertices cleanly below our architectural granite paths/terraces so terrain never clips pavement.
  for (const plaza of plazas) {
    const nx = (x - plaza.x) / (plaza.rx + 8);
    const nz = (z - plaza.z) / (plaza.rz + 8);
    if (nx * nx + nz * nz < 1) {
      return Math.min(raw, plaza.y - 0.38);
    }
  }
  for (const path of walkPaths) {
    if (path.kind === "stair") continue;
    const margin = path.kind === "corridor" ? path.width / 2 + 7.2 : path.width / 2 + 5;
    const m2 = margin * margin;
    for (let i = 1; i < path.points.length; i++) {
      const { d2 } = segmentProject(x, z, path.points[i - 1], path.points[i]);
      if (d2 < m2) return Math.min(raw, shoreDeckY - 0.35);
    }
  }
  return raw;
}

export function buildRelief(data: Int16Array | null) {
  const sampleRaw = (x: number, z: number) => {
    if (!data) return fallback(x, z);
    const u = T.MathUtils.clamp(x / dx + midX, 0, width - 1);
    const v = T.MathUtils.clamp(z / dz + midZ, 0, depth - 1);
    const i = Math.min(width - 2, Math.floor(u));
    const j = Math.min(depth - 2, Math.floor(v));
    const fx = u - i,
      fz = v - j;
    const k = j * width + i;
    const top = data[k] * (1 - fx) + data[k + 1] * fx;
    const bottom = data[k + width] * (1 - fx) + data[k + width + 1] * fx;
    return (top * (1 - fz) + bottom * fz) * 0.1;
  };

  const height = (x: number, z: number) => {
    const onIsland = islandRings.some((r) => pointInPolygon(x, z, r));
    if (onIsland) return 0.9;
    const inWater = waterRings.some((r) => pointInPolygon(x, z, r));
    if (inWater) return -2.2;
    return depressNearWalk(x, z, Math.max(-2.0, sampleRaw(x, z)));
  };

  // Non-overlapping tiled DEM patches with highest density (~6.5m) across Longevity Hill front slope
  const patches: T.BufferGeometry[] = [];
  function patch(x0: number, x1: number, z0: number, z1: number, cols: number, rows: number) {
    const geom = new T.PlaneGeometry(x1 - x0, z1 - z0, cols, rows);
    geom.rotateX(-Math.PI / 2);
    geom.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const pos = geom.attributes.position as T.BufferAttribute;
    let peak = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = height(pos.getX(i), pos.getZ(i));
      pos.setY(i, y);
      if (y > peak) peak = y;
    }
    if (peak <= -0.4) {
      geom.dispose();
      return;
    }
    geom.computeVertexNormals();
    patches.push(geom);
  }

  // Longevity Hill front slope & north promenade (high resolution ~6.5m)
  patch(-480, 560, -860, -450, 148, 66);
  // Back Hill (后山) & northern park perimeter
  patch(-480, 560, -1350, -860, 72, 48);
  // Southern Kunming Lake basin & islands
  patch(-480, 560, -450, 1350, 64, 96);
  // West & East inner park flanks
  patch(-1300, -480, -1350, 1350, 56, 120);
  patch(560, 900, -1350, 1350, 32, 120);
  // Jade Spring Hill & Western Hills (west borrowed scenery)
  patch(-6000, -1300, -4500, 3500, 112, 142);
  // Far north hills (Baiwangshan & Fragrant Hills north ridge)
  patch(-6000, 3500, -7500, -1350, 120, 90);
  // Distant east & south gentle ground horizon
  patch(900, 4800, -1350, 3500, 48, 64);
  patch(-1300, 4800, 1350, 5200, 64, 44);

  return { patches, height, sampleRaw };
}
