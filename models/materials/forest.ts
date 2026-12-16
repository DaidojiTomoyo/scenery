import * as T from "three";
import type { Environment } from "@/engine/environment/atmosphere";

// The distant forests need the same sun and haze in the main view and in the
// lake's mirrored camera. Sample the landscape textures before tone mapping.
export function forestMaterial(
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
