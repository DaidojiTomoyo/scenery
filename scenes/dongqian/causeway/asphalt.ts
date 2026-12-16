import * as T from "three";
import { randomSource } from "@/shared/random";

// One aggregate sample for the road, the bridge decks and their pale
// marginal courses. The path UVs carry real distances along the centreline.
export function asphalt() {
  const n = 512;
  const rand = randomSource(7233);
  const texels = new Uint8ClampedArray(n * n * 4);
  for (let i = 0; i < texels.length; i += 4) {
    const light = rand();
    const chip = light < 0.065 ? -30 : light > 0.953 ? 36 : 0;
    const v = 103 + chip + (rand() - 0.5) * 31;
    texels[i] = v + rand() * 6;
    texels[i + 1] = v + rand() * 5;
    texels[i + 2] = v + rand() * 4;
    texels[i + 3] = 255;
  }
  const map = new T.DataTexture(new Uint8Array(texels.buffer), n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 8;
  map.generateMipmaps = true;
  map.userData.paving = true;
  map.needsUpdate = true;
  const road = new T.MeshLambertMaterial({ map });
  road.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      float x=vMapUv.x;
      float joint=min(x,1.-x);
      float aa=max(fwidth(x),.00018);
      float y=vMapUv.y*3.6;
      vec2 st=vec2(x*5.8,y);
      float track=smoothstep(.15,.55,abs(joint-.357)*3.);
      vec3 aggregate=texture2D(map,st*.78).rgb;
      vec3 surface=diffuseColor.rgb*(.90+.09*track)+.31*aggregate;
      float band=1.-smoothstep(.024-aa,.024+aa,joint);
      float cut=abs(fract(y*.92)-.5);
      float gap=1.-smoothstep(.001,.005+fwidth(y),cut);
      vec3 edge=vec3(.42,.431,.412)+aggregate-.13*gap;
      diffuseColor.rgb=mix(surface,edge,band);
      diffuseColor.rgb*=.75+.25*smoothstep(.0,.045,joint);
    `,
    );
  };
  return road;
}
