import { createYuebo } from "./yuebo";
import { createGallery } from "./gallery";
import * as T from "three";
import { createPavilion } from "@/models/architecture/pavilion";
import { Grove } from "@/models/vegetation/grove";
import { treeBeds } from "@/models/vegetation/botany";
import { createWillow } from "@/models/vegetation/willow";
import { Joinery, lift, point } from "@/models/joinery";
import { randomSource } from "@/shared/random";
import {
  bearing,
  compounds,
  gate,
  insideRing,
  islandsEdges,
  pine,
  pool,
  perimeter,
  ways,
} from "../config/survey";
import { halls, plan, library, waterline } from "../config/yuebo";
import { gardens } from "../xiayu/garden";
import { deckBed, prayerTree, onCourt, onRoute, sections } from "../config/routes";
import type { Point } from "../config/layout";
import type { ShoreMaterials } from "../shore";
import { createBridges } from "./bridges";
import { layGround } from "./ground";
import { createCompounds } from "../xiayu/compounds";
import { waterfront } from "./waterfront";
import type { atmosphere } from "@/engine/environment/atmosphere";

function bollards(m: Joinery, x: number, z: number) {
  const post = point(x, 0.65, z);
  m.turn(post, 8, 0x594839, [0, 0.17], [0.1, 0.17], [0.15, 0.09], [0.65, 0.09], [0.67, 0.15], [0.71, 0.15]);
  m.turn(post, 8, 0xffcd87, [0.71, 0.136], [0.94, 0.136]);
  m.turn(post, 8, 0x3c3830, [0.94, 0.17], [1.0, 0.17], [1.1, 0]);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const p = point(x + a * 0.097, 0.7, z + b * 0.097);
      m.beam(lift(p, 0.64), lift(p, 0.92), 0.024, 0x43261a);
    }
}

