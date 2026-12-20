import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { MOODS, type MoodId, type StudioTuning } from './studio'

// Recreate-AAA's scene-linear render path, tailored to the painted KL sky.
// Keep these values in linear units. Only the final pass encodes to sRGB.
const look = {
  sun: new T.Vector3(0.28, 0.54, -1).normalize(),
  sunColor: 0xffae89,
  sky: 0xb3afff,
  horizon: 0xffafae,
  ground: 0x433577,
  bloom: { threshold: 1.04, strength: 0.28 },
  exposure: 1.06,
  aoRadius: 0.31,
}

// The sunset, night side and opposing strips are also visible in glossy
// surfaces. Filter the probe once. The painted horizon stays camera-relative.
function environment(renderer: T.WebGLRenderer) {
  const w = 256, h = 128
  const pixels = new Uint16Array(w * h * 4)
  const ray = new T.Vector3(), c = new T.Color(), beam = new T.Color()
  const sky = new T.Color(look.sky), horizon = new T.Color(look.horizon)
  const ground = new T.Color(look.ground), sun = new T.Color(look.sunColor)
  const neon = [new T.Color(0xff2763), new T.Color(0x23c7ff)]
  for (let y = 0; y < h; y++) {
    const el = (y / h - 0.5) * Math.PI
    for (let x = 0; x < w; x++) {
      const az = (x / w - 0.5) * 2 * Math.PI
      ray.set(Math.cos(el)*Math.cos(az), Math.sin(el), Math.cos(el)*Math.sin(az))
      c.copy(horizon).lerp(sky, (ray.z+1)*0.43)
        .lerp(ray.y > 0 ? sky : ground, Math.min(1, Math.abs(ray.y)*3))
        .add(beam.copy(sun).multiplyScalar(6*Math.pow(Math.max(0, ray.dot(look.sun)), 85)))
        .add(beam.copy(neon[+(ray.x>0)]).multiplyScalar(2.8*Math.exp(-90*(ray.y-0.05)**2)*ray.x**4))
      const i = (w*y+x)*4
      pixels[i] = T.DataUtils.toHalfFloat(c.r)
      pixels[i+1] = T.DataUtils.toHalfFloat(c.g)
      pixels[i+2] = T.DataUtils.toHalfFloat(c.b)
      pixels[i+3] = T.DataUtils.toHalfFloat(1)
    }
  }
  const source = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType)
  source.mapping = T.EquirectangularReflectionMapping
  source.needsUpdate = true
  const pmrem = new T.PMREMGenerator(renderer)
  const probe = pmrem.fromEquirectangular(source)
  source.dispose()
  pmrem.dispose()
  return probe
}

// One HDR scene buffer. Reuse its depth for short-range occlusion so that
// glowing sprites, transparent decals and the painted sky never occlude.
const vertexShader = `
  varying vec2 tex;
  void main() {
    tex = uv;
    gl_Position = vec4(position.xy,0.,1.);
  }`
function makeBloom() {
  return new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      source: {value: null as T.Texture | null},
      stepUV: {value: new T.Vector2()},
      threshold: {value: 0},
    },
    vertexShader,
    fragmentShader: `
      varying vec2 tex;
      uniform vec2 stepUV;
      uniform float threshold;
      uniform sampler2D source;
      vec3 sampleLight(vec2 v) {
        vec3 c = texture2D(source, v).rgb;
        float b = max(c.r,max(c.g,c.b));
        return c * max(0., b-threshold) / max(.001,b);
      }
      void main(){
        vec3 c = sampleLight(tex+stepUV)+sampleLight(tex-stepUV);
        vec2 h = vec2(stepUV.x,-stepUV.y);
        c += sampleLight(tex+h)+sampleLight(tex-h);
        gl_FragColor = vec4(c*.25,1.);
      }`,
  })
}

