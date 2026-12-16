import { onRidge, ridgeHeight, foot } from "./baoshi/ridge";
import { archRise, onQuyuan, pondLandings, pondObstruction, pondWalk, quX, quZ } from "./quyuan/layout";
import { courtHeight, courtWalk, onCourt, decks } from "./pinghu/court";
import { canEnterGarden } from "./sudi/layout";
import { bridgeHeight } from "@/models/architecture/bridge-profile";
import {
  brokenBridge,
  coast,
  inside,
  islands,
  startZ,
  stoneTowers,
  suBridges,
  trails,
  type Point,
} from "./config/geography";

// Land and water share the centre lines used to construct the actual meshes.
const segments = trails.flatMap(({ points, width, kind }) =>
  points.slice(1).map(([bx, bz], i) => {
    const [ax, az] = points[i];
    const dx = bx - ax,
      dz = bz - az;
    return {
      ax,
      az,
      dx,
      dz,
      inv: 1 / (dx * dx + dz * dz),
      half: width * 0.5,
      kind,
      end: i === points.length - 2,
    };
  }),
);
type Segment = (typeof segments)[number];

function along(s: Segment, x: number, z: number) {
  return ((x - s.ax) * s.dx + (z - s.az) * s.dz) * s.inv;
}
function fraction(s: Segment, x: number, z: number) {
  return Math.max(0, Math.min(1, along(s, x, z)));
}
function distanceSquared(s: Segment, x: number, z: number) {
  const t = fraction(s, x, z);
  return (s.ax + s.dx * t - x) ** 2 + (s.az + s.dz * t - z) ** 2;
}
function onBridge(x: number, z: number) {
  if (Math.abs(z - brokenBridge[1]) <= 2.13 && Math.abs(x - brokenBridge[0]) <= 15) return true;
  return Math.abs(x) <= 2.13 && suBridges.some((b) => Math.abs(z - b) <= 15);
}

export function surfaceHeight(x: number, z: number) {
  if (Math.abs(x - quX) < 1.2 && Math.abs(z - quZ - 14) <= 7) return 0.65 + archRise(z - quZ);
  if (onRidge(x, z)) return ridgeHeight(x, z);
  if (onCourt(x, z)) return courtHeight(x, z);
  if (Math.abs(z - brokenBridge[1]) < 3) return bridgeHeight(x - brokenBridge[0]);
  if (Math.abs(x) < 3) for (const b of suBridges) if (Math.abs(z - b) < 15) return bridgeHeight(z - b);
  return 0.65;
}

export function canWalk(x: number, z: number) {
  if (onQuyuan(x, z) && pondWalk(x - quX, z - quZ)) return true;
  if (onRidge(x, z)) return true;
  if (onCourt(x, z)) return courtWalk(x, z);
  if (onBridge(x, z)) return true;
  const local = startZ - z;
  if (local >= 47.4 && local <= 73 && canEnterGarden(-x, local)) return true;
  if (local >= -84 && local < 47.4) {
    if (Math.abs(x) <= 2.33 && Math.abs(local + 29) >= 15) return true;
    if (x > 2 && x < 18 && Math.abs(local - 20) < 0.86) return true;
    if (Math.abs(x - 18) < 2.59 && Math.abs(local - 20) < 2.14 - Math.abs(x - 18) * 0.54) return true;
  }
  return segments.some((s) => {
    if (distanceSquared(s, x, z) >= (s.half - 0.35) ** 2) return false;
    // Preserve rounded joins, but do not extend the last timber deck into the lake.
    if (s.kind === "pier" && s.end && along(s, x, z) > 1) return false;
    if ((s.kind === "bai" || s.kind === "su") && (along(s, x, z) < 0 || along(s, x, z) > 1)) return false;
    return true;
  });
}

