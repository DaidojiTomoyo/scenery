import * as T from "three";
import { randomSource } from "@/shared/random";

// Two facade patterns and one unprinted strip for the coping and roof surfaces.
function windows() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const random = randomSource(1968);
  // Keep the daylight pattern independent of the lights. On these opaque
  // buildings unused texture alpha can store room brightness, even in mipmaps.
  const rooms = randomSource(7103);
  ctx.fillStyle = "#e8e6de";
  ctx.fillRect(0, 0, 1024, 512);
  for (let y = 0; y < 512; y += 16) {
    ctx.fillStyle = "#666c70";
    ctx.fillRect(0, y, 960, 2);
    ctx.fillStyle = "#c1c4be";
    ctx.fillRect(0, y + 2, 480, 2);
    ctx.fillStyle = "#9baab0";
    ctx.fillRect(480, y + 2, 480, 14);
    ctx.fillStyle = "#f5f4eb";
    ctx.fillRect(0, y + 15, 960, 1);
  }
  for (let i = 0; i < 60; i++) {
    const glass = i >= 30;
    const w = glass ? 15 : 10;
    const x = i * 16 + (glass ? 0 : 3);
    for (let y = 0; y < 512; y += 16) {
      const grey = Math.round((glass ? 138 : 96) + 63 * random());
      ctx.fillStyle = `rgb(${grey - 23},${grey},${grey + 9})`;
      ctx.fillRect(x, y + 2, w, glass ? 13 : 10);
      ctx.fillStyle = "#24303865";
      ctx.fillRect(x, y + 2, w, 2);
      ctx.fillStyle = "#faf8f24d";
      ctx.fillRect(x + w / 2, y + 3, 1, 9);
      if (random() < 0.13) ctx.fillRect(x, y + 2, w, random() * 8);
      if (rooms() < (glass ? 0.26 : 0.42)) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = `rgba(0,0,0,${0.12 + rooms() ** 2 * 0.58})`;
        ctx.fillRect(x + 1, y + 4, w - 2, glass ? 10 : 8);
        ctx.globalCompositeOperation = "source-over";
      }
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapT = T.RepeatWrapping;
  return map;
}

export function createSkyline(night: { value: number }): T.Group {
  const rand = randomSource(1011);
  const details = randomSource(824);
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const palette = [0xb5b2a6, 0xd6d0c5, 0x819aa7, 0xa89581, 0x97afb3, 0xb4b7b4];
  const tint = new T.Color();

  function block(
    x: number,
    z: number,
    base: number,
    w: number,
    d: number,
    height: number,
    color: number,
    pattern = -1,
  ) {
    tint.setHex(color);
    // Vary the light between adjacent walls even when a floor is subpixel.
    const corners = [
      [x - w, z - d],
      [x - w, z + d],
      [x + w, z + d],
      [x + w, z - d],
    ];
    const offset = pattern < 0 ? 62 : pattern * 30 + 1 + Math.floor(details() * 3);
    const floors = pattern < 0 ? 0 : Math.round(height / 3.5);
    const v = Math.floor(details() * 32);
    for (let side = 0; side < 5; side++) {
      const start = positions.length / 3;
      const roof = side === 4;
      const bays = pattern < 0 ? 0 : Math.min(26, Math.round((side % 2 ? w : d) * 0.68));
      for (let k = 0; k < 4; k++) {
        const right = k === 1 || k === 2;
        const [px, pz] = corners[roof ? k : (side + Number(right)) % 4];
        const high = roof || k >= 2;
        positions.push(px, base + (high ? height : 0), pz);
        const shade = roof ? 0.68 : (high ? 1 : 0.48) * (side % 2 ? 0.68 : 1);
        colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
        uvs.push(roof ? 62 / 64 : (offset + (right ? bays : 0)) / 64, (v + (high ? floors : 0)) / 32);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  }

  // Low lakeside blocks step back towards three loose clusters inland.
  for (let row = 0; row < 5; row++) {
    for (let z = -1048 + rand() * 70; z < 959; z += 78 + rand() * 55) {
      const cluster = Math.max(
        0,
        1 - Math.min(Math.abs(z + 690), Math.abs(z + 158), Math.abs(z - 529)) / 260,
      );
      if (rand() > 0.55 + cluster * 0.42) continue;
      const x = 2295 + row * 164 + rand() * 70;
      const tall = row >= 2 && rand() < cluster * 0.75;
      const w = 10 + rand() * 13,
        d = 13 + rand() * (tall ? 9 : 22);
      const height = 3.5 * Math.round(4 + row * 1.8 + rand() * 4 + (tall ? cluster * (8 + rand() * 14) : 0));
      const color = palette[Math.floor(rand() * palette.length)];
      const y = 0.48 + height;
      block(x, z, 0.48, w, d, height, color, tall ? 1 : 0);
      block(x, z, y, w + 0.45, d + 0.45, 0.95, 0x939a9b);
      if (tall) {
        const sign = details() > 0.5 ? 1 : -1;
        const step = 3.5 * (1 + Math.floor(details() * 4));
        block(x, z + sign * d * 0.16, y + 0.95, w * 0.83, d * 0.78, step, color, 1);
        block(x + w * 0.21, z, y + step + 0.95, w * 0.47, d * 0.39, 3.8, 0x85959b);
        block(x - w * 0.48, z - sign * d, 0.48, w * 0.68, d * 0.48, height * 0.74, 0xa3a8ac, 0);
        block(x - w, z + sign * d * 0.62, 0.48, 1.2, d * 0.16, height + 1.9, 0xc4c4be);
        if (details() < 0.45) block(x, z, y + step + 4.75, 0.23, 0.23, 8, 0x6d777c);
      } else {
        block(x + 1, z + d * 0.26, y + 0.95, w * 0.5, d * 0.29, 2.7, 0x969c9b);
        if (details() < 0.65) {
          block(x - w * 0.62, z - d, 0.48, w * 0.57, d * 0.54, height * 0.68, color, 0);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new T.MeshLambertMaterial({ map: windows(), vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
       float room = 1.0 - diffuseColor.a;
       totalEmissiveRadiance += night * room * vec3(1.65, 0.72, 0.21 + room * 0.36);`,
        )
        .replace(
          "#include <fog_fragment>",
          // The forest backdrop keeps contrast at 2–3 km. Default exponential
          // squared fog would turn every facade here into a flat patch of sky.
          `#ifdef USE_FOG
          float distanceToShore = length(vViewPosition);
          float air = 1.0 - exp(-0.00037 * distanceToShore);
          vec3 haze = fogColor * vec3(0.69, 0.735, 0.78);
          #ifdef FOG_EXP2
            float depth = fogDensity * distanceToShore;
            float denseAir = max(night, smoothstep(.00085,.0016,fogDensity));
            air = mix(air, 1.0 - exp(-depth * depth), denseAir);
            haze = mix(haze, fogColor, denseAir);
          #endif
          gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, air);
        #endif`,
        );
  };
  return new T.Group().add(new T.Mesh(geometry, material));
}
