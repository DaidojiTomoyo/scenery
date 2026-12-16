import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { treeBeds } from "@/models/vegetation/botany";
import { villageAngle, village as origin } from "../config/layout";
import { lakeside } from "./lakeside";
import type { ShoreMaterials } from "../shore";
import { houses } from "./houses";
import { gardens, gate, quay, shore } from "./layout";
import { waterfront } from "./waterfront";

export function createHanling(
  materials: ShoreMaterials,
  sky: Environment["uniforms"],
  mobile: boolean,
  sprig?: T.Texture,
) {
  const { night } = sky;
  const village = new T.Group();
  const street = houses(night);
  village.add(waterfront(night, street.lamps), street.group);

  const bed = treeBeds(village, mobile, sprig);
  for (const { side, z, scale } of gardens)
    bed(shore(side, z) - side * 0.96, quay, z, scale, 8202 + z * 13, true, side === 1 ? -1 : 1);
  for (const s of [-1, 1]) bed(gate.x + s * 10.5, quay, gate.z + 0.65, 0.56, 623 + s, true);
  for (const [x, z, s] of [
    [-46.5, 19, 1.12],
    [-46.5, 35, 1.04],
    [19.5, 58.3, 0.88],
    [-28.5, 77, 1.15],
    [-32, 141, 1.15],
    [-80, 63, 1.03],
    [-53, 93, 1.13],
  ]) {
    bed(x, quay, z, s, Math.floor(8202 + z * 13), true, x < 0 ? 1 : -1);
  }

  village.rotation.y = villageAngle;
  village.position.set(origin[0], 0, origin[1]);
  return lakeside(materials, sky, mobile, sprig).add(village);
}
