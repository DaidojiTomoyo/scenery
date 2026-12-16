import {
  bearing,
  islands,
  obstacles,
  plazas,
  pointInPolygon,
  segmentProject,
  shoreDeckY,
  walkPaths,
  water,
  type Point,
} from "./config/layout";

function hitObstacle(x: number, z: number, margin = 0.65) {
  for (const o of obstacles) {
    if (Math.abs(x - o.x) < o.rx + margin && Math.abs(z - o.z) < o.rz + margin) return true;
  }
  return false;
}

function pathMatch(x: number, z: number) {
  let bestHeight: number | null = null;
  let bestDist2 = Infinity;

  for (const plaza of plazas) {
    const nx = (x - plaza.x) / plaza.rx;
    const nz = (z - plaza.z) / plaza.rz;
    if (nx * nx + nz * nz <= 1) {
      return { walkable: true, y: plaza.y };
    }
  }

  for (const path of walkPaths) {
    const half = path.width / 2;
    const half2 = half * half;
    let totalLen = 0;
    const segLens: number[] = [];
    for (let i = 1; i < path.points.length; i++) {
      const l = Math.hypot(path.points[i][0] - path.points[i - 1][0], path.points[i][1] - path.points[i - 1][1]);
      segLens.push(l);
      totalLen += l;
    }
    let acc = 0;
    for (let i = 1; i < path.points.length; i++) {
      const { t, d2 } = segmentProject(x, z, path.points[i - 1], path.points[i]);
      if (d2 <= half2 && d2 < bestDist2) {
        bestDist2 = d2;
        const frac = totalLen > 0 ? (acc + t * segLens[i - 1]) / totalLen : 0;
        bestHeight = path.heightAt ? path.heightAt(frac) : shoreDeckY;
      }
      acc += segLens[i - 1];
    }
  }
  return bestHeight !== null ? { walkable: true, y: bestHeight } : { walkable: false, y: shoreDeckY };
}

export function canWalk(x: number, z: number) {
  if (hitObstacle(x, z)) return false;
  return pathMatch(x, z).walkable;
}

export function surfaceHeight(x: number, z: number) {
  const m = pathMatch(x, z);
  return m.y;
}

const navigableLakes = [water.kunmingNorth, water.kunmingSouth];
const blockedIslands = [islands.zhichun, islands.zhichunWest, ...islands.westCauseway];

export function canSail(x: number, z: number) {
  if (hitObstacle(x, z, 5.5)) return false;
  if (!navigableLakes.some((poly) => pointInPolygon(x, z, poly))) return false;
  if (blockedIslands.some((poly) => pointInPolygon(x, z, poly))) return false;
  // Keep boats outside immediate shoreline embankment (8 m buffer)
  for (const path of walkPaths) {
    if (path.kind === "stair") continue;
    const buf2 = (path.width / 2 + 6.0) ** 2;
    for (let i = 1; i < path.points.length; i++) {
      if (segmentProject(x, z, path.points[i - 1], path.points[i]).d2 < buf2) return false;
    }
  }
  return true;
}

export function advance(position: { x: number; z: number }, dx: number, dz: number, sailing: boolean) {
  const check = sailing ? canSail : canWalk;
  const nx = position.x + dx;
  const nz = position.z + dz;
  if (check(nx, nz)) {
    position.x = nx;
    position.z = nz;
    return;
  }
  // Smooth wall-sliding along each axis
  if (check(nx, position.z)) {
    position.x = nx;
  } else if (check(position.x, nz)) {
    position.z = nz;
  }
}

// Curated boat launch/landing points along Kunming Lake shore
const landings: { shore: Point; water: Point }[] = [
  { shore: [446.5, -400.0], water: [414, -412] }, // 知春亭西北侧水面
  { shore: [8.5, -478.0], water: [10, -450] }, // 云辉玉宇排云门码头
  { shore: [-352.0, -521.0], water: [-340, -482] }, // 石舫前水面
  { shore: [208.94, -569.16], water: [205, -530] }, // 长廊中段码头
  { shore: [488.0, -110.0], water: [450, -110] }, // 东堤水面
  { shore: [452.0, 220.0], water: [415, 220] }, // 东堤南段
];

export function launch(x: number, z: number, yaw: number) {
  // Prefer stepping out into nearby open Kunming Lake water; fallback to nearest lakeside dock
  for (const dist of [24, 38, 56, 80]) {
    for (const offset of [0, 0.5, -0.5, 1.1, -1.1, Math.PI, Math.PI * 0.5, -Math.PI * 0.5]) {
      const a = yaw + offset;
      const wx = x - Math.sin(a) * dist;
      const wz = z - Math.cos(a) * dist;
      if (canSail(wx, wz)) {
        return { x: wx, z: wz, yaw: bearing([wx, wz], [0, -150]) };
      }
    }
  }
  let best = landings[0];
  let bestD2 = Infinity;
  for (const dock of landings) {
    const d2 = (x - dock.shore[0]) ** 2 + (z - dock.shore[1]) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = dock;
    }
  }
  return { x: best.water[0], z: best.water[1], yaw: bearing(best.water, [0, -150]) };
}

export function land(x: number, z: number): [number, number] {
  let best = landings[0].shore;
  let bestD2 = Infinity;
  for (const dock of landings) {
    const d2 = (x - dock.shore[0]) ** 2 + (z - dock.shore[1]) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = dock.shore;
    }
  }
  return [best[0], best[1]];
}
