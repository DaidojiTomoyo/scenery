import * as T from "three";
import { Surface, pave } from "../paving";
import { Joinery, point } from "@/models/joinery";
import { courts, onCourt, onRoute, routes } from "../config/routes";
import { waterline } from "../config/yuebo";
import { perimeter, docks, islands, islandsEdges, level } from "../config/survey";
import { shoreline, slab, type ShoreMaterials } from "../shore";

function banks(root: T.Group, materials: ShoreMaterials) {
  const ground = new Surface();
  const walls = new Joinery();
  const top = level - 0.05;
  for (const [i, ring] of islands.entries()) {
    const start = ground.positions.length / 3;
    const outline = ring.map(([x, z]) => new T.Vector2(x, z));
    const hole = i === 1 ? waterline : [];
    for (const [x, z] of [...ring, ...hole]) {
      ground.positions.push(x, top, z);
      ground.uv.push(x / 2.6, z / 5.2);
    }
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(
      outline,
      hole.length ? [hole.map(([x, z]) => new T.Vector2(x, z))] : [],
    )) {
      ground.index.push(start + a, start + c, start + b);
    }
    const edge = shoreline(root, 421 + i);
    const outer = islandsEdges[i];
    for (const [j, { a, b, length, ux, uz }] of outer.concat(perimeter(hole)).entries()) {
      const bottom = ([x, z]: number[]) => point(x, -0.65, z);
      const upper = ([x, z]: number[]) => point(x, top, z);
      walls.face(bottom(a), bottom(b), upper(b), upper(a), 0x77786f, 0, "stone");
      if (j >= outer.length) continue;
      for (let d = 0; d < length; d += 1.45) {
        const x = a[0] + ux * d,
          z = a[1] + uz * d;
        if (!onRoute(x, z, 0.8) && !onCourt(x, z, 0.7)) edge.add(x, z, Math.atan2(-uz, ux));
      }
    }
    edge.finish();
  }
  const decking = new Surface();
  for (const ring of docks) {
    const start = decking.positions.length / 3;
    const contour = ring.map(({ a: [x, z] }) => new T.Vector2(x, z));
    for (const {
      a: [x, z],
      b: [u, v],
      length,
      ux,
      uz,
    } of ring) {
      const top = level - 0.005;
      decking.positions.push(x, top, z);
      decking.uv.push((x * 0.81 + z * 0.586) / 2, (z * 0.81 - x * 0.586) / 4);
      walls.face(point(x, top, z), point(u, top, v), point(u, 0.36, v), point(x, 0.36, z), 0x66513c);
      for (let t = 0; t < length; t += 4.5) {
        const base = point(x + ux * t, -0.5, z + uz * t);
        walls.pole(base, base.clone().setY(0.4), 0.136, 0x615241);
      }
    }
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(contour, [])) {
      decking.index.push(start + a, start + c, start + b);
    }
  }
  root.add(ground.mesh(materials.grass), decking.mesh(materials.planks), walls.mesh());
}

export function layGround(root: T.Group, materials: ShoreMaterials) {
  banks(root, materials);
  pave(root, materials, routes);
  for (const [i, p] of courts.entries()) {
    const [x, z] = p.frame.world(p.u, p.v);
    const mesh = slab(root, materials.stone, x, z, p.width, p.depth, level - 0.002 * (i + 1), 1.1);
    mesh.rotation.y = p.frame.angle;
  }
}
