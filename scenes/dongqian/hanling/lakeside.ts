import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { Joinery, between, lift, point } from "@/models/joinery";
import { treeBeds } from "@/models/vegetation/botany";
import { asphalt } from "../causeway/asphalt";
import { edges, pave, Surface } from "../paving";
import { type ShoreMaterials } from "../shore";
import { path } from "../config/routes";
import { level } from "../config/survey";
import { villageAngle, villageWorld } from "../config/layout";
import { createWharf } from "./wharf";
import { museumSite } from "./museum";
import {
  approachLevel,
  parapets,
  quayLinks,
  sidewalks,
  roadWidth,
  squareLevel,
  streetDeck,
} from "./approach";

type Night = { value: number };

function bridge(m: Joinery) {
  for (const { a, ux, uz, length } of parapets) {
    const edge = (t: number, y: number) => point(a[0] + ux * t, squareLevel + y, a[1] + uz * t);
    const n = 18;
    for (let j = 0; j < n; j++) {
      const p = (j * length) / n,
        q = ((j + 1) * length) / n;
      const top = (d: number) => edge(d, 1.08);
      m.beam(edge(p, 0.085), edge(q, 0.085), 0.24, 0x939189);
      m.beam(top(p), top(q), 0.135, 0x88887f);
      m.beam(edge(p, 0.29), edge(q, 0.29), 0.086, 0x858376);
      for (let k = 1; k <= 7; k++) {
        const t = T.MathUtils.lerp(p, q, k / 8);
        m.beam(edge(t, 0.31), edge(t, 1.03), 0.048, 0x55544b);
      }
      m.face(edge(p, 0), edge(q, 0), edge(q, -0.49), edge(p, -0.49), 0x837768, 0, "stone");
      for (const t of j === n - 1 ? [p, q] : [p]) {
        const big = j % 3 === 0 || t === length;
        m.beam(edge(t, 0.05), edge(t, big ? 1.23 : 1.12), big ? 0.263 : 0.147, 0xaaa99d);
        if (big) {
          m.beam(edge(t, 1.2), edge(t, 1.31), 0.312, 0x868677);
          m.beam(edge(t, 1.31), edge(t, 1.42), 0.214, 0xc4beaa);
        }
      }
    }
  }
  for (const u of [-9, 0, 9]) {
    const center = villageWorld(u, -8 - 0.19 * u);
    const base = point(center[0], -0.6, center[1]);
    const normal = new T.Vector3(Math.sin(villageAngle + 0.19), 0, Math.cos(villageAngle + 0.19));
    for (const r of [-5.8, 0, 5.8]) {
      const p = base.clone().addScaledVector(normal, r);
      m.turn(p, 10, 0x736e62, [0, 0.71], [0.74, 0.64], [1, 0.93], [1.2, 0.93]);
    }
  }
}

// Shared raised deck. The roadway and the margins follow identical mitres,
// including the long gentle grade between the small jetty and the old gate.
function road(root: T.Group, materials: ShoreMaterials, night: Night) {
  const m = new Joinery(night);
  const stone = new Surface(),
    tar = new Surface();
  const rows = edges(streetDeck);
  for (const [i, { left, right, distance }] of rows.entries()) {
    const center = between(left, right, 0.5);
    left.y = right.y = approachLevel(center.x, center.z);
    const at = (f: number, h = 0) => lift(between(left, right, 0.5 + f / streetDeck.width), h);
    const half = roadWidth / 2;
    for (const [j, s] of [stone, tar].entries()) {
      const width = j ? half : streetDeck.width / 2;
      const k = s.positions.length / 3;
      s.positions.push(...at(-width, j * 0.018).toArray(), ...at(width, j * 0.018).toArray());
      s.uv.push(0, distance / (j ? 3.6 : 7.2), j ? 1 : width / 1.8, distance / (j ? 3.6 : 7.2));
      if (i) s.index.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    if (!i) continue;
    const prev = rows[i - 1];
    for (const name of ["left", "right"] as const) {
      const a = prev[name],
        b = rows[i][name];
      m.face(a, b, lift(b, -0.52), lift(a, -0.52), 0x868375, 0, "stone");
      m.beam(lift(a, -0.093), lift(b, -0.093), 0.195, 0xaeaa9e);
    }
    const p = lift(between(prev.left, prev.right, 0.5), 0.029),
      q = at(0, 0.029);
    const len = p.distanceTo(q);
    const stripe = (t: number, u: number, v: number, w: number, color: number) => {
      const spot = (r: number, f: number) =>
        between(p, q, r / len).addScaledVector(right.clone().sub(left).normalize(), f);
      m.face(spot(t, v), spot(u, v), spot(u, w), spot(t, w), color, 0, "stone");
    };
    const crosswalk = i === 4 || i === 5;
    for (let d = 0; d < len; d += 6) {
      if (crosswalk && (i === 4 ? d > len - 9 : d < 8 || d > len - 14)) continue;
      stripe(d, Math.min(len, d + 3), -0.073, 0.073, 0xe6bc58);
    }
    if (crosswalk)
      for (let v = -3.68; v < 3.6; v += 0.83) {
        const d = i === 4 ? len - 5 : len - 10;
        stripe(d, d + 3.45, v, v + 0.45, 0xe2ded5);
      }
  }
  bridge(m);
  root.add(stone.mesh(materials.stone), tar.mesh(asphalt()), m.mesh());
}

export function lakeside(
  materials: ShoreMaterials,
  sky: Environment["uniforms"],
  mobile: boolean,
  sprig?: T.Texture,
) {
  const { night } = sky;
  const root = new T.Group();
  pave(root, materials, [
    ...quayLinks.map((link, i) => path(link.points.slice(0, i === 3 ? 2 : link.points.length), link.width)),
    ...sidewalks.map((link, i) => ({ ...link, profile: () => squareLevel - 0.01 - i * 0.006 })),
  ]);
  road(root, materials, night);
  root.add(museumSite(materials, sky, mobile, sprig), createWharf(night, materials.planks));
  const bed = treeBeds(root, mobile, sprig);
  for (const [i, [x, z]] of [
    [-502, 3232],
    [-482, 3217],
    [-463, 3212],
    [-445, 3220],
    [-371, 3139],
    [-333, 3084],
    [-306, 3054],
    [-275, 3007],
  ].entries()) {
    bed(x, level - 0.23, z, 0.82 + (i % 4) * 0.135, 3211 + i * 13, true, i % 2 ? -1 : 1, false);
  }
  return root;
}
