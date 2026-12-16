import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// A travelling ring with a short, weaker wave behind it. Work in world metres
// so ripples stay attached to the lake when walking and when zooming.
export const raindrops = /* glsl */ `
  vec2 impact(vec2 p,float time) {
    vec2 cell = floor(p);
    vec3 q = fract(cell.xyx * vec3(.1031,.103,.0973));
    q += dot(q,q.yzx+33.33);
    vec3 seed = fract((q.xxy + q.yzz)*q.zyx);
    float age = fract(time*(.75+.5*seed.y)+seed.z);
    vec2 delta = fract(p) - .5 - .29*(seed.xy-.5);
    float dist=length(delta);
    float phase = (dist-(.19+.15*seed.x)*age)*88.;
    float wave = sin(phase)*exp(-.057*phase*phase);
    return wave*(1.-age)*(.42+.58*seed.z)*delta/(dist+.01);
  }
`;

// Roofs can block drops without keeping an exposed deck completely dry.
export type RainCover = {
  dryDecks: readonly (readonly [
    x: number,
    z: number,
    halfWidth: number,
    halfDepth: number,
    angle?: number,
  ])[];
  roundRoofs: readonly (readonly [x: number, z: number, radius: number])[];
  squareRoofs: readonly (readonly [x: number, z: number, halfWidth: number])[];
};

// Bake scene coordinates into the shader once, without adding per-frame uniforms.
function roofMasks(cover: RainCover) {
  const offset = (x: number, z: number) => `(point-vec2(${x},${z}))`;
  const dry = cover.dryDecks.map(([x, z, w, d, angle]) => {
    let p = offset(x, z);
    if (angle) {
      const c = Math.cos(angle).toFixed(7),
        s = Math.sin(angle).toFixed(7);
      p = `mat2(${c},${s},${(-Math.sin(angle)).toFixed(7)},${c})*${p}`;
    }
    return `edge=min(edge,rectangle(${p},vec2(${w},${d})));`;
  });
  const roofs = [
    ...cover.roundRoofs.map(([x, z, r]) => `length(${offset(x, z)})<${r.toFixed(4)}`),
    ...cover.squareRoofs.map(([x, z, w]) => `rectangle(${offset(x, z)},vec2(${w}))<0.`),
    "covered(point)>.04",
  ];
  return /* glsl */ `
    float rectangle(vec2 offset,vec2 extent){
      vec2 delta=abs(offset)-extent;
      return max(delta.x,delta.y);
    }
    float covered(vec2 point){
      float edge=1.;
      ${dry.join("\n")}
      return 1.-smoothstep(-.74,.05,edge);
    }
    bool underRoof(vec2 point){
      return ${roofs.join(" || ")};
    }
  `;
}

