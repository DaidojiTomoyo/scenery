import * as T from "three";
import { randomSource } from "@/shared/random";
import type { Environment } from "@/engine/environment/atmosphere";
import { createBaochu } from "../baoshi/baochu";
import { baochu, summitY } from "../baoshi/ridge";
import { ridgeGarden } from "../baoshi/ridge-garden";
import { coast, gushan, huxin, leifeng, ruan, type Point } from "../config/geography";
import { turf } from "@/models/materials/ground";
import { createPagoda } from "@/models/architecture/pagoda";
import { buildRelief, ridgeForest } from "./terrain";
import { Grove } from "@/models/vegetation/grove";
import { pagodaHill } from "./pagoda-hill";

const tau = Math.PI * 2;

// The distant forests need the same sun and haze in the main view and in the
// lake's mirrored camera. Sample the landscape textures before tone mapping.
function forestMaterial(
  { uniforms, trees, foothills, canopy }: Environment,
  layer: "trees" | "fallback" | "terrain" | "crest",
) {
  return new T.ShaderMaterial({
    uniforms: {
      night: uniforms.night,
      rain: uniforms.rain,
      sun: uniforms.sun,
      mist: uniforms.mist,
      radiance: uniforms.radiance,
      grain: uniforms.waves,
      forest: { value: layer === "terrain" ? canopy : layer === "fallback" ? foothills : trees },
    },
    defines: {
      GROVE: Number(layer === "trees" || layer === "crest"),
      CREST: Number(layer === "crest"),
      RELIEF: Number(layer === "terrain"),
    },
    vertexShader: /* glsl */ `
      varying vec2 st;
      varying vec3 slope;
      varying vec3 world;
      void main(){
        st = uv;
        slope=normal;
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 sun, mist, radiance;
      uniform float night, rain;
      uniform sampler2D forest,grain;
      varying vec2 st;
      varying vec3 slope;
      varying vec3 world;
      void main(){
        #if RELIEF
          // Two tree scales, with a different bearing on steep faces.
          // Work in metres so crowns stay the same size across terrain tiles.
          vec3 n=normalize(slope);
          vec2 p=world.xz;
          vec2 drift=texture2D(grain,p*.00044).rg-.5;
          vec3 weights=n*n;
          vec3 tex=texture2D(forest,p/134.+.036*drift).rgb*weights.y;
          tex+=texture2D(forest,world.xy/98.+.026*drift).rgb*weights.z;
          tex+=texture2D(forest,world.zy/114.-.033*drift).rgb*weights.x;
          tex=tex*vec3(1.02,.97,1.01)+vec3(.016,.032,.084);
          float facing=dot(n,sun);
          float sunlit=.56+.67*smoothstep(-.45,.49,facing);
          float broad=texture2D(grain,world.xz*.00011).b;
          tex*=mix(sunlit,.96,rain)*(.85+.25*broad);
          float detail=1.-smoothstep(10.,107.,length(world-cameraPosition));
          vec2 rockUV=.011*world.xz+.006*world.y;
          vec2 stones=texture2D(grain,rockUV).rg-.5;
          float grit=texture2D(grain,rockUV*10.).b;
          vec3 rock=vec3(.26,.295,.17)+drift.x*.32+drift.y*.18+stones.x*.37+stones.y*.21+grit*.14;
          tex=mix(tex,rock,detail*(.54+.27*(1.-n.y)));
        #else
        vec3 tex = texture2D(forest,st).rgb;
        // White above the tree line is a matte. Preserve white walls down by the lake.
        #if GROVE
          if (tex.b > .64) discard;
          tex = max(tex-tex.b*.45,vec3(.06,.1,.06));
        #else
          if (st.y > .34 && min(tex.r,tex.b) > .82) discard;
          // Keep tree crowns at a consistent scale in the gaps between hills.
          vec2 canopyUV = vec2(st.x*1.45, .12 + clamp((world.y-7.)*.014,0.,.32));
          float canopy = .78 * smoothstep(.12,.24,st.y) * (1.-smoothstep(19.,30.,world.y));
          tex = mix(tex, texture2D(forest,canopyUV).rgb, canopy);
        #endif
        #endif
        vec3 ray = world-cameraPosition;
        float dist = length(ray);
        float forward = max(0.,dot(ray/dist,sun));
        float warmth = pow(forward,8.) * (1.-smoothstep(.15,.65,sun.y));
        float t = exp(-dist * .00048);
        vec3 foliage = tex*tex;
        float luma = dot(foliage,vec3(.24,.65,.11));
        foliage = mix(foliage,vec3(luma),.36) * (.39 + .52*radiance);
        foliage *= .96-.22*forward;
        // Low-lying vapour catches warm light, upper slopes retain a cool shadow.
        float vapour = exp(-max(world.y,0.)*.047);
        vec3 air = mist*vec3(.57,.73,.89) + radiance * .23 * warmth;
        air += (.085 + .12 * warmth) * vapour * radiance;
        vec3 col = foliage*t + air * (1.-t)*(1.-1.06*t+.16*t*t);
        #if RELIEF || CREST
          // Silhouettes in the outer tile merge into the horizon.
          float diffuseMist=1.-exp(-.00047*dist);
          col=mix(col,air+vec3(.083,.085,.09)*vapour,diffuseMist*.62);
          col=mix(col,air,smoothstep(4100.,7500.,dist)*.67);
        #endif
        if(night>.5){
          float f=1.-exp(-.00046*dist);
          vec3 cool=vec3(.018,.029,.052)+foliage*vec3(.092,.14,.26);
          col = mix(cool*.58,mist*(.51+vapour*.27+warmth*.16),f*f);
        } else if (rain > .5) {
          // Cool diffuse skylight, with denser low cloud in the valleys.
          float veil = .00075*dist + .33*exp(-max(world.y,0.)*.024);
          vec3 damp = mix(foliage,vec3(luma),.49)*vec3(.47,.57,.59);
          vec3 overcast = mist*vec3(.84,.91,.95) + .041*vapour;
          col = mix(overcast,damp,exp(-veil));
        }
        gl_FragColor = vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// Relief follows the lake rather than the camera. All rows share an indexed
// mesh so walking on the bridge separates the shore, wooded slopes and peaks.
function shoreline(material: T.Material) {
  const segments = 768;
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const { sin, cos } = Math;
  const layers = [
    { distance: 2310, height: 0.048, relief: 0.023, tiles: 8 },
    { distance: 3150, height: 0.071, relief: 0.031, tiles: 8 },
    { distance: 4370, height: 0.095, relief: 0.029, tiles: 6 },
  ];
  layers.forEach(({ distance, height, relief, tiles }, layer) => {
    for (let i = 0; i <= segments; i++) {
      const a = (tau * i) / segments;
      const t = a + 2.81 * layer;
      const radius = distance + 38 * sin(5 * t) + 16 * cos(9 * t);
      const ridge =
        0.54 * cos(t * 7) +
        0.48 * sin(13 * t) +
        0.26 * sin(23 * t) +
        0.13 * cos(43 * t) +
        0.058 * cos(77 * t);
      const y = (height + relief * ridge) * radius + 0.45 * sin(217 * t) + 0.37 * cos(351 * t);
      const u = (tiles * i) / segments + 0.37 * layer + 0.025 * sin(15 * t);
      const k = positions.length / 3;
      // Lean each slope away from the shore, preserving the scale of the first
      // few metres so waterfront roofs do not stretch with the higher ridges.
      for (const [r, h, v] of [
        [radius, -1, 0.037],
        [radius + 7, 8, 0.116],
        [radius + 86, Math.max(15, y * 1.44), 0.69],
      ]) {
        positions.push(620 + r * sin(a), h, -r * cos(a));
        uvs.push(u, v);
      }
      if (i < segments) for (let j = k; j < k + 2; j++) indices.push(j, j + 3, j + 1, j + 1, j + 3, j + 4);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return new T.Mesh(geo, material);
}

export function createHills(environment: Environment, data: Uint8Array | null) {
  const group = new T.Group();
  const grove = forestMaterial(environment, "trees");
  const relief = buildRelief(data);
  if (!data) group.add(shoreline(forestMaterial(environment, "fallback")));
  const { sin, cos } = Math;
  const rand = randomSource(711);
  const copses = new Grove();

  // A continuous land surface outside the water polygon and inside the islands.
  // The four pools within Xiaoyingzhou stay open under its crossing walkways.
  const land = turf();
  land.vertexColors = false;
  land.side = T.DoubleSide;
  land.map!.wrapS = T.RepeatWrapping;
  land.map!.repeat.set(0.32, 0.16);
  const pos = relief.summit.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[2 * i] = pos.getX(i) + pos.getY(i) * 0.32;
    uv[2 * i + 1] = pos.getZ(i) - pos.getY(i) * 0.49;
  }
  relief.summit.setAttribute("uv", new T.BufferAttribute(uv, 2));
  const hills = new T.Mesh(relief.summit, land);
  group.add(new T.Mesh(relief.geo, forestMaterial(environment, "terrain")));
  const crown = forestMaterial(environment, "crest");
  crown.side = T.DoubleSide;
  group.add(new T.Mesh(ridgeForest(relief.height, randomSource(337)), crown));
  hills.receiveShadow = true;
  group.add(hills);
  function grass(points: Point[], hole?: Point[]) {
    const outline = (p: Point[]) => p.map(([x, z]) => new T.Vector2(x, -z));
    const shape = new T.Shape(outline(points));
    if (hole) shape.holes.push(new T.Path(outline(hole)));
    const grass = new T.Mesh(new T.ShapeGeometry(shape), land);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = 0.48;
    grass.receiveShadow = true;
    group.add(grass);
  }
  grass(
    [
      [-4200, -5000],
      [5800, -5000],
      [5800, 5000],
      [-4200, 5000],
    ],
    coast,
  );
  for (const ring of [gushan, huxin, ruan]) grass(ring);

  // A shallow wooded shelf supports the island groves, with the same height
  // function locating both ground vertices and the feet of individual trees.
  function headland(x: number, z: number, w: number, d: number, h: number) {
    const elevation = (u: number, v: number) =>
      h * (1 - T.MathUtils.smoothstep(Math.hypot(u, v), 0.13, 1)) * (0.91 + 0.07 * cos(u * 9) * sin(v * 15));
    const geo = new T.PlaneGeometry(2, 2, 36, 18);
    const { position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i),
        v = position.getY(i);
      position.setXYZ(i, u * w, elevation(u, v), -v * d);
      uv.setXY(i, u * w, v * d);
    }
    geo.computeVertexNormals();
    const mound = new T.Mesh(geo, land);
    mound.position.set(x, 0, z);
    group.add(mound);
    for (let i = 0; i < w * d * 0.074; i++) {
      const a = rand() * tau,
        r = Math.sqrt(rand()) * 0.94;
      const u = cos(a) * r,
        v = sin(a) * r;
      const size = 5 + rand() * 7.5;
      copses.add(x + u * w, elevation(u, v) - 1.8, z - v * d, size * 1.13, size, 0xd1e4be, rand() < 0.13);
    }
  }

  // Vary the distance and depth of the understorey in front of the distant
  // forest strip so individual crowns separate as the viewer walks past.
  const canopy = new T.BufferGeometry();
  const xyz: number[] = [],
    st: number[] = [],
    idx: number[] = [];
  for (const depth of [42, 77]) {
    for (let i = 1; i < coast.length; i++) {
      const [ax, az] = coast[i - 1],
        [bx, bz] = coast[i];
      const dx = bx - ax,
        dz = bz - az,
        len = Math.hypot(dx, dz);
      const n = Math.ceil(len / 6);
      for (let j = 0; j <= n; j++) {
        const u = (j / n) * (len + depth) - depth * 0.5;
        const x = ax + (dx * u + dz * depth) / len;
        const z = az + (dz * u - dx * depth) / len;
        const h = (depth === 42 ? 11 : 18) + sin(x * 0.04 + z * 0.053) * 3 + cos(x * 0.16 - z * 0.13) * 1.45;
        const opening =
          T.MathUtils.smoothstep(Math.hypot(x - leifeng[0], z - leifeng[1]), 88, 137) *
          (z < -1500 ? T.MathUtils.smoothstep(Math.abs(x - 940), 15, 34) : 1);
        const k = xyz.length / 3;
        xyz.push(x, -1.7, z, x, h * opening, z);
        st.push(u / (depth === 42 ? 34 : 51), 0, u / (depth === 42 ? 34 : 51), 1);
        if (j < n) idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
        if (depth === 42 && opening > 0.4 && rand() < 0.58) {
          const shift = 8 + rand() * 15;
          const size = (7 + rand() * 9) * opening;
          copses.add(
            x - (dz * shift) / len,
            -1.6,
            z + (dx * shift) / len,
            size * 1.23,
            size,
            0xc9e0c8,
            rand() < 0.18,
          );
        }
      }
    }
  }
  canopy.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  canopy.setAttribute("uv", new T.Float32BufferAttribute(st, 2));
  canopy.setIndex(idx);
  grove.side = T.DoubleSide;
  group.add(new T.Mesh(canopy, grove));

  const [tx, tz] = leifeng;
  const pagoda = createPagoda(environment.uniforms.night);
  pagoda.position.set(tx, 29, tz);
  pagoda.traverse((node) => {
    if (node instanceof T.Mesh && node.material.emissive) node.material.emissive.set(0x231b14);
  });
  pagoda.rotation.y = Math.PI + 0.43;
  group.add(pagoda);
  group.add(pagodaHill(environment.trees, land.map!));
  headland(423, -1364, 141, 48, 21);
  headland(525, -1247, 70, 40, 8);
  // The garden north of the court backs onto the wooded foot of Gushan.
  headland(586, -1249, 64, 29, 15);
  headland(618, -1227, 39, 17, 9);
  headland(780, -273, 29, 16, 4);
  headland(302, -166, 40, 29, 5);
  group.add(copses.mesh(environment.trees));
  const tower = createBaochu(environment.uniforms.night);
  tower.position.set(baochu[0], summitY, baochu[1]);
  group.add(tower);
  return { group, ridge: () => ridgeGarden(environment.trees, relief.height) };
}
