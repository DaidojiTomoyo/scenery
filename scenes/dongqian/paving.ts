import * as T from "three";
import { asphalt } from "./causeway/asphalt";
import { Joinery, point } from "@/models/joinery";
import { deckHeight, level, segment } from "./config/survey";
import type { Route } from "./config/routes";
import type { ShoreMaterials } from "./shore";

export class Surface {
  positions: number[] = [];
  uv: number[] = [];
  index: number[] = [];

  mesh(material: T.Material) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}

// Both edges share a mitre at every survey vertex. Piers use the same
// cross-sections to place rails and supports without blocking any corners.
export function edges({ points, width, bridge, surface }: Route) {
  const half = width / 2;
  const spans = points.slice(1).map((p, i) => segment(points[i], p));
  let distance = 0;
  const pairs = [];
  for (let i = 0; i < points.length; i++) {
    const before = spans[i - 1] ?? spans[0],
      after = spans[i] ?? before;
    const div = Math.max(0.55, 1 + before.ux * after.ux + before.uz * after.uz);
    const nx = (before.uz + after.uz) / div,
      nz = -(before.ux + after.ux) / div;
    const n = bridge && i ? Math.ceil(before.length / 0.45) : 1;
    for (let j = 1; j <= n; j++) {
      const x = points[i][0] - before.dx * (1 - j / n);
      const z = points[i][1] - before.dz * (1 - j / n);
      if (i) distance += before.length / n;
      const y = bridge ? deckHeight(bridge, distance) : level - (surface === "walk" ? 0.009 : 0);
      const side = (r: number) => point(x + nx * r, y, z + nz * r);
      pairs.push({ left: side(half), right: side(-half), distance });
    }
  }
  return pairs;
}

export function pave(
  root: T.Group,
  materials: ShoreMaterials,
  routes: (Route & { profile?: (distance: number) => number })[],
) {
  const road = new Surface(),
    paths = new Surface();
  const walls = new Joinery();
  for (const route of routes) {
    if (route.surface === "hall") continue;
    const surface = route.surface === "road" ? road : paths;
    const sections = edges(route);
    for (const [i, { left, right, distance }] of sections.entries()) {
      if (route.profile) left.y = right.y = route.profile(distance);
      const k = surface.positions.length / 3;
      surface.positions.push(...left.toArray(), ...right.toArray());
      const u = surface === road ? 1 : route.width / 3.6;
      const v = distance / (surface === road ? 3.6 : 7.2);
      surface.uv.push(0, v, u, v);
      if (i === 0) continue;
      surface.index.push(k - 2, k - 1, k, k, k - 1, k + 1);
      if (route.bridge || route.profile) continue;
      for (const side of ["left", "right"] as const) {
        const a = sections[i - 1][side],
          b = sections[i][side];
        const base = route.surface === "pier" ? 0.32 : -0.3;
        walls.face(a, b, b.clone().setY(base), a.clone().setY(base), 0x928774, 0, "stone");
      }
    }
  }
  if (road.index.length) root.add(road.mesh(asphalt()));
  root.add(paths.mesh(materials.stone), walls.mesh());
}
