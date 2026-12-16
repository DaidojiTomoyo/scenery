import * as T from "three";
import { randomSource } from "@/shared/random";
import { raindrops } from "./rain";

// A periodic, smooth height field. Store its derivatives so refracted highlights
// follow continuous wave crests even on devices with a low drawing resolution.
export function slopes() {
  const size = 256;
  const rand = randomSource(572);
  const noise = Float32Array.from({ length: size * size }, () => rand() - 0.5);
  const row = new Float32Array(noise.length);
  const field = new Float32Array(noise.length);
  const index = (x: number, y: number) => (x & 255) + (y & 255) * size;
  // Separable binomial blur with wraparound at the texture edges.
  const kernel = [1, 6, 15, 20, 15, 6, 1];
  for (let i = 0; i < noise.length; i++) {
    const x = i % size,
      y = i >> 8;
    for (let j = 0; j < 7; j++) row[i] += (noise[index(x + j - 3, y)] * kernel[j]) / 64;
  }
  for (let i = 0; i < noise.length; i++) {
    const x = i % size,
      y = i >> 8;
    for (let j = 0; j < 7; j++) field[i] += (row[index(x, y + j - 3)] * kernel[j]) / 64;
  }
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < noise.length; i++) {
    const x = i % size,
      y = i >> 8;
    pixels[4 * i] = 127.5 + (field[index(x + 1, y)] - field[index(x - 1, y)]) * 640;
    pixels[4 * i + 1] = 127.5 + (field[index(x, y + 1)] - field[index(x, y - 1)]) * 640;
    // Reuse the height field for seamless cloud layers in overcast weather.
    pixels[4 * i + 2] = 127.5 + field[i] * 830;
    pixels[4 * i + 3] = 255;
  }
  const map = new T.DataTexture(new Uint8Array(pixels.buffer), size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export const waterShader = {
  uniforms: {
    ...T.UniformsLib.lights,
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
  },
  vertexShader: /* glsl */ `
    varying vec4 mirror;
    varying vec3 pos;
    #include <common>
    #include <shadowmap_pars_vertex>
    uniform mat4 textureMatrix;
    void main(){
      mirror = textureMatrix * vec4(position,1.);
      vec4 worldPosition = modelMatrix * vec4(position,1.);
      vec3 transformedNormal = normalMatrix * normal;
      pos = worldPosition.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
      #include <shadowmap_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec4 mirror;
    varying vec3 pos;
    #include <common>
    #include <bsdfs>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform sampler2D waves, tDiffuse;
    #ifdef SHORE_SHELTER
      uniform sampler2D shelterMap;
      uniform vec3 shelterTile;
    #endif
    uniform vec4 boat;
    uniform vec3 sun, radiance, waterColor;
    uniform float clock, night, rain;

    ${raindrops}
    vec2 slope(vec2 p) {
      return texture2D(waves,p).rg - .5;
    }

    void main() {
      vec3 eye = cameraPosition-pos;
      float dist = length(eye);
      eye /= dist;
      // Cross two trains of ripples with the longer waves in the wind direction.
      vec2 p = mat2(.86,.51,-.51,.86) * pos.xz;
      float t = clock;
      vec2 n = slope(p * vec2(.012,.028) + t * vec2(.0008,.005));
      n += .8 * slope(p * vec2(.037,.074) - t * vec2(.002,.011));
      n += .65 * slope(pos.xz * vec2(.102,.174) + t * vec2(.013,.026));
      n += .44 * slope(pos.zx * .302 - t * vec2(.034,.011));
      vec2 tilt = mat2(.86,-.51,.51,.86) * (n * vec2(.085,.128));
      #ifdef SHORE_SHELTER
        vec2 cell=(pos.xz-shelterTile.xy)*shelterTile.z+.5;
        float screen=1.-smoothstep(39.,59.,dist);
        float shelter=texture2D(shelterMap,cell).r*screen;
        float wind=texture2D(waves,pos.xz*.0012+vec2(t*.0009,t*.00035)).b;
        tilt*= (.74+.58*wind)*(1.-.66*shelter);
      #endif
      float splash = 0.;
      if(rain>.5 && dist<32.) {
        vec2 rings = impact(pos.xz*1.77,t*1.53)+impact(p*2.7,t*1.76);
        rings *= 1.-smoothstep(7.,32.,dist);
        // A crest reflecting bright sky has a dark trough just behind it.
        splash = dot(rings,eye.xz)+.25*length(rings);
        tilt+=rings*.105+n*.018;
      }
      // Bow waves and weaker diverging ripples behind the closest sculling boat.
      vec2 relative = pos.xz-boat.xy;
      if(dot(relative,relative)<156.) {
        vec2 axis = boat.zw;
        vec2 across = vec2(-axis.y,axis.x);
        float behind = 3.72 - dot(relative,axis);
        float side = dot(relative,across);
        float crest = abs(side) - .35*behind;
        float amplitude = smoothstep(0.,2.,behind) * (1.-smoothstep(5.,12.,behind));
        tilt += across * sign(side) * amplitude * exp(-1.6*abs(crest))
              * (.048*sin(crest*10. - t*1.5) + .022*sin(crest*19.-t*2.3));
      }
      vec3 normal = normalize(vec3(tilt.x,1.,tilt.y));
      float facing = max(0.,dot(normal,eye));
      float fresnel = .09 + .83 * pow(1.-facing,3.9);
      vec2 offset = vec2(dot(tilt,vec2(eye.z,-eye.x)),dot(tilt,eye.xz));
      offset *= vec2(.41,.86) * (.65 + min(1.,4./dist));
      vec2 uv = clamp(mirror.xy/mirror.w+offset,.003,.997);
      // Filter warped reflections using the local screen footprint.
      vec3 reflected = texture2D(tDiffuse,uv,-.65).rgb;
      float illumination = getShadowMask();
      vec3 depth = waterColor * (.94 + .56*n.y);
      #ifdef SHORE_SHELTER
        // A muted green suspended load, with still, darker water near the
        // masonry. Keep the reflected colour of the sky at grazing angles.
        float lightLevel=dot(waterColor,vec3(.2126,.7152,.0722));
        vec3 body=lightLevel*vec3(.64,.98,.81);
        depth=mix(depth,body,(1.-night)*.85)*(.90+.21*wind);
        fresnel=mix(fresnel,.035+.87*pow(1.-facing,4.8),.70);
      #endif
      vec3 color = mix(depth,reflected*vec3(.81,.9,.94),fresnel);
      #ifdef SHORE_SHELTER
        color*=1.-.64*smoothstep(.02,1.,shelter);
      #endif
      vec3 halfway = normalize(eye+sun);
      float spec = max(0.,dot(halfway,normal));
      color *= mix(.58,1.,illumination);
      if(rain>.5) {
        color += vec3(.19,.235,.23)*pow(spec,34.);
        color *= 1.-.55*smoothstep(.02,.38,-splash);
        color += vec3(.22,.26,.28)*max(0.,splash);
        color = mix(color,vec3(.385,.448,.46),smoothstep(410.,1430.,dist)*.79);
      } else if (night > .5) {
        // Narrow broken streaks below the moon follow the same wave normals.
        color += illumination * radiance * (4.8*pow(spec,3600.)+.13*pow(spec,300.));
      } else {
        color += illumination * radiance * (6.5*pow(spec,2300.)+.32*pow(spec,145.));
      }
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};
