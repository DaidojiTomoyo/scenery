import { pierRail } from "../xiayu/garden";
import { moonBridge } from "../config/yuebo";
import * as T from "three";
import { Joinery, point, lift, between } from "@/models/joinery";
import { createLotusGeometry, createLotusMaterials } from "@/models/vegetation/lotus";
import type { atmosphere } from "@/engine/environment/atmosphere";
import { gardenPaths, westDeck } from "../config/routes";
import { level, pool, steps, statue, gate, gateCenter, pavilion } from "../config/survey";
import { slab, type ShoreMaterials } from "../shore";
import { createTemple, createWaterPavilion } from "../xiayu";
import { edges } from "../paving";

function railing(m: Joinery, a: T.Vector3, b: T.Vector3, low: boolean, white: boolean) {
  const count = Math.ceil(a.distanceTo(b) / 2.24);
  if (white) {
    for (let i = 0; i <= count; i++) {
      const p = between(a, b, i / count);
      m.beam(lift(p, -0.36), lift(p, 0.885), 0.19, 0xd7d5c9);
      m.turn(
        p,
        8,
        0xdddace,
        [0.87, 0.119],
        [0.93, 0.119],
        [0.96, 0.079],
        [1.04, 0.099],
        [1.106, 0.044],
        [1.127, 0],
      );
      if (!i) continue;
      const q = between(a, b, (i - 1) / count);
      const bar = (h: number, w: number, c: number) => m.beam(lift(p, h), lift(q, h), w, c);
      bar(0.13, 0.195, 0xcdcbbf);
      bar(0.39, 0.208, 0xd9d7c9);
      bar(0.756, 0.144, 0xe4e2d9);
      for (const t of [0.13, 0.5, 0.87]) {
        const leg = between(p, q, t);
        m.beam(lift(leg, 0.42), lift(leg, 0.735), 0.118, 0xdad6c8);
      }
    }
    return;
  }
  const cap = low ? 0.46 : 1.03;
  for (let i = 0; i <= count; i++) {
    const p = between(a, b, i / count);
    if (!(i % 2)) m.pole(lift(p, -1.35), lift(p, -0.24), 0.184, 0x625e51, 8);
    m.beam(lift(p, -0.31), lift(p, cap), 0.187, 0x928774);
    m.beam(lift(p, cap - 0.09), lift(p, cap - 0.04), 0.221, 0xbcb7a5);
    m.beam(lift(p, cap), lift(p, cap + 0.04), 0.157, 0xaca18d);
    if (!i) continue;
    const prev = between(a, b, (i - 1) / count);
    m.beam(lift(prev, 0.095), lift(p, 0.095), 0.15, 0x77786f);
    m.beam(lift(prev, cap - 0.15), lift(p, cap - 0.15), 0.115, 0xbcb7a5);
    if (low) continue;
    const left = between(prev, p, 0.055),
      right = between(prev, p, 0.945);
    m.beam(lift(left, 0.55), lift(right, 0.55), 0.15, 0x928774);
    m.face(lift(left, 0.155), lift(right, 0.155), lift(right, 0.52), lift(left, 0.52), 0x77786f, 0, "stone");
    for (const t of [0.16, 0.5, 0.84]) {
      const leg = between(prev, p, t);
      m.beam(lift(leg, 0.55), lift(leg, 0.89), 0.085, 0x928774);
    }
  }
}

export function waterfront(
  group: T.Group,
  materials: ShoreMaterials,
  weather: ReturnType<typeof atmosphere>,
  figure: T.Group,
) {
  const stone = new Joinery();
  const temple = createTemple(weather.night);
  temple.position.set(gateCenter[0], level, gateCenter[1]);
  temple.rotation.y = gate.angle;
  const hall = createWaterPavilion(weather.night);
  hall.position.set(pavilion[0], level, pavilion[1]);
  hall.rotation.y = pool.angle;
  for (const u of [-4.5, -1.5, 1.5, 4.5])
    for (const v of [-2.78, 2.78]) {
      const [x, z] = pool.world(u - 2.2, v - 31);
      stone.pole(point(x, -0.64, z), point(x, 0.42, z), 0.214, 0x655f54);
    }
  const court = new T.Group();
  court.position.set(statue[0], 0, statue[1]);
  court.rotation.y = pool.angle;
  court.add(figure);
  group.add(court, hall, temple);

  for (const route of gardenPaths) {
    if (route.surface !== "pier") continue;
    const pairs = edges(route);
    for (let i = 1; i < pairs.length; i++) {
      for (const side of ["left", "right"] as const) {
        const a = pairs[i - 1],
          b = pairs[i];
        const edge = (p: typeof a) =>
          between(p[side], p[side === "left" ? "right" : "left"], 0.16 / route.width);
        const start = edge(a),
          end = edge(b);
        if (route === westDeck && side === "left") {
          pierRail(stone, start, end);
          continue;
        }
        const white = route.points === moonBridge;
        if (white && i === 1) start.lerp(end, 1.6 / start.distanceTo(end));
        railing(stone, start, end, route === westDeck, white);
      }
    }
  }
  const { u, v, half, count, tread, riser } = steps;
  for (let i = 0; i < count; i++) {
    slab(court, materials.stone, u, v - (i + 0.5) * tread, half * 2, tread, level - (i + 1) * riser, 0.8);
  }
  for (const sign of [-1, 1]) {
    const [x, z] = pool.world(u + sign * half, v + 0.35);
    stone.turn(
      point(x, level, z),
      8,
      0xbcb7a5,
      [0, 0.24],
      [0.09, 0.24],
      [0.2, 0.132],
      [0.68, 0.127],
      [0.74, 0.19],
      [0.83, 0.145],
      [0.9, 0],
    );
  }
  group.add(stone.mesh());
  const mats = createLotusMaterials(weather.clock, weather.lotus);
  for (const [cx, cz] of [
    [-11, 32],
    [20, 19],
    [-26, 31],
  ]) {
    const { geo, shadow } = createLotusGeometry({
      cx,
      cz,
      extent: 2.75,
      bankX: cx + 3,
      count: 37,
      flowers: 6,
    });
    const leaves = new T.Mesh(geo, mats.plants);
    leaves.castShadow = leaves.receiveShadow = true;
    court.add(leaves, new T.Mesh(shadow, mats.shadow));
  }
}
