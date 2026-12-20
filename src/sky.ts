import * as T from 'three'
import { Form, glow, group, ink, PI } from './graphics'

// Load both horizons alongside the title screen. A failed painting still
// leaves the procedural sky, buildings and playable arena available.
const loader = new T.ImageLoader()
function panorama(name: string) {
  const value = new T.Texture()
  value.colorSpace = T.SRGBColorSpace
  const ready = loader.loadAsync('/art/' + name + '.webp').then(image => {
    value.image = image
    value.needsUpdate = true
  })
  return { value, ready }
}
const sunset = panorama('skyline')
const dusk = panorama('night')
export const skyReady = Promise.allSettled([sunset.ready, dusk.ready])

export const skyTintUniform = { value: new T.Vector3(1.04, 0.99, 1.05) }

// Reconstruct a ray for every pixel. Only the horizon samples the paintings.
// Keep the repeating edges within the open sky on either side of each painting.
export function sky(scene: T.Scene) {
  const backdrop = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthWrite: false,
    uniforms: { sunset, dusk, skyTint: skyTintUniform },
    vertexShader: `
      varying vec3 ray;
      void main() {
        vec2 plane = position.xy / vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        ray = vec3(plane,-1.) * mat3(viewMatrix);
        gl_Position = vec4(position.xy,1.,1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform sampler2D sunset, dusk;
      uniform vec3 skyTint;

      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
        q += dot(q,q.yzx + 33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      vec3 panel(float index, float u, float v) {
        // Cubic compression at the sides keeps the central towers slender.
        float x = u-.5;
        vec2 uv = vec2(.496+x*(.995-.82*x*x),clamp(v,.01,.998));
        // Explicit LOD avoids sampling a different mip along the azimuth wrap.
        if(abs(index) < .5) return textureLod(sunset,uv,0.).rgb;
        // The far side uses the middle distance, without the foreground ads.
        if(index < 0.) uv.x = .225+.49*uv.x;
        if(uv.x<.18 && v<.27) uv.y = .27;
        return textureLod(dusk,uv,0.).rgb;
      }
      void main(){
        vec3 d = normalize(ray);
        float height = d.y;
        float v = .337+1.60*height/max(length(d.xz),.01);
        vec3 color = vec3(.026,.014,.087);
        if (v>.70) {
          // No cylindrical coordinates or texture clamping at the zenith.
          vec2 p = d.xz/max(.18,height);
          float clouds = noise(p*vec2(1.4,3.6))*.68 + noise(p*vec2(4.,8.))*.22
                       + noise(p*vec2(13.,23.))*.1;
          float h = clamp((height-.29)*1.39+.19*(clouds-.5),0.,1.);
          vec3 violet = mix(vec3(.123,.061,.56),vec3(.043,.019,.246),smoothstep(0.,.53,h));
          color = mix(violet,vec3(.006,.009,.085),smoothstep(.23,1.,h));
          color += vec3(.125,.054,.13)*smoothstep(.55,.83,clouds)*(1.-h);
          vec2 grid = d.xz/(1.+height)*80.;
          float star = hash(floor(grid));
          float radius = length(fract(grid)-.5);
          float aa = clamp(length(fwidth(grid)),.025,.45);
          color += vec3(.83,.79,1.)*smoothstep(.968,1.,star)*
            (1.-smoothstep(.0,.045+aa,radius))*.084/aa;
        }
        if(v<1.) {
          float angle = atan(d.x,-d.z)*.477464829+.5;
          float tile = floor(angle+.045);
          float u = angle-tile;
          float sector = tile>1.5 ? -1. : tile;
          vec3 city = panel(sector,u,v);
          if (u<.045) {
            float prev = sector < -.5 ? 1. : sector-1.;
            float width = mix(.009,.045,smoothstep(.44,.7,v));
            city = mix(panel(prev,u+1.,v),city,smoothstep(-width,width,u));
          }
          // Keep just one moon, on the eastern night panel.
          float fade = smoothstep(.858,.998,v);
          if(sector<-.5) fade = max(fade,smoothstep(.71,.86,v)*(1.-smoothstep(.10,.24,abs(u-.433))));
          color = mix(mix(vec3(.018,.009,.064),city,smoothstep(.04,.25,v)),color,fade);
        }
        gl_FragColor = vec4(color * skyTint, 1.);
        #include <colorspace_fragment>
        float grain = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor.rgb += (grain-.5)*1.65/255.;
      }`,
  }))
  backdrop.frustumCulled = false
  backdrop.renderOrder = 100
  scene.add(backdrop)

  // Low-rise buildings supply parallax without obscuring the KLCC skybridge.
  const city = new Form()
  const random = T.MathUtils.seededRandom
  random(736)
  for (let i = 0; i < 58; i++) {
    const a = ((i + .5) * PI) / 29
    const r = 47 + random() * 30
    const x = Math.sin(a) * r, z = -Math.cos(a) * r
    const h = -1.35 + random() * (z < -25 ? 4.35 : 7)
    const w = 3 + random() * 4
    city.box(0x302955, x, h - 34, z, w, 68, w)
      .box(0x242044, x, h + .34, z, w * .64, .74, w * .68)
    if (i % 3 === 0)
      city.box(ink, x, h + 1.35, z, .087, 1.5, .087)
        .neon(0xff536b, x, h + 2.16, z, .162, .18, .162)
    for (let j = 0; j < 28; j++)
      city.neon(j % 5 ? 0x4e4778 : i % 2 ? 0xad6b99 : 0x777bca,
        x, h - .38 - j * .7, z, w+.08, .13, w+.08)
  }
  city.build(scene)
  menara(scene)
}

// Concrete shaft, flared observation pod, broadcasting mast and aviation beacon.
function menara(scene: T.Scene) {
  const tower = group(scene, -11, 0, -94)
  const f = new Form()
  f.shell(0xcdbad6, [[-8,1.04,1.04],[14,.58,.58],[17,.61,.61],[18,1.21,1.21]],0,32)
  for (let i=0;i<12;i++) {
    const a = i*PI/6
    f.box(0x9186b6,.56*Math.sin(a),10,.56*Math.cos(a),.067,15,.065)
  }
  f.shell(0xeec7cb, [[17,.66,.66],[17.56,1.43,1.43],[18.73,2.5,2.5],[19,2.5,2.5]],.044,40)
  f.drum(0x423769,0,19.92,0,2.49,2)
  for (let i=0; i<5; i++)
    f.drum(i%2 ? 0xff9bb3 : 0xffeed2,0,19+i*.431,0,2.55,.158,0,0,0,false)
  for (let i=0; i<28; i++) {
    const a = i*PI/14
    f.box(0xfbe8ff,2.49*Math.sin(a),19.84,2.49*Math.cos(a),.06,1.66,.06)
  }
  f.shell(0xcab4e8, [[20.76,2.47,2.47],[21.14,1.95,1.95],[21.55,1.43,1.43],[21.64,.9,.9]],0,36)
  for (let i=0; i<9; i++)
    f.drum(i%2 ? 0xe33c68 : 0xffe2c1,0,21.69+.85*i,0,.32-.028*i,.87)
  f.drum(0xffce83,0,22.14,0,.89,.19,0,0,0,false)
    .ball(0xfff5d8,0,29.04,0,.14,.14,.14,0,false).build(tower)
  glow(tower,0xff4673,0,29.1,0,3.6,3.6,.9)
  glow(tower,0xff7c65,0,19.7,2.53,8,5,.33)
}
