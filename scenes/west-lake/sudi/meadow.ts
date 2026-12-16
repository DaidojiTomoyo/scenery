import * as T from "three";
import { randomSource } from "@/shared/random";

const tau = Math.PI * 2;
const V = T.Vector3;

// Reeds and flowers share the bank's near-detail visibility and one mesh per
// section. Positions are local to that section, in metres above the water.
export function meadowDetails(shore: (z: number, side: number) => number) {
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });

  return (center: number, length: number) => {
    const rand = randomSource(Math.round((center + 100) * 531));
    const positions: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    const tint = new T.Color();

    function vertex(p: T.Vector3, color: number, light = 1) {
      positions.push(p.x, p.y, p.z);
      tint.set(color).multiplyScalar(light);
      colors.push(tint.r, tint.g, tint.b);
      return positions.length / 3 - 1;
    }

    // Narrow triangular cross sections maintain a silhouette from every angle.
    function stem(p: T.Vector3, tip: T.Vector3, r: number, color: number) {
      const start = positions.length / 3;
      for (const end of [p, tip]) {
        for (let i = 0; i < 3; i++) {
          const a = (i * tau) / 3;
          vertex(new V(end.x + r * Math.sin(a), end.y, end.z + r * Math.cos(a)), color, end === p ? 0.52 : 1);
        }
      }
      for (let i = 0; i < 3; i++) {
        const a = start + i,
          b = start + ((i + 1) % 3);
        indices.push(a, b, a + 3, b, b + 3, a + 3);
      }
    }

    function sedges(x: number, z: number, heads: number) {
      const blades = 17 + Math.floor(rand() * 14);
      const height = 0.83 + rand() * 0.16;
      for (let j = 0; j < blades; j++) {
        const a = j * 2.4 + rand() * 0.48;
        const c = Math.cos(a),
          s = Math.sin(a);
        const root = 0.036 + rand() * 0.14;
        const bend = 0.09 + rand() * 0.32;
        const h = height * (1.04 - 0.63 * bend) * (0.66 + rand() * 0.47);
        const width = 0.007 + rand() * 0.011;
        const color = [0x849343, 0x759048, 0x607943, 0x9ca453][j % 4];
        const start = positions.length / 3;
        for (let k = 0; k <= 5; k++) {
          const t = k / 5,
            radius = root + bend * t ** 1.8;
          const y = -0.055 + h * (1.32 * t - (0.36 + bend * 0.32) * t ** 3);
          const turn = a + t * 0.55;
          const w = width * (1 - 0.99 * t * t);
          const p = new V(x + c * radius + 0.1 * t * t, y, z + s * radius);
          const edge = new V(-Math.sin(turn), 0.14 * t, Math.cos(turn));
          vertex(p.clone().addScaledVector(edge, w), color, 0.22 + t * 1.13);
          vertex(p.addScaledVector(edge, -w), color, 0.17 + t * 0.71);
          if (k) {
            const i = start + 2 * k;
            indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
          }
        }
      }

      for (let i = 0; i < heads; i++) {
        const p = new V(x, -0.03, z + 0.18 * i);
        const joint = p.clone().add(new V(0.055, 0.54, 0));
        const tip = joint
          .clone()
          .add(new V(0.07 + 0.08 * rand(), height - 0.51 + rand() * 0.11, -0.09 + 0.21 * i));
        stem(p, joint, 0.006, 0x7c893d);
        stem(joint, tip, 0.005, 0xb5a75f);
        const end = tip.clone().add(new V(0.038, 0.123, 0.02));
        stem(tip, end, 0.012, 0xb18b50);
        for (let j = 0; j < 11; j++) {
          const base = tip.clone().lerp(end, j / 11);
          const a = j * 2.4,
            r = 0.015 + rand() * 0.022;
          const k = vertex(base, 0xb0935c);
          vertex(base.clone().add(new V(0.008, 0.015, -0.006)), 0xd9b77d);
          vertex(base.add(new V(r * Math.cos(a), 0.043, r * Math.sin(a))), 0xe1c48b);
          indices.push(k, k + 1, k + 2);
        }
      }
    }

    function daisies(x: number, z: number) {
      const n = 4 + Math.floor(rand() * 6);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4;
        const root = new V(x + 0.085 * Math.cos(a), 0.577, z + 0.24 * Math.sin(a));
        const head = root.clone().add(new V(0.11 * Math.cos(a), 0.22 + rand() * 0.16, 0.126 * Math.sin(a)));
        stem(root, head, 0.0036, 0x798637);
        const radius = 0.019 + rand() * 0.014;
        const dx = 0.35 * Math.cos(a),
          dz = 0.44 * Math.sin(a);
        const petal = (angle: number, reach: number, lift: number) => {
          const u = Math.cos(angle) * reach,
            v = Math.sin(angle) * reach;
          return new V(head.x + u * radius, head.y + (lift + dx * u + dz * v) * radius, head.z + v * radius);
        };
        const disc = vertex(petal(0, 0, 0.25), 0xffd552);
        const petals = 7 + (i % 3);
        for (let j = 0; j < petals; j++) {
          const angle = a + (j * tau) / petals;
          const k = vertex(petal(angle - Math.PI / petals, 0.33, 0.1), 0xe9a130);
          vertex(petal(angle + Math.PI / petals, 0.33, 0.1), 0xf0b132);
          vertex(petal(angle, 0.24, 0), 0xffe7ac);
          vertex(petal(angle + 0.29, 0.81, 0.17), 0xfff8dc);
          vertex(petal(angle, 1 + rand() * 0.21, 0.28), 0xfffff2);
          vertex(petal(angle - 0.29, 0.81, 0.17), 0xf8f1d7);
          indices.push(disc, k + 1, k, k + 2, k + 3, k + 4, k + 2, k + 4, k + 5);
        }
      }
    }

    for (const side of [-1, 1]) {
      const nearStart = side < 0 && Math.abs(center) < 10;
      const reeds = nearStart ? [-8.25, -2.64, 4.7] : [center + (rand() - 0.5) * 7];
      const flowers = nearStart ? [-9.3, -5.76, -2.8, -1.3, 4.9] : [center - rand() * 4, center + rand() * 4];
      const fits = (z: number) => Math.abs(z - center) < length / 2 && !(side < 0 && Math.abs(z - 20) < 1.7);
      for (const z of reeds) {
        if (fits(z))
          sedges(side * (shore(z, side) + 0.66), z - center, nearStart ? 1 : Math.floor(rand() * 2.18));
      }
      for (const z of flowers) {
        if (fits(z)) daisies(side * (2.85 + 0.36 * rand()), z - center);
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  };
}
