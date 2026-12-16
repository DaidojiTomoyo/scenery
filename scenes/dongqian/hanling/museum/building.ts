import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";
import { skyRadiance } from "@/engine/environment/sky";
import { Joinery, between, lift, point } from "@/models/joinery";
import { cafe, gallery } from "./plan";
import { museumRoof } from "./roof";

const dark = 0x303439,
  metal = 0x686d70,
  pale = 0xb3bfbd,
  light = 0xffdb91;
const blue = 0x8398a9;

// The roof exposes many small panes at different angles. Give them one
// inexpensive sky reflection, without another camera / render of the lake.
function glazing(panes: Joinery, sky: Environment["uniforms"]) {
  const windows = panes.mesh(false);
  windows.material.onBeforeCompile = (shader) => {
    const { sun, zenith, haze, radiance, clouds, waves, clock, night, rain } = sky;
    Object.assign(shader.uniforms, { sun, zenith, haze, radiance, clouds, waves, clock, night, rain });
    // Project opposite panes into the two facing walls of the walk so the
    // sky disappears in the covered part. The building is rigidly placed.
    const corridor = "varying vec3 vPane; varying vec3 vIncident;\n";
    shader.vertexShader =
      corridor +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       vPane = position;
       vIncident = ((modelMatrix*vec4(position,1.)).xyz-cameraPosition)*mat3(modelMatrix);`,
      );
    shader.fragmentShader =
      corridor +
      skyRadiance +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = transformDirectionByInverseViewMatrix(reflect(-eye,normal),viewMatrix);
      float angle = dot(ray.xz, vec2(.86,.51));
      float ridge = .062+.019*sin(13.*angle)+.014*sin(31.*angle)+.007*cos(69.*angle);
      float sky = smoothstep(ridge-.005,ridge+.007,ray.y);
      float shore = smoothstep(-.027,.006,ray.y+.012*sin(39.*angle));
      float grazing = 1.-abs(dot(eye,normal));
      // Mirror the same sphere, cloud layer, daylight and weather as the
      // rest of the scene. Vary the tint slightly between adjacent panes.
      float pane = floor((vPane.x+.42)/1.7);
      float tint = .91+.15*fract(77.371*sin(pane));
      float brightness = (.155 + 1.62*diffuseColor.r + .43*grazing*grazing)*tint;
      float longitude = fract(atan(ray.z,-ray.x)/6.2831853);
      vec3 skyColor = sampleSky(ray,longitude);
      vec3 ground = mix(vec3(.135,.194,.26),vec3(.061,.099,.117),shore);
      vec3 reflection = brightness*mix(ground,skyColor,sky);
      if (abs(abs(vPane.x+6.3)-3.) < .004 && vPane.y < 5.2) {
        vec2 opposite = vPane.yz + 6.*vIncident.yz/max(.001,abs(vIncident.x));
        float covered = 1.-smoothstep(14.,16.3,abs(opposite.y+2.72));
        float bay = smoothstep(.004,.064,abs(fract(opposite.y/1.7)-.5));
        vec3 walk = vec3(.038,.062,.087)*(.48+bay*.52);
        walk += vec3(.087,.094,.104)*(1.-smoothstep(-.38,.12,opposite.x));
        walk *= 1.-.46*smoothstep(4.96,5.26,opposite.x);
        reflection = mix(reflection,walk,covered);
      }
      float led = exp(-7.*abs(fract((vPane.y-.2)/2.95)-.76));
      float bayLight = .7 + .48*fract(6.9*sin(pane+floor(vPane.y/2.95)));
      vec3 warm = vec3(.58,.248,.075)*(bayLight+led)*diffuseColor.r;
      outgoingLight = mix(reflection+.11*outgoingLight,warm+.20*reflection,night);
      #include <opaque_fragment>
      `,
      );
  };
  return windows;
}

// The two halls have independent ground-floor outlines and opposing
// entrances in the covered walk. A pair of rails frames the door leaves.
function entrance(m: Joinery, panes: Joinery, x: number, side: number) {
  const at = (z: number, y: number, r = 0) => point(x + side * r, y, z - 1.1);
  const width = 2.42;
  for (const dir of [-1, 1]) {
    for (const z of [0, 1.16]) {
      const u = dir * z,
        v = dir * (z === 0 ? 1.16 : width);
      panes.face(at(u, 0.039), at(v, 0.039), at(v, 3.17), at(u, 3.17), 0x9eabb4);
      m.beam(at(v, 0), at(v, 3.22), z === 0 ? 0.067 : 0.151, dark);
      m.beam(at(u, 0.089, 0.03), at(v, 0.089, 0.03), 0.085, metal);
      m.beam(at(u, 1.261, 0.012), at(v, 1.261, 0.012), 0.021, pale);
    }
    const grip = dir * 0.129;
    m.pole(at(grip, 0.74, 0.118), at(grip, 1.81, 0.118), 0.022, pale);
    for (const y of [0.861, 1.69]) m.pole(at(grip, y), at(grip, y, 0.118), 0.015, metal);
  }
  m.beam(at(0, 0), at(0, 3.24), 0.043, metal);
  m.beam(at(-width, 3.23), at(width, 3.23), 0.195, dark);
  m.face(at(-width, 3.22), at(width, 3.22), at(width, 5.652), at(-width, 5.652), metal, 0, "stone");
  m.beam(at(-width, 3.35, 0.082), at(width, 3.35, 0.082), 0.043, light);
}

