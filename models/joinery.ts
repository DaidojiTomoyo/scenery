import * as T from "three";
import { randomSource } from "@/shared/random";

export const timber = 0x8e3923,
  red = 0xad452b,
  dark = 0x542a20,
  brass = 0xe2ae58;
const masonry = new Set([0x706d60, 0x928774, 0xaca18d, 0xbdb6a4, 0x77786f, 0xc6baa5, 0xbcb7a5]);

export const tau = Math.PI * 2;
export const point = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const up = point(0, 1, 0);
export const radial = (angle: number, radius: number, y: number) =>
  point(radius * Math.cos(angle), y, radius * Math.sin(angle));
export const lift = (p: T.Vector3, h: number) => p.clone().addScaledVector(up, h);
export const between = (a: T.Vector3, b: T.Vector3, t: number) => a.clone().lerp(b, t);

// One linear texture sample supplies four surfaces. Each channel is a
// different greyscale relief, tinted by the existing per-vertex colours.
let wood: T.DataTexture | undefined;
export function grainMap() {
  if (wood) return wood;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const noise = randomSource(337);
  const rows = Array.from({ length: size }, noise);
  for (let y = 0; y < size; ++y) {
    for (let x = 0; x < size; ++x) {
      const u = (tau * x) / size;
      const v = (tau * y) / size;
      const bend = 2.3 * Math.sin(u + v) + Math.sin(2 * u - 3 * v);
      const growth = Math.sin(0.49 * (y + bend) + 1.6 * Math.sin(v * 4 + u));
      const pore = rows[(y + size + Math.round(bend)) % size];
      const dust = noise();
      const value = 153 + 72 * pore + 35 * dust + growth * 29 - (pore < 0.11 ? 54 : 0);
      // Split bamboo runs over two neighbouring strips, then under two.
      const warp = (((x >> 3) + (y >> 3)) & 3) < 2;
      const strip = (warp ? x : y) & 7;
      const edge = (warp ? y : x) & 7;
      const cane =
        188 +
        rows[(warp ? x : y) >> 3] * 44 +
        dust * 22 -
        (strip === 0 ? 89 : strip === 1 ? 25 : 0) -
        3.3 * (edge - 3.5) ** 2;
      const roll = (y & 31) - 16;
      const scallop = (x + Math.round((roll * roll) / 48)) & 31;
      const k = (x + y * size) * 4;
      data[k] = Math.min(255, value);
      data[k + 1] = Math.min(255, cane);
      data[k + 2] = 178 + 42 * Math.cos(roll * 0.22) + dust * 32 - (scallop < 3 ? 74 : 0);
      data[k + 3] = 184 + 48 * dust + 13 * Math.sin(u * 4 + Math.cos(v * 5)) + 9 * growth;
    }
  }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 2;
  map.generateMipmaps = map.needsUpdate = true;
  wood = map;
  return wood;
}

