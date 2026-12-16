import * as T from "three";
import { createLotusGeometry, createLotusMaterials, type ShoreBed } from "@/models/vegetation/lotus";

export function createLotus(clock: { value: number }, leafMap: T.Texture) {
  const group = new T.Group();
  const materials = createLotusMaterials(clock, leafMap);

  function bed(site: Omit<ShoreBed, "bankX">) {
    const { geo, shadow } = createLotusGeometry({ ...site, bankX: -4 });
    const plants = new T.Mesh(geo, materials.plants);
    const shade = new T.Mesh(shadow, materials.shadow);
    plants.castShadow = plants.receiveShadow = true;
    group.add(plants, shade);
    return { plants, shade, cx: site.cx, cz: site.cz };
  }

  bed({ cx: -7, cz: -5.5, extent: 2.8, count: 45, flowers: 11 });
  const large = bed({ cx: -8, cz: -61, extent: 5, count: 135, flowers: 32 });
  bed({ cx: -7, cz: 14, extent: 3, count: 49, flowers: 11 });

  // Keep the mesh coordinates for the wind shader and place the pair by
  // its original centre. The clones share geometry and materials.
  function cloneAt(x: number, z: number) {
    const patch = new T.Group().add(large.plants.clone(), large.shade.clone());
    patch.position.set(x - large.cx, 0, z - large.cz);
    return patch;
  }

  return { group, materials, cloneAt };
}

export type LakeLotus = ReturnType<typeof createLotus>;
