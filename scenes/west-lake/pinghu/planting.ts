import type * as T from "three";
import { treeBeds } from "@/models/vegetation/botany";

export function addBotany(parent: T.Group, compact: boolean): void {
  const bed = treeBeds(parent, compact);
  bed(628.65, 0.69, -1183.5, 0.98, 767, false);
  bed(649.5, 0.69, -1183.6, 0.93, 582, false, 1);
  bed(617.2, 0.48, -1202, 1.19, 512, true);
  bed(628.4, 0.48, -1216.2, 0.93, 226, true);
  bed(637.2, 0.48, -1206.7, 0.86, 247, true);
  bed(646.9, 0.48, -1209.2, 1.04, 335, true, 1);
  if (!compact) bed(654.8, 0.48, -1220, 1.32, 221, true, 1);
}