// Thin drops fall through a fixed volume in world space, wrapped around
// the walker. They are depth-tested against the scene, including the trees.
function drizzle(clock: { value: number }, mobile: boolean, shelter: string) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  geometry.instanceCount = mobile ? 2900 : 6200;
  const material = new T.ShaderMaterial({
    uniforms: { clock },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float clock;
      ${shelter}
      varying float alpha;
      varying vec2 st;
      void main() {
        float k=float(gl_InstanceID)+1.;
        vec3 seed=fract(k*vec3(.75487767,.5698403,.43891));
        vec3 speed=vec3(-.8,-6.2-2.8*seed.z,.38);
        vec3 size=vec3(20.,10.,20.);
        vec3 p=mod(seed*size+speed*clock-cameraPosition,size)-size*.5+cameraPosition;
        float distanceToEye=length(p-cameraPosition);
        float fade=smoothstep(.85,2.1,distanceToEye)*(1.-smoothstep(5.,10.,distanceToEye));
        bool roof=underRoof(p.xz);
        alpha=fade*mix(.15,.52,seed.x)*smoothstep(.0,.15,p.y);
        if (roof && p.y<4.) alpha=0.;
        st=position.xy;
        vec4 eye=viewMatrix*vec4(p+position.y*speed*.008,1.);
        eye.x+=position.x*(.0015+.00091*distanceToEye);
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float alpha;
      varying vec2 st;
      void main(){
        gl_FragColor=vec4(.84,.90,.94,alpha*(1.-abs(st.x))*(1.-st.y*st.y));
      }
    `,
  });
  material.forceSinglePass = true;
  const drops = new T.Mesh(geometry, material);
  drops.frustumCulled = false;
  drops.renderOrder = 4;
  return drops;
}

type Scalar = { value: number };
export function rainEffects(
  mobile: boolean,
  lake: Reflector,
  rain: Scalar,
  clock: Scalar,
  granite: T.Texture,
  cover: RainCover,
) {
  const shelter = roofMasks(cover);
  const drops = drizzle(clock, mobile, shelter);
  const plane = new Reflector(new T.PlaneGeometry(1, 1), {
    textureWidth: mobile ? 384 : 704,
    textureHeight: mobile ? 320 : 448,
    multisample: 0,
  });
  plane.position.y = 0.706;
  plane.rotation.x = -Math.PI / 2;
  plane.frustumCulled = false;
  plane.renderOrder = -1;
  const surface = plane.material as T.ShaderMaterial;
  surface.colorWrite = surface.depthWrite = false;
  const mirror = plane.getRenderTarget().texture;
  mirror.generateMipmaps = true;
  mirror.minFilter = T.LinearMipmapLinearFilter;
  const puddles = { value: null as T.Texture | null };
  const reflecting = { value: 0 };
  const uniforms = {
    rain,
    clock,
    reflecting,
    granite: { value: granite },
    puddles,
    wetProjection: surface.uniforms.textureMatrix,
  };
  const render = plane.onBeforeRender.bind(plane);

  // A shallow second mirror clips the bank just above the paving. Never
  // sample the active target, nor render a reflection of another reflection.
  plane.onBeforeRender = (renderer, scene, camera, ...args) => {
    if (camera.position.y < 0) return;
    const lakeVisible = lake.visible,
      showDrops = drops.visible;
    lake.visible = drops.visible = false;
    puddles.value = null;
    reflecting.value = 0;
    try {
      render(renderer, scene, camera, ...args);
    } finally {
      lake.visible = lakeVisible;
      drops.visible = showDrops;
      puddles.value = mirror;
      reflecting.value = 1;
    }
  };

  const treated = new WeakSet<T.Material>();
  // Blender buildings have baked vertex colours and no UVs. Orient the
  // mineral pattern to each face, stretching it along the grain on timber.
  function weatherBuilding(mat: T.MeshStandardMaterial) {
    if (treated.has(mat) || !mat.vertexColors || mat.map || mat.emissive.getHex() !== 0) return;
    treated.add(mat);
    const previous = mat.onBeforeCompile.bind(mat);
    const key = mat.customProgramCacheKey() + "-weathered";
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (shader, renderer) => {
      previous(shader, renderer);
      shader.uniforms.granite = uniforms.granite;
      shader.uniforms.rain = rain;
      shader.vertexShader =
        "varying vec3 masonry, axis;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        masonry=position;
        axis=abs(normal);
      `,
        );
      shader.fragmentShader =
        "varying vec3 masonry, axis; uniform float rain; uniform sampler2D granite;\n" +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
        #include <color_fragment>
        vec2 stoneUV = axis.y>max(axis.x,axis.z) ? masonry.xz : vec2(axis.x>axis.z?masonry.z:masonry.x,masonry.y);
        float timber = smoothstep(.6,1.55,diffuseColor.r/(.015+diffuseColor.g));
        vec2 scale = mix(vec2(.82),vec2(1.63,.205),timber);
        float patina = texture2D(granite,stoneUV*scale).g-.606;
        float stain = texture2D(granite,stoneUV*vec2(.26,.074)).r-.63;
        float base = 1.-smoothstep(.04,1.,masonry.y + stain*.74);
        diffuseColor.rgb *= clamp(1.+1.15*patina+.43*stain,.6,1.4);
        diffuseColor.rgb *= mix(vec3(1.),vec3(.67,.74,.70),base);
        diffuseColor.rgb *= 1.-rain*(.05+.16*axis.y+.12*base);
      `,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor-.14*timber+.25*patina-rain*(.08+.24*axis.y),.32,.96);
      `,
          );
    };
  }

  function finish(mat: T.MeshLambertMaterial) {
    const type = mat.map?.userData;
    if (!type || !(type.paving || type.bridge || type.deck || type.rock) || treated.has(mat)) return;
    treated.add(mat);
    const existing = mat.onBeforeCompile.bind(mat);
    const cacheKey = mat.customProgramCacheKey() + JSON.stringify(type);
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader, renderer) => {
      existing(shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        "varying vec3 surfacePoint;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
        #include <project_vertex>
        vec4 localPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          localPoint=instanceMatrix*localPoint;
        #endif
        surfacePoint=(modelMatrix*localPoint).xyz;
      `,
        );
      shader.fragmentShader =
        /* glsl */ `
        varying vec3 surfacePoint;
        uniform sampler2D granite,puddles;
        uniform mat4 wetProjection;
        uniform float rain,clock,reflecting;
        ${shelter}
        ${raindrops}
        #define STONE ${type.deck ? 0 : 1}
        #define WALKWAY ${type.rock ? 0 : 1}
        #define CUT_BLOCKS ${type.bridge ? 1 : 0}
      ` +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
        #include <map_fragment>
        vec2 worldUV=surfacePoint.xz;
        #if STONE
          vec2 grainUV=worldUV*.84;
          #if CUT_BLOCKS
            grainUV=vMapUv*1.56;
          #elif !WALKWAY
            grainUV=vMapUv;
          #endif
          vec3 grain=texture2D(granite,grainUV).rgb;
          vec3 stone=clamp((grain-vec3(.632,.605,.572))*1.44+1.,.4,1.48);
          diffuseColor.rgb*=stone;
        #endif
        #if WALKWAY
          float recess=smoothstep(.052,.29,diffuseColor.g);
          float exposure=1.-covered(worldUV);
          diffuseColor.rgb*=1.-rain*.33*exposure;
        #else
          float wet=1.-smoothstep(.05,.59,surfacePoint.y+.19*grain.g);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.43,.53,.39),wet);
          diffuseColor.rgb*=1.-rain*.22;
        #endif
      `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
        #if WALKWAY
          if(cameraPosition.y>0.){
            vec3 dir=normalize(vViewPosition);
            float grazing=pow(1.-max(0.,dot(dir,normal)),3.);
            // Thin films collect unevenly across individual slabs and break
            // up around chipped joints. Dry stone has a subdued sky sheen.
            outgoingLight+=reflectedLight.indirectDiffuse*grazing*.24;
            if(rain>.5){
              vec2 warp=texture2D(granite,worldUV*.26).rg-.6;
              float height=texture2D(granite,worldUV*.115+warp*.051,2.5).g;
              float coverage=smoothstep(.47,.67,height)*(.38+.62*recess)*exposure;
              float groundMask=reflecting*(1.-smoothstep(.04,.48,abs(surfacePoint.y-.665)));
              float dist=length(vViewPosition);
              vec2 drop=vec2(0.);
              if(dist<14.) {
                drop=impact(worldUV*2.87,clock*1.95)*coverage*(1.-smoothstep(5.,14.,dist));
                warp+=drop*.57;
              }
              vec4 proj=wetProjection*vec4(worldUV.x,-worldUV.y,0.,1.);
              vec2 reflectionUV=clamp(proj.xy/max(.01,proj.w)+warp*vec2(.012,.049),.01,.99);
              vec3 sheen=texture2D(puddles,reflectionUV,1.9-coverage).rgb;
              float f=(.085+.46*grazing)*(.31+.88*coverage);
              outgoingLight=mix(outgoingLight,mix(vec3(.48,.55,.59),sheen,groundMask),f);
              outgoingLight+=vec3(.16,.20,.22)*length(drop);
            }
          }
        #endif
        #include <opaque_fragment>
      `,
          );
    };
  }

  return {
    plane,
    drops,
    apply(root: T.Object3D) {
      root.traverse((item) => {
        if (!(item instanceof T.Mesh)) return;
        if (item.material instanceof T.MeshLambertMaterial) finish(item.material);
        else if (item.material instanceof T.MeshStandardMaterial) weatherBuilding(item.material);
      });
    },
    update(sailing: boolean) {
      plane.visible = rain.value > 0 && !sailing;
      drops.visible = rain.value > 0;
      if (!plane.visible) {
        puddles.value = null;
        reflecting.value = 0;
      }
    },
  };
}
