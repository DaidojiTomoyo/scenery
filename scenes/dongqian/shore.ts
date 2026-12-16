import * as T from "three";
import { paving } from "@/models/materials/paving";
import { timber } from "@/models/materials/timber";
import { turf, sedgeMap } from "@/models/materials/ground";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { bankBatch } from "@/shared/instances";
import { randomSource } from "@/shared/random";

export function shoreMaterials() {
  const grass = turf();
  grass.map!.wrapS = T.RepeatWrapping;
  grass.vertexColors = false;
  return {
    grass,
    wall: new T.MeshLambertMaterial({ color: 0x887f72 }),
    stone: new T.MeshLambertMaterial({ map: paving(true) }),
    planks: new T.MeshLambertMaterial({ map: timber(true) }),
  };
}
export type ShoreMaterials = ReturnType<typeof shoreMaterials>;

// A plank, kerb or paving course with a fixed texture scale in metres.
export function slab(
  group: T.Group,
  material: T.Material,
  x: number,
  z: number,
  w: number,
  d: number,
  top = 0.65,
  height = 0.32,
  tile = 3.6,
) {
  const geo = new T.BoxGeometry(w, height, d);
  const p = geo.attributes.position,
    uv = geo.attributes.uv,
    normal = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const side = Math.abs(normal.getX(i)) > 0.5;
    const flat = Math.abs(normal.getY(i)) > 0.5;
    uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / tile, (flat ? p.getZ(i) : p.getY(i)) / (2 * tile));
  }
  const mesh = new T.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.position.set(x, top - height / 2, z);
  group.add(mesh);
  return mesh;
}

export function shoreline(group: T.Group, seed: number) {
  const rand = randomSource(seed);
  const rocks = bankBatch(),
    reeds = bankBatch();
  const o = new T.Object3D(),
    color = new T.Color();
  return {
    add(x: number, z: number, turn: number) {
      o.position.set(x, 0.06 + rand() * 0.18, z);
      o.rotation.set(rand() * 0.4, turn, rand() * 0.3);
      o.scale.set(0.62 + rand() * 0.79, 0.39 + rand() * 0.37, 0.65 + rand() * 0.6);
      o.updateMatrix();
      rocks.push(o.matrix, color.setScalar(0.48 + rand() * 0.53));
      if (rand() < 0.72) {
        o.position.y = 0.6;
        o.rotation.set(0, turn + rand() * 1.6 - 0.8, 0);
        o.scale.set(1.2 + rand(), 0.38 + rand() * 0.7, 1);
        o.updateMatrix();
        reeds.push(o.matrix, color.setScalar(0.71 + rand() * 0.46));
      }
    },
    finish() {
      const grass = new T.MeshLambertMaterial({ map: sedgeMap(rand), side: T.DoubleSide, alphaTest: 0.39 });
      group.add(
        rocks.mesh(rockGeometry(8, 6), bankStone(rand)),
        reeds.mesh(new T.PlaneGeometry(1, 1), grass),
      );
    },
  };
}