export function canSail(x: number, z: number) {
  if (pondObstruction(x - quX, z - quZ)) return false;
  if (x > 614 && x < 664 && z > -1192 && z < -1137) return false;
  if (!inside(coast, x, z) || islands.some((ring) => inside(ring, x, z))) return false;
  if (Math.abs(x) < 9 && z >= 810 && z <= 982) return false;
  if (Math.hypot(x, z - 830) < 19 || Math.hypot(x - 12, z - 870) < 15) return false;
  if (Math.abs(z - brokenBridge[1]) < 9 && Math.abs(x - brokenBridge[0]) < 17) return false;
  if (Math.abs(x) < 9 && suBridges.some((b) => Math.abs(z - b) < 17)) return false;
  if (stoneTowers.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 5 ** 2)) return false;
  return !segments.some((s) => distanceSquared(s, x, z) < (s.half + (s.kind === "pier" ? 5 : 8)) ** 2);
}

// Choose open water near the visitor, favouring the direction they are looking.
export function launch(x: number, z: number, yaw: number) {
  if (onQuyuan(x, z)) {
    // Start outside the low bridges, looking across the gallery to the hall.
    return { x: quX + 26, z: quZ + 56, yaw: Math.atan2(18, 38) };
  }
  // From the hill use the water at the foot of the trail, as if choosing a
  // nearby landing from the map. There is no launch up on the stone steps.
  if (onRidge(x, z)) {
    x = foot[0];
    z = foot[1];
    yaw = Math.PI;
  }
  for (let r = 8; r <= 240; r += 4)
    for (let i = 0; i < 24; i++) {
      const a = yaw + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 12;
      const px = x - r * Math.sin(a),
        pz = z - r * Math.cos(a);
      if (canSail(px, pz)) return { x: px, z: pz, yaw: a };
    }
  return null;
}
export function land(x: number, z: number): Point {
  const spots: Point[] = [...pondLandings, [0, Math.min(974, Math.max(844, z))], [18, 870], [0, 835]];
  for (const [l, r, n, s] of decks)
    spots.push([Math.max(l + 1, Math.min(x, r - 1)), Math.max(n + 1, Math.min(z, s - 1))]);
  for (const s of segments) {
    const t = fraction(s, x, z);
    spots.push([s.ax + t * s.dx, s.az + t * s.dz]);
  }
  for (const b of suBridges) spots.push([0, b]);
  spots.push(brokenBridge);
  let min = Infinity,
    best = spots[0];
  for (const p of spots) {
    const d = (x - p[0]) ** 2 + (z - p[1]) ** 2;
    if (d < min && canWalk(...p)) {
      min = d;
      best = p;
    }
  }
  return best;
}

// Move along a free axis when a diagonal step hits a boundary. The two
// narrower bridge entrances guide an approaching walker onto the deck.
export function advance(position: { x: number; z: number }, dx: number, dz: number, sailing: boolean) {
  const { x, z } = position;
  const pass = sailing ? canSail : canWalk;
  const onDeck = (offset: number) => Math.max(-2.1, Math.min(2.1, offset));
  if (pass(x + dx, z + dz)) {
    position.x += dx;
    position.z += dz;
  } else if (
    !sailing &&
    Math.abs(x) < 2.36 &&
    Math.abs(dz) > Math.abs(dx) &&
    suBridges.some((b) => Math.abs(z + dz - b) <= 15 && Math.abs(z - b) > 15)
  ) {
    position.x = onDeck(x + dx);
    position.z += dz;
  } else if (
    !sailing &&
    Math.abs(z - brokenBridge[1]) < 3 &&
    Math.abs(dx) > Math.abs(dz) &&
    Math.abs(x + dx - brokenBridge[0]) <= 15 &&
    Math.abs(x - brokenBridge[0]) > 15
  ) {
    position.x += dx;
    position.z = brokenBridge[1] + onDeck(z + dz - brokenBridge[1]);
  } else {
    if (pass(x + dx, z)) position.x += dx;
    if (pass(position.x, z + dz)) position.z += dz;
  }
}
