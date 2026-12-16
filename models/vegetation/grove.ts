import * as T from "three";
import { randomSource } from "@/shared/random";

const { cos, sin, min } = Math;
const { lerp } = T.MathUtils;
const tau = 2 * Math.PI;

// Pick individual crowns from the grove panorama. Each bough has curved,
// crossing faces with independent orientation and a common shaded underside.
export class Grove {
  private rand = randomSource(78);
  private positions: number[] = [];
  private uv: number[] = [];
  private canopy: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  private readonly ground?: (x: number, z: number) => number;

  constructor(ground?: (x: number, z: number) => number) {
    this.ground = ground;
  }

  add(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    tint: number,
    pine = false,
    rooted = false,
  ) {
    const rand = this.rand;
    const turn = tau * rand();
    // U extents of the pine and deciduous crowns in trees.webp.
    const u = pine ? (rand() < 0.5 ? 0.17 : 0.855) : [0.32, 0.25, 0.56, 0.72][Math.floor(4 * rand())];
    const half = pine ? 0.096 : 0.108 + 0.043 * rand();
    const top = pine || u === 0.32 ? 0.995 : u === 0.25 ? 0.7 : 0.79;
    const color = new T.Color(tint).multiplyScalar(0.79 + 0.48 * rand());
    for (let j = 0; j < 2; j++) {
      const a = turn + j * 1.57;
      const start = this.positions.length / 3;
      const flip = rand() > 0.5 ? 1 : -1;
      const lift = height * (1 - j * rand() * 0.1);
      for (let row = 0; row <= 2; row++) {
        const v = row / 2;
        for (let col = -1; col <= 1; col++) {
          const lateral = width * 0.5 * col;
          const bend = width * (col === 0 ? 0.13 : -0.04) * (row === 1 ? 1 : 0.35);
          const px = x + lateral * cos(a) - bend * sin(a);
          const pz = z + lateral * sin(a) + bend * cos(a);
          // Sink the foot of every shrub into the *local* hillside. On the
          // steep terraces a horizontal lower edge can be metres off the ground.
          const base = rooted && this.ground ? min(y, this.ground(px, pz) - 1.1) : y;
          const lean = 0.12 * col * sin(x * 3.8 + pz);
          this.positions.push(px, lerp(base, y + lift * (1 + lean), v), pz);
          this.uv.push(u + half * col * flip, lerp(0.016, top, v));
          this.canopy.push(col, rooted ? v * 1.22 - 0.22 : 2 * v - 1);
          this.normals.push(col * cos(a) - 0.37 * sin(a), 0.14 + v, col * sin(a) + 0.37 * cos(a));
          const ao = row === 0 ? 0.21 : row === 1 ? 0.85 : 1.13;
          this.colors.push(color.r * ao, color.g * ao, color.b * ao);
          if (row && col > -1) {
            const k = start + row * 3 + col + 1;
            this.indices.push(k - 4, k - 3, k, k - 4, k, k - 1);
          }
        }
      }
    }
  }

  mesh(map: T.Texture) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new T.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute("crown", new T.Float32BufferAttribute(this.canopy, 2));
    geometry.setIndex(this.indices);
    const material = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute vec2 crown; varying vec2 vCrown;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vCrown = crown;");
      shader.fragmentShader =
        "varying vec2 vCrown;\n" +
        shader.fragmentShader
          .replace(
            "#include <normal_fragment_begin>",
            "#include <normal_fragment_begin>\n normal *= faceDirection;",
          )
          .replace(
            "#include <map_fragment>",
            `
          vec3 tex = texture2D(map,vMapUv).rgb;
          // Break up the outline using the actual leaf clusters. This map is
          // also used as a raw sampler by the distance shader; decode it here.
          float d = dot(vCrown,vCrown);
          if (tex.b > .63 || d > .58 + .83 * tex.g + .19 * (tex.r - tex.b)) discard;
          tex = max(vec3(.048,.089,.038),tex - .35 * tex.b);
          tex *= tex;
          vec3 grey = vec3(dot(tex,vec3(.21,.68,.11)));
          diffuseColor.rgb *= mix(tex,grey,.33) * vec3(.87,1.18,1.16) + vec3(.013,.032,.014);
        `,
          );
    };
    return new T.Mesh(geometry, material);
  }
}
