import * as T from "three";
import { animateBoatman } from "@/models/characters/boatman";
import { createBoat } from "@/models/vehicles/boat";
import { startZ } from "./config/geography";

export function lakeBoats(scene: T.Scene, wake: T.Vector4, night: { value: number }) {
  const boat = createBoat(true, night);
  const routes = [
    [16, 914, Math.PI - 0.11],
    [63, 941, Math.PI + 2.65],
    [-27, 926, Math.PI + 1.2],
    [40, 849, Math.PI + 1.85],
    [36, 981, Math.PI - 0.6],
    [838, -206, 2.1],
    [691, 580, 0.44],
    [451, 522, 0.63],
    [171, -152, 1.7],
    [1478, -1220, -0.51],
    [1900, -54, 0.7],
    [379, 1035, 0.83],
    [-261, -1070, 1.7],
    [665, -1101, -1.3],
    [100, -829, 2.3],
    [1001, 0, 0.54],
    [1124, 580, 1.6],
  ];
  const fleet = routes.map(([x, z, angle], i) => {
    const craft = i === 0 ? boat : boat.clone();
    craft.traverse((item) => {
      item.castShadow = false;
    });
    scene.add(craft);
    return { craft, x, z, angle };
  });
  const empty = createBoat(false, night);
  empty.position.set(10, 0, startZ - 22.6);
  empty.rotation.y = Math.PI;
  scene.add(empty);
  return (t: number, viewer: T.Vector3) => {
    wake.set(0, 0, 0, 0);
    empty.visible = empty.position.distanceToSquared(viewer) < 380 ** 2;
    empty.position.y = 0.03 * Math.sin(t * 1.4);
    fleet.forEach(({ craft, x, z, angle }, i) => {
      craft.visible = (viewer.x - x) ** 2 + (viewer.z - z) ** 2 < 440 ** 2;
      if (!craft.visible) return;
      const a = t * 1.95 + i;
      // Each boat follows the tangent of a slow turning circle off the causeway.
      const radius = 6 + i;
      const heading = angle + (t * 0.32) / radius;
      const travelX = radius * (Math.sin(heading) - Math.sin(angle));
      const travelZ = radius * (Math.cos(heading) - Math.cos(angle));
      craft.position.set(x + travelX, 0.025 * Math.sin(a), z + travelZ);
      craft.rotation.set(0.021 * Math.sin(a * 0.74), heading, 0, "YXZ");
      if (i === 0) wake.set(craft.position.x, craft.position.z, Math.cos(heading), -Math.sin(heading));
      animateBoatman(craft, a);
    });
  };
}
