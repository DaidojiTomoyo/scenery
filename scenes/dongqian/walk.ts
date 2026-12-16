import { launchAtMarina, onMarina, slopeHeight, marinaLandings, blockedHarbour } from "./config/harbour";
import {
  approachLevel,
  approachSections,
  belvedere,
  blockedAtHanling,
  boarding,
  ferryLaunch,
  museumLaunch,
  onApproach,
} from "./hanling/approach";
import * as hanling from "./hanling/layout";
import { isWater } from "./terrain/coast";
import { villageWorld, villageLocal, villageAngle, type Point } from "./config/layout";
import {
  along,
  bearing,
  docks,
  onDock,
  distance2,
  gate,
  insideRing,
  islandsEdges,
  level,
  pool,
  statue,
  steps,
  ways,
  westPier,
} from "./config/survey";
import { blockedAtYuebo } from "./config/yuebo";
import {
  within,
  deckBed,
  prayerTree,
  bridgeSections,
  nearestPath,
  onCourt,
  onRoute,
  roadLevel,
  sections,
} from "./config/routes";

export function surfaceHeight(x: number, z: number) {
  if (z > 2500) {
    if (x < -1216) return slopeHeight(x, z);
    const [u, v] = villageLocal(x, z);
    if (u > -89 && v > 0) return hanling.surfaceHeight(u, v);
    return approachLevel(x, z);
  }
  const [u, v] = pool.local(x, z);
  if (Math.abs(u - steps.u) <= steps.half && v < steps.v && v > steps.v - steps.tread * steps.count) {
    return level - Math.ceil((steps.v - v) / steps.tread) * steps.riser;
  }
  const [gx, gz] = gate.local(x, z);
  if (Math.abs(gx) < 2 && Math.abs(gz) < 8.5) return level + 0.12;
  for (const s of bridgeSections)
    if (distance2(s, x, z) < (s.route.width / 2 + 0.1) ** 2) return roadLevel(s, along(s, x, z));
  return level;
}

export function canWalk(x: number, z: number) {
  if (z > 2500) {
    if (x < -1214 && onMarina(x, z)) return true;
    if (x > -300 && hanling.canWalk(...villageLocal(x, z))) return true;
    return onApproach(x, z);
  }
  const [u, v] = pool.local(x, z);
  if (
    Math.abs(u - steps.u) < steps.half - 0.32 &&
    v > steps.v - steps.tread * steps.count + 0.3 &&
    v < steps.v + 1
  )
    return true;
  if (blockedAtYuebo(x, z) || within(deckBed, x, z, 0.24) || within(prayerTree, x, z, 0.24)) return false;
  return onCourt(x, z, -0.34) || onRoute(x, z, -0.39) || onDock(x, z, 0.34);
}

export function canSail(x: number, z: number) {
  if (!isWater(x, z, 7)) return false;
  if (z > 2500) {
    if (blockedHarbour(x, z) || blockedAtHanling(x, z)) return false;
    const [u, v] = villageLocal(x, z);
    if (u > -95 && u < 59 && v > -7 && v < 163) return false;
  }
  if (x < -1110 || x > 310 || z < -615 || z > 226) return true;
  if (islandsEdges.some((ring) => insideRing(ring, x, z, 7))) return false;
  const [u, v] = pool.local(x, z);
  if (u > -28 && u < 32 && v > -38 && v < 44) return false;
  if (docks.some((ring) => insideRing(ring, x, z, 6))) return false;
  return !onRoute(x, z, 6) && !onCourt(x, z, 6);
}

export function launch(x: number, z: number, yaw: number) {
  if (z > 2500) {
    if (x < -1216) return launchAtMarina(x, z);
    if (x > -545 && x < -430)
      return { x: ferryLaunch[0], z: ferryLaunch[1], yaw: bearing(ferryLaunch, boarding) };
    if (x > -305) {
      const [u, v] = villageLocal(x, z);
      const [a, b] = u > -23 && v < -1 ? museumLaunch : villageWorld(-36, -36);
      return { x: a, z: b, yaw: Math.PI + villageAngle };
    }
  }
  const [u, v] = pool.local(x, z);
  if (Math.abs(u) < 33 && v < 50) {
    const [a, b] = pool.world(-36, -6);
    if (canSail(a, b)) return { x: a, z: b, yaw: bearing([a, b], statue) };
  }
  // Search the actual coves from the current bank, alternating left/right
  // around the viewing direction. The enclosed Guanyin pool is not navigable.
  for (let r = 10; r <= 240; r += 3)
    for (let i = 0; i < 24; i++) {
      const a = yaw + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 12;
      const px = x - r * Math.sin(a),
        pz = z - r * Math.cos(a);
      if (canSail(px, pz)) return { x: px, z: pz, yaw: a };
    }
  return null;
}

export function land(x: number, z: number): Point {
  const stops: Point[] = [
    villageWorld(-15, 3),
    boarding,
    belvedere,
    ...marinaLandings,
    westPier,
    ways[1195613303][3],
  ];
  for (const ring of docks)
    for (const s of ring) {
      const d = along(s, x, z);
      for (const r of [-0.45, 0.45]) {
        const a = s.a[0] + s.ux * d - s.uz * r,
          b = s.a[1] + s.uz * d + s.ux * r;
        if (onDock(a, b, 0.34)) stops.push([a, b]);
      }
    }
  for (const s of z > 2500 ? approachSections : sections) {
    const t = along(s, x, z);
    stops.push([s.a[0] + s.ux * t, s.a[1] + s.uz * t]);
  }
  const distance = ([a, b]: Point) => (x - a) ** 2 + (z - b) ** 2;
  return stops.reduce((a, b) => (distance(b) < distance(a) && canWalk(...b) ? b : a));
}

export function advance(position: { x: number; z: number }, dx: number, dz: number, sailing: boolean) {
  const { x, z } = position;
  const pass = sailing ? canSail : canWalk;
  if (pass(x + dx, z + dz)) {
    position.x += dx;
    position.z += dz;
    return;
  }
  if (!sailing) {
    // Project a blocked step onto the actual path tangent rather than an
    // axis-aligned grid. The same rule follows angled roads and quay edges.
    const s = nearestPath(x, z, z < 2500 ? sections : approachSections);
    const ux = s?.ux ?? Math.cos(villageAngle),
      uz = s?.uz ?? -Math.sin(villageAngle);
    const limit = dx * ux + dz * uz;
    if (s && Math.abs(limit) > 1e-6 && pass(x + ux * limit, z + uz * limit)) {
      position.x += ux * limit;
      position.z += uz * limit;
      return;
    }
    if (z > 2500 && x >= -900) {
      const n = dz * ux - dx * uz;
      if (pass(x + ux * limit, z + uz * limit)) {
        position.x += ux * limit;
        position.z += uz * limit;
      }
      if (pass(position.x - uz * n, position.z + ux * n)) {
        position.x -= uz * n;
        position.z += ux * n;
      }
      return;
    }
  }
  if (pass(x + dx, z)) position.x += dx;
  if (pass(position.x, z + dz)) position.z += dz;
}
