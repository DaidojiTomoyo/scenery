import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { turf } from "@/models/materials/ground";
import { bankStone } from "@/models/materials/stone";
import { Grove } from "@/models/vegetation/grove";
import { randomSource } from "@/shared/random";
import { villageLocal, type Point } from "../config/layout";
import { nearApproach, greenway } from "../hanling/approach";
import { segment } from "../config/survey";
import { byPath } from "../config/harbour";
import { shoreline } from "../shore";
import { coast, developed, islets, isWater } from "./coast";
import { settlements } from "./settlements";

// The two abutments and the south shore have their own walking surfaces.
// Reserve space for them when planting from the shared shoreline.
function protectedSite(x: number, z: number, radius: number) {
  if (z > 2800) {
    // Reserve the actual peninsula, the arts centre and the marina sightlines.
    if (x > -1920 - radius && x < -1195 + radius && z > 3040) {
      if (x < -1778 && z > 3162 - radius && z < 3322 + radius) return true;
      if (x > -1840 && z > 3110 && z < 3265) return true;
      if (x > -1554 - radius && z > 3300 - radius && z < 3383 + radius) return true;
      if (byPath(x, z, 4 + radius)) return true;
    }
    if (x > -1220 - radius && x < -115 + radius && nearApproach(x, z, radius + 2)) return true;
    const [u, v] = villageLocal(x, z);
    if (u > -23 - radius && u < 75 + radius && v > -96 - radius && v < radius) return true;
    return u > -88 - radius && u < 52 + radius && v > -radius && v < 156 + radius;
  }
  return Math.min(Math.hypot(x + 1074, z + 566), Math.hypot(x - 254, z - 165)) < 40 + radius;
}

const level = 0.44;
const banks = [coast, ...islets];

function grass() {
  const outline = new T.Shape([
    new T.Vector2(-8250, -8250),
    new T.Vector2(8250, -8250),
    new T.Vector2(8250, 8250),
    new T.Vector2(-8250, 8250),
  ]);
  const planar = (ring: Point[]) => ring.map(([x, z]) => new T.Vector2(x, -z));
  outline.holes.push(new T.Path(planar(coast)));
  const shapes = [outline, ...islets.map((ring) => new T.Shape(planar(ring)))];
  const land = turf();
  land.map!.wrapS = T.RepeatWrapping;
  land.map!.repeat.set(0.45, 0.225);
  land.vertexColors = false;
  const ground = new T.Mesh(new T.ShapeGeometry(shapes), land);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = level;
  ground.receiveShadow = true;
  return ground;
}