export function causeway(
  materials: ShoreMaterials,
  weather: ReturnType<typeof atmosphere>,
  mobile: boolean,
  sprig: T.Texture | undefined,
  figure: T.Group,
) {
  const rand = randomSource(2776);
  const root = new T.Group();
  layGround(root, materials);
  root.add(createBridges(weather.night));
  const gallery = createGallery();
  gallery.add(createYuebo(weather.night));
  root.add(gallery);
  const islandDetail = new T.Group();
  root.add(islandDetail);
  const m = new Joinery(weather.night, (_p, hex) => (hex === 0xffcd87 ? 2.6 : 0));
  const willows = [createWillow(819), createWillow(609, 1)];
  const nearTrees: T.Object3D[] = [];
  const foliage = new Grove();
  const pineTrees = new Grove();
  const bed = treeBeds(islandDetail, mobile, sprig);

  // The main avenue is lined with upright broadleaf trees. Reuse three
  // detailed crowns near the visitor and keep the willows by the lake.
  const avenue = [78, 431, 1103].map((seed, i) => {
    const template = bed(0, 0, 0, 1, seed, true, i === 1 ? 1 : -1, false);
    template.removeFromParent();
    return template.levels[0].object;
  });
  function willow(x: number, z: number, scale: number, rotation: number, height = 0.6) {
    const tree = willows[nearTrees.length % 2].clone();
    tree.rotation.y = rotation;
    tree.position.set(x, height, z);
    tree.scale.setScalar(scale);
    root.add(tree);
    nearTrees.push(tree);
  }
  gardens(m, foliage);
  const [tx, tz] = gate.world(prayerTree.u, prayerTree.v);
  bed(tx, 0.96, tz, 0.92, 231, true, -1, false).rotation.y = gate.angle;
  willow(...pool.world(deckBed.u, deckBed.v - 4.8), 0.97, pool.angle, 0.97);
  waterfront(islandDetail, materials, weather, figure);
  islandDetail.add(createCompounds(weather.night));
  const kiosk = createPavilion();
  const approach = ways[1195613303][26];
  kiosk.position.set(pine[0], 0.61, pine[1]);
  kiosk.rotation.y = bearing(approach, pine);
  root.add(kiosk);

  const walls = [perimeter(waterline), ...compounds.map(perimeter), ...halls.map((h) => perimeter(plan(h)))];
  function room(x: number, z: number, margin: number) {
    return (
      !onRoute(x, z, margin) &&
      !onCourt(x, z, margin) &&
      Math.hypot(x - pine[0], z - pine[1]) > 5 + margin &&
      islandsEdges.some((edges) => insideRing(edges, x, z)) &&
      !walls.some((edges) => insideRing(edges, x, z, margin))
    );
  }
  // Lift the crowns above eye level and build the forked trunks separately.
  // A single mesh holds the trunks along the entire embankment.
  const timber = new Joinery();
  const growth = randomSource(1817);
  function canopy(x: number, z: number, width: number, height: number, pine: boolean) {
    const fork = point(x + growth() * 0.54 - 0.27, 2.45 + growth() * 1.15, z + growth() * 0.4 - 0.2);
    const col = growth() < 0.6 ? 0x64543c : 0x4d4434;
    timber.pole(point(x, 0.53, z), fork, height * 0.024, col, 6, height * 0.016);
    for (const sign of [-1, 1]) {
      const tip = point(x + sign * width * 0.158, 3.7 + height * 0.17, z + sign * width * 0.094);
      timber.pole(fork, tip, height * 0.016, col, 5, 0.055);
    }
    pineTrees.add(x, fork.y - 0.94, z, width, height - 1.55, pine ? 0xb0c3b0 : 0xc5d2a3, pine);
  }
  for (const s of sections) {
    if (s.route.surface !== "road" || s.route.bridge) continue;
    for (const sign of [-1, 1]) {
      for (let d = 6 + rand() * 5; d < s.length; d += 11 + rand() * 6) {
        const offset = sign * (4.45 + rand() * 0.67);
        const pos = (v: number): Point => [s.a[0] + s.ux * d - s.uz * v, s.a[1] + s.uz * d + s.ux * v];
        const [x, z] = pos(offset);
        if (!room(x, z, 1.2)) continue;
        const scale = 0.82 + rand() * 0.41;
        const copy = avenue[nearTrees.length % avenue.length].clone();
        copy.rotation.y = Math.atan2(s.ux, s.uz) + (growth() - 0.5) * 0.35;
        copy.position.set(x, 0.59, z);
        copy.scale.setScalar(scale * 0.91);
        root.add(copy);
        nearTrees.push(copy);
        canopy(x, z, 5.7 * scale, 8.1 * scale, false);
        for (let i = 0; i < 2; i++) {
          const along = rand() * 10 - 5;
          if (Math.abs(along) < 1) continue;
          foliage.add(
            x + s.ux * along,
            0.51,
            z + s.uz * along,
            2.06,
            0.63 + rand() * 0.31,
            0xc4d894,
            false,
            true,
          );
        }
        if (sign > 0) bollards(m, ...pos(3.18));
      }
    }
  }
  for (const side of [-1, 1] as const) {
    const [x, z] = gate.world(13.8 * side, 16);
    bed(x, 0.6, z, 1.24, 113 + side, false, -1);
    const [a, b] = gate.world(14 * side, 5);
    bed(a, 0.6, b, 1.46, 410 + side, true, side);
    const [u, v] = pine;
    bed(u + side * 6, 0.6, v - side * 6, 1.35, 221 + side, true, side);
  }
  for (const [u, v, scale] of [
    [-18, -28, 1.01],
    [20, -22, 0.93],
    [29, -9, 0.82],
    [-9, -9, 0.62],
  ]) {
    const [x, z] = library.world(u, v);
    bed(x, 0.59, z, scale, 531 + u, true);
  }
  for (const [u, v, scale] of [
    [25, 12, 1.33],
    [18, -8, 1.22],
    [-26, 39, 1.14],
    [16, 36, 1.24],
    [28, 24, 1.21],
  ]) {
    const [x, z] = pool.world(u, v);
    willow(x, z, scale, rand() * 6);
    bed(x, 0.6, z, scale * 0.58, 173 + v, true);
  }
  // Sample the actual island interiors, keeping trees out of the temple
  // buildings, the courts, the covered walkway and the paths between them.
  for (const [j, ring] of islandsEdges.entries()) {
    const xs = ring.map((s) => s.a[0]),
      zs = ring.map((s) => s.a[1]);
    const start = Math.min(...xs),
      end = Math.max(...xs),
      top = Math.min(...zs),
      bottom = Math.max(...zs);
    const step = j === 0 ? 8.6 : 6.6;
    for (let x = start; x < end; x += step)
      for (let z = top; z < bottom; z += step) {
        const a = x + rand() * step,
          b = z + rand() * step;
        if (!room(a, b, 2.9)) continue;
        const [gx, gz] = gate.local(a, b);
        if (Math.abs(gx) < 12 && gz > -24 && gz < 11) continue;
        canopy(a, b, 5.6 + rand() * 4.5, 7.8 + rand() * 6.7, rand() < 0.39);
        foliage.add(a, 0.54, b, 3 + rand() * 2.4, 1 + rand() * 1.52, 0xbacc8b, false, true);
      }
  }
  root.add(timber.mesh(), foliage.mesh(weather.hills.trees), pineTrees.mesh(weather.hills.trees), m.mesh());
  return {
    root,
    update(x: number, z: number) {
      gallery.visible = (x - gallery.position.x) ** 2 + (z - gallery.position.z) ** 2 < 1050 ** 2;
      islandDetail.visible = x * x + z * z < 880 ** 2;
      for (const tree of nearTrees) {
        tree.visible = (tree.position.x - x) ** 2 + (tree.position.z - z) ** 2 < (mobile ? 45 : 68) ** 2;
      }
    },
  };
}
