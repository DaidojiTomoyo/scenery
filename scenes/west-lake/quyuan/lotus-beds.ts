import * as T from "three";
import { createLotusGeometry, type LotusMaterials, type LotusPlant } from "@/models/vegetation/lotus";
import { nextSeed } from "@/shared/random";
import { banks } from "./layout";

const tau = Math.PI * 2;

// Water gardens use the hall's local coordinates. Allow space for leaning stems,
// the wind displacement and the corners of each square stone landing.
const decks = [
  [-6, 6, -4, 4],
  [-24, -6, -1.2, 1.2],
  [-1.2, 1.2, 4, 40.2],
  [6, 16.2, -1.2, 1.2],
  [13.8, 16.2, 1.2, 12.2],
  [16.2, 23.2, 9.8, 12.2],
  [20.8, 23.2, 12.2, 40.2],
  [1.2, 20.8, 25.8, 28.2],
  [-7, 20.8, 37.8, 40.2],
  [-24, -7, 36.1, 41.2],
];

function nearDeck(x: number, z: number, r: number) {
  return decks.some(([l, h, n, s]) => x > l - r && x < h + r && z > n - r && z < s + r);
}

function openWater(x: number, z: number, r: number) {
  if (x + r > 28.3 || x - r < -11.6 || z + r > 45 || z - r < -9.6) return false;
  if (nearDeck(x, z, r)) return false;
  if (banks.some(([cx, cz, w, d]) => ((x - cx) / (w + r + 0.35)) ** 2 + ((z - cz) / (d + r + 0.35)) ** 2 < 1))
    return false;
  // The arch and its reflection should still read as one open ellipse.
  return Math.abs(z - 14) > 2.18 || Math.abs(x) > 5.7;
}

// Nearby clumps share a level of detail. Leave irregular gaps through the
// centres of the pools so the gallery and hall can be seen in reflection.
type Bed = [cx: number, cz: number, rx: number, rz: number, leaves: number, cultivar: number];
const beds: Bed[][] = [
  [
    [-4.7, 6.5, 3.75, 2.7, 77, 2],
    [-7.1, 10.7, 4.1, 2.4, 63, 0],
    [-2.9, 10.9, 1.54, 1.76, 19, 1],
  ],
  [
    [4.5, 6.8, 3.2, 2.7, 80, 1],
    [10.6, 4.5, 3.05, 3.5, 61, 0],
  ],
  [
    [12.6, 10.9, 3.4, 3.1, 56, 2],
    [6.1, 11, 3.8, 1.7, 44, 1],
  ],
  [
    [-6.9, 17.9, 4.7, 3.35, 87, 1],
    [-3.2, 22.8, 2.3, 4.2, 82, 0],
  ],
  [
    [4.2, 22.8, 3.26, 3.45, 99, 1],
    [4.6, 17.7, 3.1, 1.9, 45, 2],
  ],
  [[10.9, 23.4, 4.5, 2.8, 75, 2]],
  [
    [18.5, 18.5, 3.8, 4.7, 122, 1],
    [18.55, 24.1, 2.2, 1.9, 31, 0],
  ],
  [[25.2, 19.7, 2.8, 5, 85, 0]],
  [
    [5.5, 30.7, 4.2, 2.45, 67, 0],
    [4, 35.7, 3.3, 2.2, 52, 2],
  ],
  [
    [14.5, 35.3, 5.4, 2.9, 92, 1],
    [18, 30.5, 3.6, 1.96, 44, 0],
  ],
  [[25.2, 34.3, 2.6, 4.6, 61, 2]],
  [[9.2, 42.8, 5.9, 1.9, 54, 0]],
  [
    [0, -6.5, 5.86, 2.4, 69, 0],
    [-7.9, -4.1, 2.6, 3.15, 42, 1],
  ],
];

function growBed([cx, cz, rx, rz, count, variety]: Bed, compact: boolean) {
  let seed = Math.floor((cx + 50) * 32611 + cz * 5317);
  const rand = () => (seed = nextSeed(seed)) / 4294967296;
  const phase = tau * rand();
  const plants: LotusPlant[] = [];
  const leaves = Math.round(count * (compact ? 0.63 : 1));
  const flowers = Math.ceil(leaves / 7.6);

  for (let i = 0; i < (leaves + flowers) * 14 && plants.length < leaves + flowers; i++) {
    const angle = rand() * tau,
      radius = Math.sqrt(rand());
    const d = radius * (0.95 + 0.15 * Math.sin(3 * angle + phase) + 0.12 * Math.sin(5 * angle - phase));
    const x = cx + d * rx * Math.cos(angle),
      z = cz + d * rz * Math.sin(angle);
    const leaf = plants.length >= flowers;
    const r = leaf ? 0.23 + 0.27 * rand() * (1.16 - radius * 0.35) : 0.27;
    if (!openWater(x, z, r * 1.2 + 0.14)) continue;
    const y = !leaf
      ? 0.74 + rand() * 0.47
      : rand() < 0.19 + radius * 0.26
        ? 0.022 + rand() * 0.026
        : 0.24 + (1 - radius) * 0.22 + rand() * 0.54;
    const tooClose = plants.some((p) => {
      const ds = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (p.type !== "leaf")
        return leaf ? ds < 0.036 || (y > p.y - 0.22 && ds < (0.14 + r) ** 2) : ds < 0.77 ** 2;
      return ds < 0.069 || (Math.abs(p.y - y) < 0.3 && ds < (0.81 * (r + p.r)) ** 2);
    });
    if (tooClose) continue;
    const type = leaf
      ? "leaf"
      : plants.length % 11 === 7
        ? "pod"
        : plants.length % 4 === 1
          ? "bud"
          : "flower";
    const cultivar = rand() < 0.81 ? variety : Math.floor(rand() * 3);
    const detailed = nearDeck(x, z, leaf ? 1.65 : 2.02);
    plants.push({ x, y, z, r, type, cultivar, seed, detailed });
  }
  return plants;
}

export function createPondLotus(materials: LotusMaterials, compact: boolean): T.Group {
  const all: LotusPlant[] = [];
  const near = new T.Group();
  for (const cluster of beds) {
    const plants = cluster.flatMap((bed) => growBed(bed, compact));
    all.push(...plants);
    const lod = new T.LOD();
    for (const p of plants) {
      lod.position.x += p.x;
      lod.position.z += p.z;
    }
    lod.position.divideScalar(plants.length);
    for (const level of [0, 1] as const) {
      const { geo } = createLotusGeometry({ plants, level });
      const mesh = new T.Mesh(geo, materials.plants);
      // Keep vertex coordinates in pond space for the shared wind shader, but
      // measure camera distance from the actual centre of this bed.
      mesh.position.copy(lod.position).negate();
      mesh.castShadow = !compact && !level;
      mesh.receiveShadow = true;
      lod.addLevel(mesh, level ? (compact ? 8.8 : 11.5) : 0, 0.12);
    }
    near.add(lod);
  }
  const { geo, shadow } = createLotusGeometry({ plants: all, level: 2 });
  near.add(new T.Mesh(shadow, materials.shadow));
  const far = new T.Mesh(geo, materials.plants);
  const pond = new T.LOD();
  pond.position.set(8, 0, 17);
  near.position.copy(pond.position).negate();
  far.position.copy(pond.position).negate();
  pond.addLevel(near, 0);
  pond.addLevel(far, compact ? 44 : 56, 0.11);
  pond.addLevel(new T.Group(), 155, 0.1);
  return new T.Group().add(pond);
}
