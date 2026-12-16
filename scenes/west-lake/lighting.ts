import * as T from "three";
import type { Pavilion } from "@/models/architecture/pavilion";
import { lamplight } from "@/models/materials/lamplight";

type Night = { value: number };
type Lamp = [number, number, number];

const house: Lamp[] = [];
for (const s of [-1, 1]) {
  for (const x of [-3.6, -1.59, 1.59, 3.6]) house.push([x, 2.63, s * 4.03]);
  for (const x of [-4.9, 4.9]) house.push([x, 6.31, s * 3.8]);
}
const pavilion: Lamp[] = [
  [-1.42, 2.83, 2.15],
  [1.42, 2.83, 2.15],
];

// Depth-tested aureoles in camera space. The same tiny batch works in the
// mirrored view, where the water shader breaks up each glow into ripples.
function halos(lamps: Lamp[], size: number, night: Night) {
  const material = new T.ShaderMaterial({
    uniforms: { night, spread: { value: size } },
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float spread;
      varying vec2 st;
      void main() {
        vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        // The side openings face away from the viewer near the silhouette.
        if(spread<1.2){
          vec3 radial=normalize(mat3(modelViewMatrix)*vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z));
          center.xy+=position.xy*spread*smoothstep(.24,.85,dot(radial,-normalize(center.xyz)));
        } else center.xy += position.xy*spread;
        center.z += spread*.14;
        st=uv-.5;
        gl_Position=projectionMatrix*center;
      }
    `,
    fragmentShader: `
      uniform float night;
      varying vec2 st;
      void main() {
        float d=dot(st,st);
        float glow=exp(-24.*d)*.18+exp(-135.*d)*.36;
        gl_FragColor=vec4(1.,.407,.098,glow*night);
      }
    `,
  });
  const batch = new T.InstancedMesh(new T.PlaneGeometry(), material, lamps.length);
  lamps.forEach((lamp, i) => batch.setMatrixAt(i, new T.Matrix4().makeTranslation(...lamp)));
  return batch;
}

// Turned paper shades over fine ribs, bronze caps and a silk tassel.
function lanterns(points: Lamp[], hanger: number, night: Night) {
  const profile = [
    [0, -0.58],
    [0.026, -0.58],
    [0.012, -0.376],
    [0.04, -0.35],
    [0.022, -0.324],
    [0.089, -0.316],
    [0.095, -0.278],
    [0.11, -0.268],
    [0.17, -0.21],
    [0.211, -0.105],
    [0.216, 0.0],
    [0.211, 0.105],
    [0.17, 0.21],
    [0.11, 0.268],
    [0.095, 0.278],
    [0.089, 0.316],
    [0.012, 0.316],
    [0.012, hanger],
    [0, hanger],
  ];
  const geo = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    48,
  );
  const tint = new T.Color(),
    colors: number[] = [];
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const row = i % profile.length,
      rib = Math.floor(i / profile.length) % 2;
    const silk = row >= 7 && row <= 13;
    tint.setHex(silk ? 0xf13616 : row <= 4 ? 0x981c10 : 0xaa6d22);
    if (silk) tint.multiplyScalar((1 - 0.39 * rib) * (1 - Math.abs(profile[row][1]) * 1.48));
    colors.push(tint.r, tint.g, tint.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      "uniform float night;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
      totalEmissiveRadiance += night * vec3(2.7,.355,.026) * max(0.,diffuseColor.r-3.*diffuseColor.g);
    `,
      );
  };
  const lamps = new T.InstancedMesh(geo, mat, points.length);
  points.forEach((point, i) => lamps.setMatrixAt(i, new T.Matrix4().makeTranslation(...point)));
  lamps.receiveShadow = true;
  return new T.Group().add(lamps, halos(points, 2.4, night));
}

export function lightWestHall(hall: Pavilion, night: Night) {
  // This version has local lantern light, while the other pavilions share the daytime material.
  hall.material = hall.material.clone();
  const points: Lamp[] = [[0, 2.86, 0]];
  lamplight(hall, points, night, 2.7);
  hall.add(lanterns(points, 1.34, night));
}

function lightEntrance(model: T.Group, night: Night) {
  // Compute falloff in the plane of the plaster. Interpolating between the
  // sparse corners of the arch would spread light over entire wall panels.
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const mat = node.material as T.MeshStandardMaterial;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.vertexShader =
        "varying vec3 wall;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nwall=position;");
      shader.fragmentShader =
        "uniform float night; varying vec3 wall;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `
        vec3 offset=vec3(abs(wall.x),wall.y,wall.z)-vec3(2.12,3.03,-.512);
        float d=dot(offset,offset);
        float light=exp(-d*.4)/(.55+d)*(1.-smoothstep(-.04,.24,wall.z));
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.355,.088)*light*night;
      `,
        );
    };
  });
  model.add(
    lanterns(
      [
        [-2.12, 3.03, -0.512],
        [2.12, 3.03, -0.512],
      ],
      1.15,
      night,
    ),
  );
}

export function illuminate(model: T.Group, site: string, night: Night) {
  if (site === "moon-gate") return lightEntrance(model, night);
  if (site === "santan") {
    // The small luminous core is entirely inside the hollow stone body.
    const fire = new T.Mesh(
      new T.SphereGeometry(0.32, 16, 12),
      new T.MeshBasicMaterial({ color: new T.Color(8, 2.25, 0.31) }),
    );
    fire.position.y = 0.795;
    const holes: Lamp[] = Array.from({ length: 5 }, (_, i) => {
      const a = (i * Math.PI * 2) / 5;
      return [0.46 * Math.cos(a), 0.795, -0.46 * Math.sin(a)];
    });
    const light = new T.Group().add(fire, halos(holes, 1.14, night));
    light.name = "flame";
    model.add(light);
    return;
  }
  if (site !== "library" && site !== "imperial") return;
  const lamps = site === "library" ? house : pavilion;
  model.traverse((item) => {
    if (!(item instanceof T.Mesh)) return;
    const mat = item.material as T.MeshStandardMaterial;
    if (mat.name === "LibraryWindows" || mat.name === "LibraryLanterns" || mat.name === "silk") {
      mat.emissive.setHex(mat.name === "LibraryWindows" ? 0xffb45c : 0xff420e);
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.night = night;
        shader.fragmentShader =
          "uniform float night;\n" +
          shader.fragmentShader.replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= night*(.44 + 1.33*diffuseColor.r);",
          );
      };
    } else lamplight(item, lamps, night, 1.35);
  });
  model.add(halos(lamps, 2.8, night));
}
