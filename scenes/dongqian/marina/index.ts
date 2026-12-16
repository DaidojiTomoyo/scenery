import * as T from "three";
import { Joinery, point, between, lift } from "@/models/joinery";
import { treeBeds } from "@/models/vegetation/botany";
import { randomSource } from "@/shared/random";
import type { ShoreMaterials } from "../shore";
import { lawn } from "./grass";
import { createHarbour } from "./harbour";
import {
  lighthouse,
  byPath,
  cycleway,
  pathWidth,
  links,
  extraDocks,
  bayBridge,
  bridgeWidth,
  bridgeLevel,
  road,
  roadWidth,
} from "../config/harbour";
import { onHill } from "../config/riyue";
import { isWater } from "../terrain/coast";
import { level, segment } from "../config/survey";
import { cyclePath, greenway, nearApproach } from "../hanling/approach";
import { path } from "../config/routes";
import { pave, Surface } from "../paving";
import { beacon } from "./beacon";
import { solitaryTree } from "./solitary-tree";
import { createArtCenter } from "./art-center";
import { createLakeBridge } from "./lake-bridge";

// Both shore platforms use the mapped contours. Leave the three landings
// at the back of the inlet and the boat side of the short quay unobstructed.
function platforms(mat: ShoreMaterials) {
  const planks = new Surface(),
    frame = new Joinery();
  for (const [j, ring] of extraDocks.entries()) {
    const start = planks.positions.length / 3;
    const points = ring.map(([x, z]) => new T.Vector2(x, z));
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(points, []))
      planks.index.push(start + a, start + c, start + b);
    for (const [i, [x, z]] of ring.entries()) {
      const [u, v] = ring[(i + 1) % ring.length];
      planks.positions.push(x, level, z);
      planks.uv.push(x / 3.3, z / 1.65);
      const a = point(x, level, z),
        b = point(u, level, v);
      frame.face(a, b, lift(b, -0.34), lift(a, -0.34), 0x735e44);
      const n = Math.ceil(a.distanceTo(b) / 2.45);
      const railing = j === 1 && ![10, 18, 24].includes(i);
      for (let k = 0; k < n; k++) {
        const p = between(a, b, k / n),
          q = between(a, b, (k + 1) / n);
        if (k % 2 === 0) frame.pole(lift(p, -1.37), lift(p, -0.2), 0.134, 0x54564f);
        if (!railing) continue;
        frame.pole(p, lift(p, 0.99), 0.051, 0x4b4940);
        frame.beam(lift(p, 0.99), lift(q, 0.99), 0.1, 0x886043);
        for (const h of [0.21, 0.44, 0.67]) frame.beam(lift(p, h), lift(q, h), 0.022, 0xb5b7ad);
      }
    }
  }
  return new T.Group().add(planks.mesh(mat.planks), frame.mesh());
}

export function createMarina(
  mat: ShoreMaterials,
  night: { value: number },
  sprig: T.Texture | undefined,
  mobile: boolean,
) {
  const site = new T.Group();
  const lamp = beacon(night);
  lamp.position.set(lighthouse[0], 0, lighthouse[1]);
  lamp.rotation.y = -2.36;
  site.add(
    lamp,
    createHarbour(mat),
    lawn(mat, mobile),
    solitaryTree(mobile, sprig, night),
    createArtCenter(night, mat.grass),
    createLakeBridge(night),
    platforms(mat),
  );
  pave(site, mat, [
    path(cycleway, pathWidth, "road"),
    cyclePath,
    path(road, roadWidth, "road"),
    { ...path(bayBridge, bridgeWidth, "road"), profile: bridgeLevel },
    ...links.map((line) => path(line, pathWidth)),
  ]);
  const line = treeBeds(site, mobile, sprig);
  const rand = randomSource(551);
  for (const [x, z] of [
    [-1852, 3176],
    [-1836, 3192],
    [-1817, 3209],
    [-1804, 3216],
    [-1797, 3243],
    [-1796, 3251],
    [-1791, 3290],
    [-1795, 3303],
    [-1803, 3309],
    [-1821, 3313],
  ]) {
    if (!byPath(x, z, 4.6)) line(x, 0.43, z, 0.68 + rand() * 0.43, 926 + z, true, -1, false);
  }
  for (let i = 1; i < cycleway.length - 3; i += 3) {
    const [x, z] = cycleway[i],
      [a, b] = cycleway[i + 1];
    const scale = (5.48 + rand() * 1.26) / Math.hypot(a - x, b - z);
    const u = x + (b - z) * scale,
      v = z - (a - x) * scale;
    if (!byPath(u, v, 4.9) && !onHill(u, v) && !isWater(u, v)) {
      const tree = line(u, 0.44, v, 0.78 + rand() * 0.39, 189 + i, true, -1, false);
      tree.rotation.y = Math.atan2(a - x, b - z);
    }
  }
  // Distance along the survey line controls planting density. The bank
  // narrows to just a few metres in places, so test the waterside verge
  // before choosing which side of the path can take a tree.
  let distance = 15;
  const lights = new Joinery(night, (_, color) => (color === 0xffe1a8 ? 1.9 : 0));
  for (let i = 1; i < greenway.length; i++) {
    const { a, ux, uz, length } = segment(greenway[i - 1], greenway[i]);
    for (; distance < length; distance += 28 + rand() * 13) {
      const x = a[0] + ux * distance,
        z = a[1] + uz * distance;
      if (x > -525) continue;
      const r = 5.2 + rand() * 2.4;
      const lake = rand() < 0.35 && !isWater(x + uz * (r + 1), z - ux * (r + 1));
      const depth = lake ? r : -r;
      const u = x + uz * depth,
        v = z - ux * depth;
      if (!nearApproach(u, v, 2) && !isWater(u, v)) {
        const tree = line(u, 0.44, v, 0.84 + 0.5 * rand(), Math.round(distance + x + 3204), true, 1, false);
        tree.rotation.y = Math.atan2(ux, uz);
      }
      const base = point(x - uz * 2.38, 0.41, z + ux * 2.38);
      if (nearApproach(base.x, base.z, 0.25) || isWater(base.x, base.z)) continue;
      lights.turn(base, 8, 0x43453f, [0, 0.132], [0.18, 0.132], [0.25, 0.079], [1.01, 0.079]);
      lights.pole(lift(base, 1.01), lift(base, 1.19), 0.072, 0xffe1a8);
      lights.pole(lift(base, 1.19), lift(base, 1.235), 0.102, 0x393d36);
    }
    distance -= length;
  }
  site.add(lights.mesh());
  return site;
}
