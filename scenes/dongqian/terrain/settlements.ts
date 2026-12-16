import { Joinery, point } from "@/models/joinery";
import { randomSource } from "@/shared/random";
import { isWater } from "./coast";

// WorldCover's built-up class identifies the inhabited bank sections.
// The individual houses and windows within each section are procedural.
export function settlements(night: { value: number }) {
  const buildings = new Joinery(night);
  const rng = randomSource(4825);
  return {
    cluster(x: number, z: number, dx: number, dz: number) {
      if (rng() < 0.24) return false;
      const width = 4.2 + 2.7 * rng(),
        depth = 3 + 1.4 * rng();
      const storeys = rng() < 0.8 ? 2 : 3;
      const high = 0.55 + storeys * 3.15;
      const wall = [0xe9e2ce, 0xcabda7, 0xe1e0d4][Math.floor(rng() * 3)];
      const roof = [0x465054, 0x343437, 0x4b4742][Math.floor(rng() * 3)];
      const p = (s: number, y: number, t: number) => point(x + dx * s - dz * t, y, z + dz * s + dx * t);
      const left = p(-width, 0, depth),
        right = p(width, 0, depth);
      if (isWater(left.x, left.z) || isWater(right.x, right.z)) return false;
      for (const sign of [-1, 1]) {
        const u = sign * width,
          v = sign * depth;
        buildings.face(p(-u, 0, v), p(u, 0, v), p(u, high, v), p(-u, high, v), wall, 0, "stone");
        buildings.face(p(u, 0, v), p(u, 0, -v), p(u, high, -v), p(u, high, v), wall, 0, "stone");
        const joint = p(u, high, v);
        buildings.face(joint, p(u, high, -v), p(u, high + 1.7, 0), joint, wall, 0, "stone");
        const eave = sign * (width + 0.48);
        buildings.face(
          p(eave, high + 1.8, 0),
          p(-eave, high + 1.8, 0),
          p(-eave, high - 0.19, v * 1.18),
          p(eave, high - 0.19, v * 1.18),
          roof,
          0,
          "tile",
        );
      }
      const front = (s: number, y: number) => p(s, y, depth + 0.055);
      for (let floor = 0; floor < storeys; floor++) {
        for (const s of [-width * 0.68, 0, width * 0.68]) {
          const y = 1.18 + 3.15 * floor;
          const lit = rng() < 0.42 ? 0.45 + 0.75 * rng() : 0;
          buildings.face(
            front(s - 0.87, y),
            front(s + 0.87, y),
            front(s + 0.87, y + 1.61),
            front(s - 0.87, y + 1.61),
            0x3b332b,
            lit,
          );
        }
      }
      return true;
    },
    mesh() {
      const mesh = buildings.mesh();
      mesh.castShadow = false;
      return mesh;
    },
  };
}
