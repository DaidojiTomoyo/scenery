import * as T from "three";
import { randomSource } from "@/shared/random";
import { treeBeds } from "@/models/vegetation/botany";
import { bankStone, rockGeometry } from "@/models/materials/stone";
import { sedgeMap } from "@/models/materials/ground";
import { Grove } from "@/models/vegetation/grove";
import { createRidgePath } from "./ridge-path";
import { topDistance } from "./ridge";

// Native crowns, boulders and the path are built only on an approach to
// the north shore. Tree trunks start under the connected terrain surface.
export function ridgeGarden(trees: T.Texture, height: (x: number, z: number) => number) {
  const group = createRidgePath();
  const rng = randomSource(155);
  const bed = treeBeds(group, true);
  const grove = new Grove();
  const specimen = bed(987, height(987, -1880) - 0.09, -1880, 1.04, 283, true, 1);
  const template = specimen.levels[0].object;
  function tree(x: number, z: number, scale: number) {
    const plant = template.clone();
    plant.scale.setScalar(scale);
    plant.rotation.y = rng() * 6.28;
    const lod = new T.LOD();
    lod.position.set(x, Math.max(0.47, height(x, z)) - 0.15, z);
    lod.addLevel(plant, 0).addLevel(new T.Group(), 90, 0.1);
    group.add(lod);
  }
  for (const [x, z, s] of [
    [1004, -1860, 1.2],
    [998, -1879, 1.35],
    [947, -1863, 0.93],
    [933, -1862, 1.12],
    [885, -1834, 0.96],
    [888, -1855, 1.29],
    [907, -1827, 0.94],
    [918, -1861, 0.92],
  ])
    tree(x, z, s);
  for (let i = 0; i < 23; i++)
    tree(940 + (i % 2 ? 1 : -1) * (3.8 + rng() * 2.7), -1585 - 10.6 * i, 0.72 + 0.55 * rng());

  // A sloping belt of irregular shrubs follows the rock, leaving an
  // aperture between the pagoda and the pier below the viewing platform.
  for (let k = 0; k < 2100; k++) {
    const x = 810 + rng() * 248,
      z = -1932 + rng() * 358;
    const d = topDistance(x, z);
    if (d < 4 || (Math.abs(x - 940) < 6 && z > -1840)) continue;
    const y = height(x, z);
    if (y < 1.15) continue;
    const framing = x > 893 && x < 1010 && z > -1872;
    const inView = Math.abs(z + 1840 + (x - 896) * 0.303) < 6 && x > 898 && x < 995;
    // Leave room for the full crown, including its curved sides, on
    // both sides of the path. A centre point clearance alone is insufficient.
    const clearance = z > -1840 ? Math.abs(x - 940) - 3.5 : 20;
    const size = Math.min(
      6 + rng() * 9,
      d * 0.92,
      clearance,
      inView ? 1.1 : framing ? Math.max(1.8, 61 - y) : 15,
    );
    grove.add(x, y - size * 0.34 - 1, z, size * 1.53, size * 1.29, 0x8aaf90, rng() < 0.27);
  }

  const stones = new T.InstancedMesh(rockGeometry(8, 6), bankStone(rng), 700);
  const dummy = new T.Object3D();
  const tint = new T.Color();
  stones.count = 0;
  function bank(x: number, z: number, w: number) {
    const y = Math.max(0.46, height(x, z));
    dummy.position.set(x, y - 0.12, z);
    dummy.rotation.set((rng() - 0.5) * 0.47, rng() * 6.28, (rng() - 0.5) * 0.38);
    dummy.scale.set(w, w * (0.52 + 0.59 * rng()), w * 0.8);
    dummy.updateMatrix();
    stones.setMatrixAt(stones.count, dummy.matrix);
    stones.setColorAt(stones.count++, tint.setHex(0xcab7a6).multiplyScalar(0.67 + 0.5 * rng()));
    if (rng() < 0.79) grove.add(x, y - 0.3, z, w * 2.15, w * (1.1 + 1.18 * rng()), 0xbdcb83);
  }
  for (let i = 0; i < 375; i++) {
    const x = 940 + (rng() > 0.5 ? -1 : 1) * (2.75 + 3.5 * rng()),
      z = -1578 - rng() * 252;
    const size = Math.min(Math.abs(x - 940) - 2.08, 0.39 + 1.4 * rng());
    bank(x, z, size);
  }
  for (let i = 0; i < 320; i++) {
    const x = 882 + 126 * rng(),
      z = -1880 + 55 * rng();
    const d = topDistance(x, z);
    if (d < 0.9 || d > 7.2 || Math.abs(x - 940) < 2.9) continue;
    const low = x > 915 && z > -1870;
    bank(x, z, Math.min(d * 0.8, 0.38 + (low ? 0.5 : 1.8) * rng()));
  }
  // Grass clumps are confined to narrow borders. Sampling each clump's two
  // ends keeps them seated on the steeper parts between level landings.
  const grass = new T.MeshLambertMaterial({
    map: sedgeMap(rng),
    side: T.DoubleSide,
    alphaTest: 0.34,
    alphaToCoverage: true,
    emissive: 0x121907,
  });
  grass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\nnormal*=faceDirection;",
    );
  };
  const tufts = new T.InstancedMesh(new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), grass, 11500);
  tufts.count = 0;
  function tuft(x: number, z: number) {
    const y0 = height(x, z);
    const a = rng() * Math.PI,
      width = 0.28 + 0.57 * rng();
    const dx = Math.cos(a) * width * 0.5,
      dz = -Math.sin(a) * width * 0.5;
    const delta = height(x + dx, z + dz) - height(x - dx, z - dz);
    dummy.position.set(x, Math.max(y0, 0.46) - 0.047, z);
    dummy.rotation.set((rng() - 0.5) * 0.54, a, Math.atan2(delta, width), "YXZ");
    dummy.scale.set(width, 0.12 + rng() * 0.29, 1);
    dummy.updateMatrix();
    tufts.setMatrixAt(tufts.count, dummy.matrix);
    tufts.setColorAt(tufts.count++, tint.setHex(0xcadbab).multiplyScalar(0.54 + 0.46 * rng()));
  }
  for (let i = 0; i < 4500; i++) {
    const z = -1578 - 255 * rng(),
      x = 940 + (rng() > 0.5 ? 1 : -1) * (2.15 + rng() ** 2 * 2.75);
    if (topDistance(x, z) > 0.16) tuft(x, z);
  }
  for (let i = 0; i < 18000 && tufts.count < 11500; i++) {
    const x = 881 + 128 * rng(),
      z = -1885 + 62 * rng();
    const d = topDistance(x, z);
    if (d > 0.12 && d < 5.5 && (z < -1834 || Math.abs(x - 940) > 2.2)) tuft(x, z);
  }
  tufts.receiveShadow = true;
  group.add(tufts);
  stones.receiveShadow = stones.castShadow = true;
  group.add(stones, grove.mesh(trees));
  return group;
}