function walls(m: Joinery, panes: Joinery, ring: typeof cafe, base = 0) {
  const roofLine = (x: number) => {
    if (base) return Math.min(12.1, 17.04 - 0.437 * Math.abs(7.4 - x), 5.73 + 0.813 * (28 - x));
    return Math.min(5.65, 3.09 + 0.425 * (28 - Math.abs(x)));
  };
  function curtain(a: T.Vector3, b: T.Vector3) {
    const n = Math.max(1, Math.round(a.distanceTo(b) / 1.71));
    for (let i = 0; i < n; i++) {
      const p = between(a, b, i / n),
        q = between(a, b, (i + 1) / n);
      const r = q.clone().setY(roofLine(q.x)),
        s = p.clone().setY(roofLine(p.x));
      panes.face(p, q, r, s, base ? blue : 0x465665);
      m.beam(p, s, 0.059, dark);
    }
    m.beam(a, b, base ? 0.137 : 0.088, metal);
  }
  for (const [i, [x, z]] of ring.entries()) {
    const [u, v] = ring[(i + 1) % ring.length];
    const a = point(x, base, z),
      b = point(u, base, v);
    if (!base && x === u && (x === -3.3 || x === -9.3)) {
      const side = x === -9.3 ? 1 : -1;
      curtain(a, point(x, 0, -1.1 - side * 2.42));
      curtain(point(x, 0, -1.1 + side * 2.42), b);
      entrance(m, panes, x, side);
    } else curtain(a, b);
  }
}

function passage(m: Joinery, panes: Joinery) {
  const ceiling = (x: number, z: number) => point(x, 5.1, z);
  m.face(
    ceiling(-9.4, -18.4),
    ceiling(-3.2, -18.4),
    ceiling(-3.2, 13.9),
    ceiling(-9.4, 13.9),
    0x686f70,
    0,
    "stone",
  );
  for (let j = 0; j < 18; j++) {
    const z = -18.3 + 1.83 * j;
    m.beam(ceiling(-9.32, z), ceiling(-3.28, z), 0.041, dark);
    if (j % 2 === 1)
      for (const x of [-8.44, -4.16]) {
        const lamp = lift(ceiling(x, z), -0.041);
        m.turn(lamp, 8, light, [0, 0.108], [0.036, 0.108]);
      }
  }
  for (const [z, v] of [
    [-18.39, -18.39],
    [11.1, 14.8],
  ]) {
    const ridge = point(-6.2, 3.738, (z + v) / 2);
    for (const foot of [point(-9.3, 2.34, z), point(-3.3, 2.43, v)]) {
      panes.face(foot, ridge, lift(ridge, 2), foot.clone().setY(5.73), 0x40505f);
      m.beam(foot, ridge, 0.128, dark);
    }
  }
}

// Freestanding lettering on a light steel armature on the village lawn.
function marker(m: Joinery) {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 272;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = ctx.strokeStyle = "#fffdf5";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = '400 166px "PingFang SC","Microsoft Yahei",sans-serif';
  Array.from("韩岭美术馆").forEach((c, i) => ctx.fillText(c, 400 + 253 * i, 106));
  ctx.font = "500 68px Arial,sans-serif";
  Array.from("HAN LING ART MUSEUM").forEach((c, i) => ctx.fillText(c, 341 + 63 * i, 232));
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    const h = 127 + i * 37;
    ctx.beginPath();
    ctx.moveTo(12, h);
    ctx.lineTo(112, h - 84);
    ctx.lineTo(165, h - 39);
    ctx.lineTo(203, h - 74);
    ctx.lineTo(280, h - 8);
    ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const letters = new T.Mesh(
    new T.PlaneGeometry(7.4, 1.31),
    new T.MeshBasicMaterial({ map, alphaTest: 0.29, side: T.DoubleSide }),
  );
  letters.position.set(-17, 0.876, 23.839);
  for (const x of [-20.12, -18.8, -17.56, -16.33, -15.1, -13.86]) {
    m.beam(point(x, 0, 23.757), point(x, 1.355, 23.757), 0.044, metal);
  }
  for (const h of [0.365, 1.145]) m.beam(point(-20.65, h, 23.793), point(-13.37, h, 23.793), 0.03, metal);
  return letters;
}

export function createMuseum(sky: Environment["uniforms"]): T.Object3D {
  const m = new Joinery(sky.night, (_, c) => (c === light ? 1.36 : 0));
  const panes = new Joinery();
  const roof = museumRoof(m, panes);
  walls(m, panes, cafe);
  walls(m, panes, gallery);
  walls(
    m,
    panes,
    [
      [-18.9, -18.6],
      [-10.8, -16.6],
      [0.58, -15.1],
      [13.9, -11.1],
      [24.1, -8.4],
      [24.1, 16.7],
      [17.9, 16.7],
      [7.4, 14.05],
      [-2.8, 11.4],
      [-10.5, 9.8],
      [-18.9, 6.1],
    ],
    5.6,
  );
  passage(m, panes);
  const sign = marker(m);
  return new T.Group().add(m.mesh(), glazing(panes, sky), roof, sign);
}
