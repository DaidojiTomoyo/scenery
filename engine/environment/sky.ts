export const skyRadiance = /* glsl */ `
  uniform vec3 sun, zenith, haze, radiance;
  uniform sampler2D clouds, waves;
  uniform float clock, night, rain;

  vec3 sampleSky(vec3 d, float longitude) {
    float height = max(0., d.y);
    float r = length(d-sun);
    float lowSun = 1. - smoothstep(.12, .6, sun.y);
    float light = exp(-r*r * 5.5);
    vec3 col;

    // The clear-sky red channel decreases with elevation. Use the residual
    // cloud density to relight the same wisps at dawn, noon and sunset.
    float v = min(1.,height * 1.42);
    vec2 uv = vec2(longitude * 4. + .43 + clock * .00038, v);
    float clear = .62 - .76*v + .2*v*v;
    float density = clamp((texture2D(clouds,uv).r-clear)*3.4,0.,1.);
    density *= smoothstep(.01,.15,v) * (1.-smoothstep(.72,1.,v));

    if(rain>.5) {
      vec2 layer = d.xz * .053 / (height+.19) + vec2(.00031,-.00017)*clock;
      float billow = texture2D(waves,layer).b;
      billow += texture2D(waves,layer*2.59).b*.51;
      billow += texture2D(waves,layer*6.7).b*.23;
      col = mix(haze,zenith,1.-exp(-height*4.3));
      col += vec3(.76,.85,.92)*(.105*density+.245*(billow-.88))*smoothstep(.02,.28,height);
      col += vec3(.18,.16,.13)*light;
    } else if(night > .5) {
      // Fixed points on the celestial sphere, dimmed below the cloud belt.
      vec3 grid = d * 79.;
      vec3 cell = floor(grid);
      float seed = fract(sin(dot(cell,vec3(64.3,8.83,27.06)))*4273.);
      float size = length(fract(grid)-.5);
      float star = smoothstep(.85,1.,seed)*(1.-smoothstep(.018,.115,size));
      float veil = smoothstep(.11,.39,height) * (1.-density);
      col = mix(haze,zenith,1.-exp(-height*5.8));
      col += vec3(.035,.069,.132)*exp(-r*r*5.2);
      col += star*veil*(.17+.04*sin(2.*clock+seed*60.));
      // Soft silver lining, scattering and a warmer lunar disc.
      vec3 cirrus = mix(vec3(.037,.055,.103), vec3(.21,.26,.33),light);
      col = mix(col,cirrus,density*.49);
      col += vec3(.71,.85,1.)*(.004/(r+.014)+.6*exp(-35.*r));
      if(r<.017){
        vec2 p=(d.xy-sun.xy)/.014;
        float mare = texture2D(clouds,.5+p*.21).r;
        float edge = 1.-smoothstep(.0126,.0142,r);
        col = mix(col,vec3(2.9,2.54,1.96)*(.53+mare*.87),edge);
      }
    } else {
      col = mix(haze,zenith,1.-exp(-height * 6.2));
      col += radiance * light * (.1 + .23 * lowSun);
      vec3 cloud = mix(vec3(.95,1.04,1.17),radiance * (1.4 + light),.24 + .72*lowSun);
      col = mix(col,cloud,density * .87);
      // Forward scattering, aureole and the small solar disc.
      col += radiance * (.016/(r+.035) + .57*exp(-12.*r) + 1.62*exp(-65.*r));
      col += vec3(1.,.36,.075)*lowSun * (1.38*exp(-13.*r) + .18*light);
      col += vec3(8.,7.,5.) * (1.-smoothstep(.0065,.0082,r));
    }
    return col;
  }
`;

export const skyFragment = /* glsl */ `
  ${skyRadiance}
  varying vec3 ray;
  varying float longitude;
  void main() {
    gl_FragColor = vec4(sampleSky(normalize(ray),longitude),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
