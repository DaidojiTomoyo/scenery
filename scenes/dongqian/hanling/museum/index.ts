import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { Joinery, between, lift, point } from "@/models/joinery";
import { treeBeds } from "@/models/vegetation/botany";
import type { Point } from "../../config/layout";
import { Surface } from "../../paving";
import type { ShoreMaterials } from "../../shore";
import { bollards, museum, museumCenter, museumCourt, pines, squareLevel } from "../approach";
import { cafeEaves, galleryEaves } from "./plan";
import { createMuseum } from "./building";

// Sky occlusion at the base of the folded eaves, lettering and trees.
// One bake in plan coordinates also keeps the shaded walkway continuous
// when the directional shadow map recentres during the approach.
function courtyardShade() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(6.4, 6.4);
  ctx.translate(40, 34);
  ctx.fillStyle = "#fff";
  ctx.fillRect(-40, -34, 80, 80);
  for (const ring of [cafeEaves, galleryEaves]) {
    ctx.beginPath();
    for (const [x, z] of ring) ctx.lineTo(x, z);
    ctx.closePath();
    ctx.filter = "blur(17px)";
    ctx.fillStyle = "#292929";
    ctx.fill();
    ctx.filter = "blur(3px)";
    ctx.fillStyle = "#57575799";
    ctx.fill();
  }
  ctx.filter = "blur(6px)";
  ctx.fillStyle = "#111111bc";
  ctx.fillRect(-20.7, 23.25, 7.4, 1.05);
  ctx.filter = "none";
  for (const [x, z] of pines) {
    const shade = ctx.createRadialGradient(x, z, 0, x, z, 5.6);
    shade.addColorStop(0, "#171717df");
    shade.addColorStop(0.41, "#23232370");
    shade.addColorStop(1, "#17171700");
    ctx.fillStyle = shade;
    ctx.fillRect(x - 6, z - 6, 12, 12);
  }
  const map = new T.CanvasTexture(canvas);
  map.flipY = false;
  map.channel = 1;
  return map;
}

export function museumSite(
  materials: ShoreMaterials,
  sky: Environment["uniforms"],
  mobile: boolean,
  sprig?: T.Texture,
) {
  const { night } = sky;
  const site = new T.Group();
  site.position.set(museumCenter[0], squareLevel + 0.012, museumCenter[1]);
  site.rotation.y = museum.angle;
  const m = new Joinery(night, (_, color) => (color === 0xffdf9e ? 2.7 : 0));
  // Each island has its own curve and coping. Leave the slot between the
  // two halls open to the waterfront, including around both glazed entries.
  const lawns: Point[][] = [
    [
      [-30, 9],
      [-21, 11],
      [-13, 12],
      [-10, 15],
      [-10, 29],
      [-13, 34],
      [-18, 34],
      [-23, 30],
      [-30, 24],
    ],
    [
      [-1, 18],
      [6, 20],
      [15, 23],
      [26, 24],
      [30, 25],
      [29, 27.1],
      [10, 32],
      [1, 34],
      [-2, 31],
    ],
  ].map((points) =>
    new T.SplineCurve(
      points.map(([x, z]) => new T.Vector2(x, z)).concat(new T.Vector2(points[0][0], points[0][1])),
    )
      .getPoints(44)
      .slice(0, -1)
      .map((p) => [p.x, p.y] as Point),
  );
  const shade = courtyardShade();
  const grass = materials.grass.clone(),
    stone = materials.stone.clone();
  grass.aoMap = stone.aoMap = shade;
  grass.color.setRGB(1.1, 1.21, 0.97);
  // Project the low walk lights onto the pavers without six point lights.
  stone.onBeforeCompile = (shader) => {
    shader.uniforms.courtNight = night;
    shader.vertexShader =
      "varying vec2 courtXZ;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n courtXZ=position.xz;",
      );
    shader.fragmentShader =
      "varying vec2 courtXZ; uniform float courtNight;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
      #include <emissivemap_fragment>
      vec2 nearPost=vec2(abs(courtXZ.x+6.)-3.,min(abs(courtXZ.y+23.),abs(abs(courtXZ.y-30.)-4.)));
      float lamp=1./(1.+3.*dot(nearPost,nearPost));
      float warm=exp(-abs(abs(courtXZ.x+6.3)-3.)*.66)*(1.-smoothstep(14.,19.,abs(courtXZ.y+3.)));
      totalEmissiveRadiance += diffuseColor.rgb*vec3(1.,.47,.13)*(lamp*2.8+warm*.42)*courtNight;
    `,
      );
  };
  function surface(loops: Point[][], material: T.Material, y: number, tile: number) {
    const top = new Surface();
    const uv: number[] = [];
    const [outline, ...holes] = loops.map((loop) => loop.map(([x, z]) => new T.Vector2(x, z)));
    for (const ring of loops)
      for (const [i, [x, z]] of ring.entries()) {
        const [u, v] = ring[(i + 1) % ring.length];
        top.positions.push(x, y, z);
        top.uv.push(x / tile, z / (tile * 2));
        uv.push((x + 40) / 80, (z + 34) / 80);
        const a = point(x, y, z),
          b = point(u, y, v);
        m.face(a, b, lift(b, -1.4), lift(a, -1.4), 0x7e786d, 0, "stone");
        if (y > 0) m.beam(a, b, 0.067, 0x9e9d8e);
      }
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(outline, holes)) top.index.push(a, c, b);
    const ground = top.mesh(material);
    ground.geometry.setAttribute("uv1", new T.Float32BufferAttribute(uv, 2));
    site.add(ground);
  }
  surface([museumCourt, ...lawns], stone, 0, 4.4);
  for (const lawn of lawns) surface([lawn], grass, 0.073, 1.4);
  const trees = treeBeds(site, mobile, sprig);
  for (const [i, [x, z]] of pines.entries())
    trees(x, 0.056, z, [1.06, 0.85, 0.94, 0.88][i], 685 + i * 5, i > 1, i % 2 ? 1 : -1, false);
  // A slim guard along the lake return, with clear sight lines at eye height.
  for (const i of [0, 1]) {
    const [x, z] = museumCourt[i],
      [u, v] = museumCourt[i + 1];
    const a = point(x, 0, z),
      b = point(u, 0, v);
    const n = Math.ceil(a.distanceTo(b) / 1.72);
    for (let j = 0; j <= n; j++) {
      const p = between(a, b, j / n);
      m.beam(p, lift(p, 1.06), 0.056, 0x3c413e);
      m.beam(p, lift(p, 0.17), 0.127, 0x64665e);
    }
    for (const h of [0.25, 0.46, 0.67, 0.87, 1.06])
      m.beam(lift(a, h), lift(b, h), h > 1 ? 0.082 : 0.015, h > 1 ? 0x775137 : 0x666b67);
  }
  for (const [x, z] of bollards) {
    const a = point(x, 0, z);
    m.beam(a, lift(a, 0.77), 0.116, 0x42413b);
    m.beam(lift(a, 0.65), lift(a, 0.729), 0.13, 0xffdf9e);
  }
  site.add(m.mesh(), createMuseum(sky));
  return site;
}