export function createLook(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  const sun = new T.DirectionalLight(look.sunColor, 2.35)
  const fill = new T.DirectionalLight(0x87baff, 0.93)
  fill.position.set(-5, 3, 1)
  scene.add(sun, sun.target, fill)
  let probe = environment(renderer)
  scene.environment = probe.texture
  scene.environmentIntensity = 0.88
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const extent = 16, resolution = 2048
  sun.castShadow = true
  sun.shadow.mapSize.set(resolution, resolution)
  Object.assign(sun.shadow.camera, {
    left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: 86,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00023
  sun.shadow.normalBias = 0.012

  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const depth = new T.DepthTexture(1, 1)
  const frame = new T.WebGLRenderTarget(1, 1, { type, depthTexture: depth,
    samples: Math.min(4,renderer.capabilities.maxSamples) })
  const levels = Array.from({length: 5}, () =>
    new T.WebGLRenderTarget(1, 1, {type, depthBuffer:false}))
  const blur = makeBloom()
  const output = new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      sceneColor: {value:frame.texture}, sceneDepth: {value:depth},
      bloom: {value:levels.map(l => l.texture)},
      counter: {value:0},
      intensity: {value: look.bloom.strength},
      exposure: {value: look.exposure}, radius: {value:look.aoRadius},
      gradeTint: {value: new T.Vector3(...MOODS.afterlight.gradeTint)},
      rainMode: {value: 0},
      uTime: {value: 0},
      planes: {value: new T.Vector2(camera.near, camera.far)},
      projection: {value: new T.Vector2()},
    },
    vertexShader,
    fragmentShader: `
      varying vec2 tex;
      uniform sampler2D sceneColor, sceneDepth, bloom[5];
      uniform vec2 planes, projection;
      uniform vec3 gradeTint;
      uniform float exposure, radius, intensity, counter, rainMode, uTime;
      float rHash(float p){ return fract(sin(p)*43758.5453); }
      float eyeZ(vec2 at){
        float d = texture2D(sceneDepth, at).r;
        return planes.x*planes.y / mix(planes.y, planes.x, d);
      }
      // Opposing samples cancel on slanted planes. Reject the skyline
      // and depth jumps larger than the world-space radius.
      float crease(vec2 offset, float z){
        vec2 dz = z - vec2(eyeZ(tex+offset),eyeZ(tex-offset));
        vec2 valid = 1.-smoothstep(vec2(radius*.48),vec2(radius),abs(dz));
        return max(0., dot(valid,clamp((dz-.007)*14., -1., 1.)));
      }
      void main(){
        vec3 c = texture2D(sceneColor,tex).rgb;
        float z = eyeZ(tex);
        vec2 s = projection * (.23*radius/max(2.,z));
        float cavity = crease(vec2(s.x,0.),z)+crease(vec2(0.,s.y),z)
                     + crease(s*.48,z)+crease(vec2(-s.x,s.y)*.48,z);
        c *= 1. - .072*cavity*(1.-smoothstep(.45,1.,max(c.r,max(c.g,c.b))));
        vec3 glow = .33*texture2D(bloom[0],tex).rgb+.54*texture2D(bloom[1],tex).rgb
                  + .66*texture2D(bloom[2],tex).rgb+.58*texture2D(bloom[3],tex).rgb
                  + .39*texture2D(bloom[4],tex).rgb;
        c = (c + intensity*glow)*exposure*gradeTint;
        if(rainMode > 0.01){
          float col = floor((tex.x + tex.y * 0.14) * 260.);
          float drop = fract(tex.y * 3.1 + uTime * (2.6 + 1.5 * rHash(col)) + rHash(col + 7.));
          float streak = smoothstep(0.91, 1.0, drop) * step(0.56, rHash(col * 1.9));
          c += rainMode * streak * vec3(0.28, 0.54, 0.78) * 0.28;
        }
        // A neutral shoulder preserves the painted midtones and neon hues.
        float peak = max(c.r, max(c.g,c.b));
        if(peak>.78){
          float white = 1.-.0484/(peak-.56);
          c = mix(c*white/peak,vec3(white),1.-1./(1.+.085*(peak-white)));
        }
        vec2 v = 2.*tex-1.;
        c *= 1.-.095*smoothstep(.58,1.95,dot(v,v));
        // Cyan screen-tone at the edges of a counter. Preserve red plasma
        // and the colours around the player's sight line.
        if (counter > 0.) {
          float luma = dot(c,vec3(.2126,.7152,.0722));
          vec2 cell = fract(mat2(.8,.6,-.6,.8)*gl_FragCoord.xy/6.)-.5;
          float dotInk = 1.-smoothstep(.22,.4,length(cell));
          vec3 printColor = mix(vec3(.014,.012,.078),vec3(.25,1.,1.),sqrt(luma));
          printColor *= 1.-dotInk*.35*(1.-luma);
          float warm = smoothstep(.15,.58,c.r-max(c.g,c.b));
          float mask = smoothstep(.1,.85,dot(v,v))*(1.-warm);
          c = mix(c,printColor,mask*counter);
        }
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const quad = new FullScreenQuad(output)
  const _cTarget = new T.Color()
  const _vTarget = new T.Vector3()
  let activeMood: MoodId = 'afterlight'
  return {
    applyTuning(tuning: StudioTuning) {
      activeMood = tuning.mood
      output.uniforms.exposure.value = tuning.exposure
      output.uniforms.intensity.value = tuning.bloom
    },
    stepMood(dt: number, time: number) {
      const preset = MOODS[activeMood]
      const k = Math.min(1, dt * 4.5 || 1)
      _cTarget.setHex(preset.sunColor)
      sun.color.lerp(_cTarget, k)
      sun.intensity = T.MathUtils.lerp(sun.intensity, preset.sunIntensity, k)
      _cTarget.setHex(preset.fillColor)
      fill.color.lerp(_cTarget, k)
      fill.intensity = T.MathUtils.lerp(fill.intensity, preset.fillIntensity, k)
      _vTarget.set(...preset.gradeTint)
      output.uniforms.gradeTint.value.lerp(_vTarget, k)
      output.uniforms.rainMode.value = T.MathUtils.lerp(output.uniforms.rainMode.value, preset.rainMode, k)
      output.uniforms.uTime.value = time
    },
    dispose() {
      probe.dispose()
      frame.dispose()
      depth.dispose()
      for (const l of levels) l.dispose()
      blur.dispose()
      output.dispose()
      quad.dispose()
    },
    restore() {
      // Three rebuilds ordinary textures on demand. The filtered reflection
      // probe exists only on the GPU and needs to be painted again.
      probe.dispose()
      probe = environment(renderer)
      scene.environment = probe.texture
    },
    resize() {
      const { width, height } = renderer.domElement
      frame.setSize(width,height)
      levels.forEach((l,i) => l.setSize(Math.max(1,width >> (i+1)),Math.max(1,height >> (i+1))))
    },
    followSun(focus: T.Vector3) {
      const step = 2*extent/resolution
      sun.target.position.copy(focus).divideScalar(step).round().multiplyScalar(step)
      sun.position.copy(sun.target.position).addScaledVector(look.sun,42)
      renderer.shadowMap.needsUpdate = true
    },
    render(focus: number) {
      renderer.setRenderTarget(frame)
      renderer.render(scene,camera)
      let source = frame
      quad.material = blur
      for (const level of levels) {
        blur.uniforms.source.value = source.texture
        blur.uniforms.threshold.value = source===frame ? (hdr ? look.bloom.threshold : .86) : 0
        blur.uniforms.stepUV.value.set(.65/source.width,.65/source.height)
        renderer.setRenderTarget(level)
        quad.render(renderer)
        source = level
      }
      const m = camera.projectionMatrix.elements
      output.uniforms.counter.value = Math.min(1,focus * 2) * 0.86
      output.uniforms.projection.value.set(m[0]*.5,m[5]*.5)
      quad.material = output
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
  }
}
