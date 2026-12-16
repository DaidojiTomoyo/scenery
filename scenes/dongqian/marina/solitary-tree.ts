import * as T from "three";
import { Timber, bark, leafSprays } from "@/models/vegetation/botany";
import { Joinery, point, lift } from "@/models/joinery";
import { randomSource } from "@/shared/random";
import { groveTree, grassyHeight } from "../config/riyue";

// Four leaders viewed looking west-northwest from the lower lawn. Branch
// heights and spread estimated against visitors in Hu Longzhao's photos.
// https://news.cnnb.com.cn/system/2025/07/09/030682699.shtml
const leaders = [
  [
    [-0.21, 0.16, 0.03],
    [-0.56, 1.18, 0.21],
    [-0.81, 2.27, 0.16],
    [-1.09, 2.85, 0.19],
    [-1.26, 3.63, 0.26],
    [-1.87, 4.15, 0.21],
    [-2.48, 4.9, 0.05],
  ],
  [
    [-0.06, 0.12, -0.1],
    [-0.27, 1.42, -0.2],
    [-0.39, 2.59, -0.46],
    [-0.58, 3.52, -0.48],
    [-0.69, 4.15, -0.59],
    [-1.09, 5.1, -0.31],
    [-1.34, 6.1, -0.49],
  ],
  [
    [0.12, 0.16, 0.16],
    [0.13, 0.96, 0.4],
    [0.09, 1.8, 0.49],
    [0.03, 2.44, 0.6],
    [0.28, 3.24, 0.46],
    [0.26, 4.05, 0.53],
    [0.9, 5.1, 0.67],
    [0.82, 6.12, 0.51],
  ],
  [
    [0.19, 0.15, -0.04],
    [0.43, 0.76, -0.12],
    [0.74, 1.42, -0.29],
    [0.85, 1.99, -0.22],
    [1.18, 2.51, -0.21],
    [1.81, 3.01, -0.26],
    [2.16, 3.36, -0.47],
  ],
];
const tips = [
  [
    [0.51, -1.71, 3.69, 0.72],
    [0.69, -2.42, 4.06, -0.41],
    [0.74, -1.8, 4.72, 1.45],
    [0.8, -2.27, 5.06, 0.92],
  ],
  [
    [0.54, -1.09, 3.55, -1.44],
    [0.66, -0.34, 4.78, -1.85],
    [0.75, -1.92, 5.62, -1.35],
    [0.81, -1.93, 5.65, 0.14],
    [0.86, -0.72, 6.11, -0.67],
  ],
  [
    [0.45, -0.29, 3.89, 1.28],
    [0.5, 1.08, 3.78, 1.32],
    [0.61, 0.39, 4.77, 1.77],
    [0.64, 1.78, 4.67, 0.17],
    [0.75, 1.86, 5.35, 1.15],
    [0.78, 0.04, 5.65, 1.25],
    [0.86, 1.39, 5.99, -0.37],
  ],
  [
    [0.42, 1.23, 2.82, -1.42],
    [0.58, 1.44, 3.67, -1.26],
    [0.72, 2.41, 3.07, 0.04],
    [0.79, 2.12, 3.61, 0.48],
  ],
];

export function solitaryTree(compact: boolean, sprig: T.Texture | undefined, night: { value: number }) {
  const rand = randomSource(1191),
    wood = new Timber(),
    group = new T.Group();
  const count = compact ? 8 : 12;
  const leaves = leafSprays(136 * count, compact, sprig);
  leaves.count = 0;
  const temp = new T.Object3D(),
    tint = new T.Color();
  const scatter = (r: number) => point(rand() - 0.5, rand() * 0.52 - 0.26, rand() - 0.5).multiplyScalar(r);
  function tuft(p: T.Vector3, scale: number) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const w = (0.205 + rand() * 0.22) * scale;
      temp.position.copy(p).add(scatter(0.77 * scale));
      temp.rotation.set(-0.18 - rand() * 1.06, a, rand() * 1.64 - 0.82, "YXZ");
      temp.scale.set(w, w * (0.84 + rand() * 0.46), w);
      temp.updateMatrix();
      const high = temp.position.y > p.y;
      tint
        .setRGB(high ? 0.92 : 0.43, high ? 1.14 : 0.58, high ? 0.87 : 0.51)
        .multiplyScalar(0.71 + rand() * 0.52);
      leaves.setMatrixAt(leaves.count, temp.matrix);
      leaves.setColorAt(leaves.count++, tint);
    }
  }
  function crown(base: T.Vector3) {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + rand() * 0.32;
      const tip = base.clone().add(point(0.45 * Math.cos(a), 0.1 + 0.41 * rand(), 0.53 * Math.sin(a)));
      wood.limb([base, base.clone().lerp(tip, 0.52).add(scatter(0.19)), tip], 0.022, 0.004, 4, 4);
      tuft(tip, 0.88 + 0.31 * rand());
    }
  }
  wood.limb([point(0, -0.29, 0), point(0, 0.18, 0), point(-0.07, 0.45, 0.01)], 0.493, 0.24, 5, 18);
  for (let j = 0; j < 10; j++) {
    const dir = point(Math.sin(j * 2.4), 0, Math.cos(j * 2.4));
    wood.limb(
      [
        lift(dir.clone().multiplyScalar(0.16), 0.31),
        lift(dir.clone().multiplyScalar(0.48), 0.06),
        lift(dir.multiplyScalar(1 + rand() * 0.48), -0.1),
      ],
      0.17,
      0.015,
      7,
      6,
    );
  }
  for (const [i, stem] of leaders.entries()) {
    const points = stem.map(([x, y, z]) => point(x, y, z));
    const branch = wood.limb(points, i === 1 || i === 2 ? 0.184 : 0.15, 0.022, 28, compact ? 9 : 15);
    crown(points[points.length - 1]);
    for (const [t, x, y, z] of tips[i]) {
      const foot = branch.getPointAt(t),
        end = point(x, y, z);
      const fork = foot.clone().lerp(end, 0.49).add(scatter(0.35));
      wood.limb([foot, fork, end], 0.064 * (1.48 - t), 0.013, 7, 7);
      crown(end);
    }
  }
  for (let i = 0; i < 10; i++) tuft(point(-0.49, 0.27 + rand() * 0.45, 0.15).add(scatter(0.62)), 0.74);
  const trunk = wood.mesh(bark());
  leaves.castShadow = trunk.castShadow = leaves.receiveShadow = trunk.receiveShadow = true;
  trunk.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*night*vec3(.82,.53,.26);`,
      );
  };
  const lamps = new Joinery(night, (_, color) => (color === 0xffd08b ? 3 : 0));
  for (const u of [1.27, 1.65]) {
    const p = point(u, -0.04, 0.39);
    lamps.pole(p, lift(p, 0.23), 0.026, 0x45443c);
    const start = lift(p, 0.183),
      end = lift(p, 0.32).add(point(-0.095, 0, -0.02));
    lamps.pole(start, end, 0.105, 0x393938, 12, 0.135);
    lamps.pole(end, lift(end, 0.012), 0.11, 0xffd08b, 12);
  }
  const [x, z] = groveTree;
  group.rotation.y = 1.37;
  group.position.set(x, grassyHeight(x, z), z);
  group.add(trunk, leaves, lamps.mesh());
  return group;
}
