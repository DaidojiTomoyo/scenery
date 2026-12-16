import * as T from "three";
import { randomSource } from "@/shared/random";
import type { Environment } from "@/engine/environment/atmosphere";

type Weather = Environment["uniforms"];

// Small, depth-tested wisps over the flower beds. Wind advects two scales
// of the lake's noise field. The viewer can move between the separate banks.
function vapour({ clock, waves, rain, night, sun, mist }: Weather) {
  const mat = new T.ShaderMaterial({
    uniforms: { clock, waves, rain, night, sun, mist },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float clock,rain,night;
      uniform vec3 sun;
      varying vec2 st;
      varying float alpha,phase;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        phase=dot(center.xz,vec2(.521,.983));
        center.x+=sin(phase+clock*.137)*1.43;
        center.y+=sin(phase+clock*.22)*.12;
        vec4 eye=modelViewMatrix*vec4(center,1.);
        vec2 size=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        vec2 offset=size*position.xy;
        eye.xy+=offset;
        float distanceFade=smoothstep(1.,5.,-eye.z)*(1.-smoothstep(64.,100.,-eye.z));
        float fog=mix(.162*(1.-smoothstep(.18,.42,sun.y)),.43,rain)*(1.-night);
        alpha=fog*distanceFade*smoothstep(-.06,.37,center.y+offset.y);
        st=position.xy*2.;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D waves;
      uniform vec3 mist;
      uniform float clock;
      varying vec2 st;
      varying float alpha,phase;
      void main(){
        vec2 uv=st*vec2(.046,.012)+phase*.2;
        float n=texture2D(waves,uv-vec2(.0022,-.00093)*clock).b;
        float w=texture2D(waves,uv*2.31-vec2(.0051,.00079)*clock).b;
        float d=max(0.,1.-dot(st,st));
        gl_FragColor=vec4(mix(mist,vec3(.82,.86,.89),.53),alpha*d*d*(.21+.91*n+.38*w));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const locations = [
    [-6, 8],
    [-3, 11],
    [3.7, 7],
    [10.1, 4],
    [7.5, 10.3],
    [13.8, 17],
    [18, 18.6],
    [-5, 21],
    [4, 22],
    [9, 24],
    [25, 16],
    [26, 23],
    [-4, -6],
    [9, 31],
    [16, 34],
    [-10, 3],
  ];
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), mat, locations.length);
  const rand = randomSource(5713);
  locations.forEach(([x, z], i) => {
    const matrix = new T.Matrix4().makeScale(7 + rand() * 6, 1.62 + rand() * 1.61, 1);
    mesh.setMatrixAt(i, matrix.setPosition(x, 0.62 + rand() * 0.33, z));
  });
  return mesh;
}

// Bodies, compound eyes and two pairs of wings occupy one instanced draw.
// The insect turns along the tangent of its flight, slowing down to hover.
function dragonflies({ clock, night, rain }: Weather) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  function point(x: number, y: number, z: number, hex: number, alpha = 1) {
    positions.push(x, y, z);
    const tint = new T.Color(hex);
    colors.push(tint.r, tint.g, tint.b, alpha);
  }
  function spindle(x: number, z: number, r: number, length: number, hex: number) {
    const start = positions.length / 3;
    for (let j = 0; j <= 4; j++) {
      const a = (j * Math.PI) / 4;
      for (let i = 0; i < 8; i++) {
        const k = start + j * 8 + i,
          next = i === 7 ? k - 7 : k + 1;
        const b = (i * Math.PI) / 4;
        point(
          x + r * Math.sin(a) * Math.cos(b),
          r * Math.sin(a) * Math.sin(b),
          z + 0.5 * length * Math.cos(a),
          hex,
        );
        if (j) indices.push(k - 8, k, next, k - 8, next, next - 8);
      }
    }
  }
  spindle(0, -0.005, 0.007, 0.024, 0xb7350e);
  spindle(0, 0.021, 0.0037, 0.046, 0xfc4614);
  for (const sign of [-1, 1]) {
    spindle(sign * 0.0043, -0.016, 0.0048, 0.01, 0x442316);
    for (const fore of [-1, 1]) {
      const start = positions.length / 3;
      for (let i = 0; i <= 9; i++) {
        const t = i / 9;
        const x = 0.003 + t * 0.057,
          w = 0.007 * Math.sin(t * Math.PI) ** 0.62;
        const z = fore * (0.003 + t * 0.015) - 0.004;
        point(sign * x, 0.004, z - w, 0x73492a, 0.78);
        point(sign * x, 0.005, z, 0xfff7dd, 0.51);
        point(sign * x, 0.004, z + w, 0xd1d8d3, 0.23);
        if (i)
          for (let j = 0; j < 2; j++) {
            const k = start + 3 * i + j;
            indices.push(k - 3, k, k + 1, k - 3, k + 1, k - 2);
          }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += 1.75;
  const material = new T.ShaderMaterial({
    uniforms: { clock, night, rain },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: /* glsl */ `
      uniform float clock,night,rain;
      varying vec4 pigment;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        float phase=dot(center.xz,vec2(1.37,.32));
        float t=clock*.94+phase;
        t+=.87*sin(t);
        vec3 local=position;
        if(color.a<.98){
          float wave=sin(clock*145.+phase+sign(local.z)*.26);
          local.y+=abs(local.x)*(.16+.5*wave);
          local.x*=1.-.13*wave*wave;
        }
        vec2 travel=vec2(1.23*cos(t),.89*cos(2.*t));
        vec2 forward=normalize(travel);
        center.xz+=vec2(1.23*sin(t),.445*sin(2.*t));
        center.y+=.085*sin(clock*3.7+phase)+.072*sin(t);
        center.xz+=local.x*vec2(-forward.y,forward.x)-local.z*forward;
        center.y+=local.y;
        vec4 view=modelViewMatrix*vec4(center,1.);
        pigment=vec4(color.rgb*1.28,color.a*(1.-night)*(1.-rain)*(1.-smoothstep(9.,19.,-view.z)));
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec4 pigment;
      void main(){
        gl_FragColor=pigment;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const locations = [
    [3.21, 1.41, 23.6],
    [-3.8, 1.43, 18.9],
    [-3.44, 1.52, 6.1],
    [4.1, 1.32, 8.5],
    [18.77, 1.44, 17.4],
    [15.6, 1.34, 23],
    [6.4, 1.36, 31.2],
  ];
  const swarm = new T.InstancedMesh(geometry, material, locations.length);
  locations.forEach(([x, y, z], i) => swarm.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z)));
  return swarm;
}

export function pondAir(weather: Weather) {
  const lod = new T.LOD();
  lod.position.set(8, 0, 17);
  const detail = new T.Group().add(vapour(weather), dragonflies(weather));
  detail.position.copy(lod.position).negate();
  lod.addLevel(detail, 0).addLevel(new T.Group(), 115, 0.12);
  return lod;
}