// A continuous low stone bank closes the gap under the turf. Its lower half
// flares into the lake and darkens below the high-water mark.
function embankment() {
  const rng = randomSource(803);
  const positions: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  for (const ring of banks) {
    let distance = 0;
    for (let i = 1; i < ring.length; i++) {
      const [x, z] = ring[i - 1];
      const [a, b] = ring[i];
      const dx = a - x,
        dz = b - z;
      const length = Math.hypot(dx, dz);
      const count = Math.ceil(length / 6);
      const end = i === ring.length - 1 ? count + 1 : count;
      for (let j = 0; j < end; j++) {
        const t = j / count;
        const u = x + dx * t,
          v = z + dz * t;
        const flare = j === 0 || j === count ? 0 : (0.9 + 2.4 * rng()) / length;
        const k = positions.length / 3;
        positions.push(u, level, v, u - dz * flare, -0.6, v + dx * flare);
        const s = (distance + t * length) * 0.45;
        uv.push(s, 1, s, 0);
        colors.push(0.73, 0.75, 0.62, 0.1, 0.13, 0.07);
        if (i > 1 || j > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
      distance += length;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = bankStone(rng);
  material.map!.wrapS = T.MirroredRepeatWrapping;
  material.side = T.DoubleSide;
  const wall = new T.Mesh(geometry, material);
  wall.receiveShadow = true;
  return wall;
}

// Resample by distance along the shore. A detailed cove should not receive
// many times more trees than a straight section of the same length.
function bankSamples(ring: Point[]) {
  const samples: { x: number; z: number; houses: boolean }[] = [];
  let offset = 4;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1],
      [c, d] = ring[i];
    const length = Math.hypot(c - a, d - b);
    for (; offset < length; offset += 9) {
      const t = offset / length;
      samples.push({
        x: a + (c - a) * t,
        z: b + (d - b) * t,
        houses: ring === coast && developed.has(i - 1),
      });
    }
    offset -= length;
  }
  return samples;
}

export function createBanks(environment: Environment, height: (x: number, z: number) => number) {
  const group = new T.Group();
  const rng = randomSource(703);
  const trees = new Grove(height);
  const edge = shoreline(group, 871);
  const villages = settlements(environment.uniforms.night);
  for (const ring of banks) {
    const samples = bankSamples(ring);
    const n = samples.length;
    for (let i = 0; i < n; i += 2) {
      const { x: u, z: v, houses } = samples[i];
      const a = samples[(i + n - 1) % n],
        b = samples[(i + 1) % n];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 1) continue;
      const dx = (b.x - a.x) / length,
        dz = (b.z - a.z) / length;
      // Both the mainland and the island rings have land on this side.
      if (!protectedSite(u, v, 16)) {
        const setback = ring === coast ? 13 + 9 * rng() : 6 + 3 * rng();
        const x = u + dz * setback,
          z = v - dx * setback;
        if (!isWater(x, z) && !protectedSite(x, z, 13)) {
          const built = houses && villages.cluster(x, z, dx, dz);
          const h = 5 + 10 * rng();
          if (!built) trees.add(x, -1.6, z, h * 1.33, h, 0xc8e4bd, rng() < 0.23);
        }
        if (rng() < 0.71 && !isWater(u + 5 * dz, v - 5 * dx)) {
          const size = 2.3 + 5 * rng();
          trees.add(u + 5 * dz, -0.8, v - 5 * dx, size * 1.72, size, 0xcbe7a7);
        }
      }
      if (!protectedSite(u, v, 64)) continue;
      for (let k = -7; k <= 7; k += 2) {
        const x = u + dx * k,
          z = v + dz * k;
        if (!protectedSite(x, z, 1.5)) edge.add(x, z, Math.atan2(dx, dz));
      }
    }
    if (ring !== coast) continue;
    for (const distance of [35, 71]) {
      const w = distance === 35 ? 35 : 52;

      for (let i = 0; i <= n; i++) {
        const sample = samples[i % n];
        const a = samples[(i + n - 3) % n],
          b = samples[(i + 3) % n];
        const s = i * 9;
        const t = distance + 3 * Math.sin(s * 0.15);
        const length = Math.max(1, Math.hypot(b.x - a.x, b.z - a.z));
        const x = sample.x + ((b.z - a.z) * t) / length;
        const z = sample.z - ((b.x - a.x) * t) / length;
        if (isWater(x, z) || protectedSite(x, z, 8)) continue;
        // On an irregular bank continuous strips end abruptly at paths and
        // inlets. Root each overlapping crown in its own patch of hillside.
        const ground = Math.max(level, height(x, z));
        const top = w * (0.38 + 0.09 * Math.sin(0.056 * x + 0.024 * z) + 0.12 * rng());
        trees.add(x, ground - 2, z, top * 1.18, top + 2, 0xcbe1bd, rng() < 0.28, true);
      }
    }
  }
  // Leave windows onto the water between loose groups of low shrubs.
  let d = 2;
  for (let i = 1; i < greenway.length; i++) {
    const { a, length, ux, uz } = segment(greenway[i - 1], greenway[i]);
    for (; d < length; d += 2.1 + rng() * 2.9) {
      const r = 3.6 + rng() * 1.5;
      const x = a[0] + ux * d + uz * r,
        z = a[1] + uz * d - ux * r;
      if (Math.cos(x * 0.11) < -0.28 || isWater(x, z) || nearApproach(x, z, 1.4)) continue;
      const h = 0.95 + rng() * 0.83;
      trees.add(x, 0.14, z, h * 1.8, h, 0xdddb83);
    }
    d -= length;
  }
  edge.finish();
  group.add(grass(), embankment(), trees.mesh(environment.trees), villages.mesh());
  return group;
}