// Build indexed faces directly so hundreds of individual timbers share a draw call.
export class Joinery {
  private positions: number[] = [];
  private colors: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];
  private color = new T.Color();
  private night?: { value: number };
  private illumination?: (p: T.Vector3, hex: number) => number;

  constructor(night?: { value: number }, illumination?: (p: T.Vector3, hex: number) => number) {
    this.night = night;
    this.illumination = illumination;
  }

  face(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    d: T.Vector3,
    hex: number,
    emission?: number,
    surface: "wood" | "mat" | "tile" | "stone" = "wood",
  ) {
    const start = this.positions.length / 3;
    const tint = this.color.setHex(hex);
    const triangle = a === d;
    for (const p of triangle ? [a, b, c] : [a, b, c, d]) {
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(tint.r, tint.g, tint.b);
      if (this.night) this.colors.push(emission ?? this.illumination?.(p, hex) ?? 0);
    }
    // Integer offsets select a channel without disturbing repeat wrapping.
    const u = surface === "mat" || surface === "stone" ? -64 : 0;
    const v = surface === "tile" || surface === "stone" ? -64 : 0;
    const w = u + a.distanceTo(b) * (surface === "mat" ? 2.08333 : 0.68);
    const h = v + a.distanceTo(triangle ? c : d) * (surface === "mat" ? 2.6 : 1);
    if (surface === "stone" && a.y === b.y && a.y === c.y) {
      for (const p of triangle ? [a, b, c] : [a, b, c, d]) this.uv.push(u + p.x, v + p.z);
    } else {
      this.uv.push(u, v, w, v, w, h);
      if (!triangle) this.uv.push(u, h);
    }
    this.indices.push(start, start + 1, start + 2);
    if (!triangle) {
      this.indices.push(start, start + 2, start + 3);
    }
  }

  // Round posts, tapered shafts, and square-section beams share the same extrusion.
  pole(a: T.Vector3, b: T.Vector3, radius: number, hex: number, sides = 8, endRadius = radius) {
    const axis = b.clone().sub(a).normalize();
    const u = new T.Vector3().crossVectors(axis, Math.abs(axis.y) > 0.99 ? point(1, 0, 0) : up).normalize();
    const v = new T.Vector3().crossVectors(axis, u);
    const rim = (i: number) => {
      const t = (tau * (i + 0.5)) / sides;
      return u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
    };
    // Triangulate the caps from one corner so they need no center vertex.
    const base = [],
      top = [];
    let prev = rim(0);
    for (let i = 1; i <= sides; i++) {
      const next = rim(i);
      const p = a.clone().addScaledVector(prev, radius),
        q = a.clone().addScaledVector(next, radius);
      const s = b.clone().addScaledVector(prev, endRadius),
        r = b.clone().addScaledVector(next, endRadius);
      this.face(p, s, r, q, hex);
      base.push(p);
      top.push(s);
      prev = next;
    }
    if (sides === 4) {
      this.face(base[0], base[3], base[2], base[1], hex);
      this.face(top[0], top[1], top[2], top[3], hex);
      return;
    }
    for (let i = 1; i < sides - 1; i++) {
      this.face(base[0], base[i + 1], base[i], base[0], hex);
      this.face(top[0], top[i], top[i + 1], top[0], hex);
    }
  }

  beam(a: T.Vector3, b: T.Vector3, width: number, hex: number) {
    this.pole(a, b, width * Math.SQRT1_2, hex, 4);
  }

  // Lathed profile in [height, radius] pairs, also used for the octagonal terraces.
  turn(center: T.Vector3, sides: number, hex: number, ...profile: [number, number][]) {
    const finish = masonry.has(hex) ? "stone" : "wood";
    const ring = (i: number) => {
      const [h, r] = profile[i];
      return Array.from({ length: sides }, (_, k) => radial((k * tau) / sides, r, h).add(center));
    };
    let a = ring(0);
    for (let i = 1; i < profile.length; i++) {
      const b = ring(i);
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        this.face(a[j], b[j], b[k], a[k], hex, undefined, finish);
        if (i === 1) {
          const bottom = lift(center, profile[0][0]);
          this.face(bottom, a[j], a[k], bottom, hex, undefined, finish);
        }
        if (i === profile.length - 1) {
          const top = lift(center, profile[i][0]);
          this.face(top, b[k], b[j], top, hex, undefined, finish);
        }
      }
      a = b;
    }
  }

  mesh(textured = true, occlusion?: (x: number, y: number, z: number) => number) {
    const geometry = new T.BufferGeometry();
    const stride = this.night ? 4 : 3;
    if (occlusion) {
      for (let i = 0, j = 0; i < this.positions.length; i += 3, j += stride) {
        const shade = occlusion(this.positions[i], this.positions[i + 1], this.positions[i + 2]);
        this.colors[j] *= shade;
        this.colors[j + 1] *= shade;
        this.colors[j + 2] *= shade;
      }
    }
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.colors, stride));
    if (textured) geometry.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const material = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      map: textured ? grainMap() : null,
    });
    // Opaque joinery uses vertex alpha for baked lamp falloff. Both the
    // normal and reflected views keep Three's usual tone mapping and fog.
    const night = this.night;
    if (textured) {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.night = night ?? { value: 0 };
        shader.fragmentShader =
          "uniform float night;\n" +
          shader.fragmentShader
            .replace(
              "#include <map_fragment>",
              `
            vec4 grain = texture2D(map, vMapUv);
            vec2 sheet = step(vMapUv, vec2(-32.0));
            vec2 finish = mix(grain.rb, grain.ga, sheet.x);
            diffuseColor.rgb *= mix(finish.x, finish.y, sheet.y);
          `,
            )
            .replace(
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
             #ifdef USE_COLOR_ALPHA
               totalEmissiveRadiance += night * vColor.a * vec3(1.0, 0.375, 0.078);
               // Diffuse bounce from the lake beneath the shaded overhangs.
               totalEmissiveRadiance += (1.0-night) * diffuseColor.rgb * vec3(.125,.148,.165);
             #endif`,
            );
      };
    }
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}
