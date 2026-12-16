import * as T from "three";

// Layer mineral patches, pores and small flecks over a shared rock surface.
export function bankStone(rand: () => number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const grain = document.createElement("canvas");
  const g = grain.getContext("2d")!;
  ctx.fillStyle = "#a59f91";
  ctx.fillRect(0, 0, 512, 512);
  ctx.globalCompositeOperation = "overlay";
  for (const scale of [9, 23, 68, 145, 512]) {
    grain.width = grain.height = scale;
    const noise = g.createImageData(scale, scale);
    for (let i = 0; i < noise.data.length; i += 4) {
      const v = rand() * 255;
      const moss = scale === 9 && v < 98;
      noise.data[i] = moss ? 68 : v;
      noise.data[i + 1] = moss ? 90 : v;
      noise.data[i + 2] = moss ? 24 : v;
      noise.data[i + 3] = 255;
    }
    g.putImageData(noise, 0, 0);
    ctx.globalAlpha = scale === 512 ? 0.55 : 0.34;
    ctx.drawImage(grain, 0, 0, 512, 512);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  map.userData.rock = true;
  return new T.MeshLambertMaterial({ map, bumpMap: map, bumpScale: 0.004, vertexColors: true });
}

export function rockGeometry(width: number, height: number) {
  const geo = new T.SphereGeometry(1, width, height);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const r = 1 + 0.095 * Math.sin(6 * x + 3 * y) * Math.cos(5 * z - y) + 0.06 * Math.sin(6 * z + 5 * y);
    const flatten = (v: number) => Math.sign(v) * Math.abs(v) ** 0.79 * r;
    pos.setXYZ(i, flatten(x) + 0.1 * y, flatten(y) - 0.1 * x, flatten(z));
    // Keep the grain continuous over the crown instead of pinching the sphere UVs.
    geo.attributes.uv.setXY(i, 0.5 + 0.41 * (x + y * 0.23), 0.5 + 0.41 * (z + y * 0.28));
    const light = 0.23 + 0.77 * T.MathUtils.smoothstep(y, -0.6, 0.85);
    colors.push(light, light, light);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
