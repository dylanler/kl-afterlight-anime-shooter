import * as T from 'three'
import { animateMarket, market } from './market'
import { sky } from './sky'
import {
  charcoal,
  cyan,
  Form,
  glow,
  group,
  ink,
  lime,
  paint,
  PI,
  pink,
  pool,
  shadow,
  steel,
} from './graphics'

export const wetBoostUniform = { value: 1.0 }
export const arenaRelics = {
  cat: new T.Group(),
  catTail: new T.Group(),
  catPos: new T.Vector3(7.6, 0.0, -15.8),
  catExcited: 0,
  wau: new T.Group(),
  wauBoost: 0,
  tehPos: new T.Vector3(-11.2, 0.0, -15.2),
  beams: [] as T.Mesh[],
}

export const X = 19,
  Z = 17
export const obstacles = [
  { x: -8, z: 4, w: 3.5, d: 2, h: 1.55 },
  { x: 8, z: 4, w: 3.5, d: 2, h: 1.55 },
  { x: -6, z: -7, w: 2.7, d: 2, h: 1.35 },
  { x: 6, z: -7, w: 2.7, d: 2, h: 1.35 },
  { x: -13, z: -3, w: 2.5, d: 2, h: 1.51 },
  { x: 13, z: -3, w: 2.5, d: 2, h: 1.51 },
]
function deck(scene: T.Scene) {
  const map = paint(2048, 2048, (c) => {
    c.fillStyle = '#35334f'
    c.fillRect(0, 0, 2048, 2048)
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        const x = i * 128,
          y = j * 128
        c.fillStyle = `rgba(137,141,190,${Math.random() * 0.136})`
        c.fillRect(x, y, 128, 128)
        c.strokeStyle = '#1c1835'
        c.lineWidth = 2
        c.strokeRect(x, y, 128, 128)
        c.strokeStyle = '#76719a80'
        c.lineWidth = 1
        c.strokeRect(x + 2, y + 2, 125, 125)
        for (const ox of [6, 122])
          for (const oy of [6, 122]) {
            c.fillStyle = '#211e37'
            c.fillRect(x + ox, y + oy, 2, 2)
          }
        if ((i * 2 + j) % 5 === 0) {
          c.fillStyle = '#262441'
          c.fillRect(x + 19, y + 4, 31, 5)
          c.fillStyle = '#7f769a'
          c.fillRect(x + 22, y + 5, 9, 2)
        }
      }
    c.translate(1024, 1024)
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2)
      c.fillStyle = '#b7abc8'
      c.fillRect(-928, 929, 1856, 4)
      for (let j = -921; j < 922; j += 28) {
        c.save()
        c.translate(j, 946)
        c.transform(1, 0, -0.55, 1, 0, 0)
        c.fillStyle = '#ecad59'
        c.fillRect(0, 0, 14, 29)
        c.restore()
      }
      c.strokeStyle = '#9a94b8'
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(-90, 358)
      c.lineTo(-90, 867)
      c.stroke()
      c.fillStyle = '#aea2bb'
      for (let j = 0; j < 10; j++) c.fillRect(-97, 395 + j * 49, 15, 2)
      for (let j = 0; j < 4; j++) {
        c.beginPath()
        c.moveTo(-38, 428 + j * 27)
        c.lineTo(0, 410 + j * 27)
        c.lineTo(38, 428 + j * 27)
        c.stroke()
      }
      c.lineWidth = 11
      c.beginPath()
      c.arc(0, 0, 329, 0.083, PI / 2 - 0.083)
      c.stroke()
      c.lineWidth = 3
      c.beginPath()
      c.arc(0, 0, 305, 0, PI / 2)
      c.stroke()
      for (let j = 0; j < 12; j++) {
        c.fillRect(-1, 281, 3, j % 3 ? 11 : 17)
        c.rotate(PI / 24)
      }
    }
    c.textAlign = 'center'
    c.fillStyle = '#aba5c892'
    c.font = 'italic 900 373px "Barlow Condensed"'
    c.fillText('07', -8, 109)
    c.font = '800 40px Barlow'
    c.fillText('KL  //  SECTOR', 0, 163)
    const data = c.getImageData(0, 0, 2048, 2048)
    for (let i = 0; i < data.data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 14
      for (let j = 0; j < 3; j++) data.data[i + j] += noise
    }
    c.putImageData(data, 0, 0)
  })
  // Reflect the scene about y=0. With a roll-free camera the reflected view
  // has the same horizontal projection, and the opposite screen-space Y.
  const mirror = new T.PerspectiveCamera()
  const target = new T.WebGLRenderTarget(1,1, { colorSpace:T.SRGBColorSpace })
  const mat = new T.MeshStandardMaterial({map, color: 0xa39ec6, metalness:.09})
  // Use the same water mask for roughness, darkening and reflected detail.
  const clock = {value:0}
  mat.onBeforeCompile = shader => {
    shader.uniforms.reflection = {value:target.texture}
    shader.uniforms.time = clock
    shader.uniforms.wetBoost = wetBoostUniform
    const varying = 'varying vec3 world; varying vec4 clip;\n'
    shader.vertexShader = varying+shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      world=(modelMatrix*vec4(position,1.)).xyz;
      clip=gl_Position;`)
    shader.fragmentShader = varying+`
      uniform sampler2D reflection;
      uniform float time, wetBoost;
      float hash(vec2 p) {
        vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p);
        vec2 f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }\n`+shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
        vec2 p = world.xz;
        vec2 grid = vMapUv*16.;
        vec2 edge = abs(fract(grid)-.5);
        float seam = smoothstep(.481,.5,max(edge.x,edge.y));
        float grain = noise(p*vec2(5.,13.))-.5;
        float level = .55*noise(p*.49)+.25*noise(p*1.47)+.14*noise(p*4.11)
                    + .06*noise(p*10.) + grain*.034;
        float wet = smoothstep(.454,.526,level);
        float puddle = smoothstep(.49,.501,level);
        float roughnessFactor = mix(.53+.14*hash(floor(grid)),.085,wet) + .24*seam;
        diffuseColor.rgb *= 1.-.41*wet-.19*seam;
      `)
      .replace('#include <opaque_fragment>', `
        vec3 deltaW = world - cameraPosition;
        vec3 d = deltaW / max(length(deltaW), 0.0001);
        float fresnel=pow(1.-abs(d.y),3.);
        float ripple=noise(p*vec2(11.,28.)+time*.12)-.5;
        float footprint=max(length(dFdx(p)),length(dFdy(p)));
        ripple*=1.-smoothstep(.02,.18,footprint);
        grain*=1.-smoothstep(.06,.24,footprint);
        vec2 uv=clip.xy/clip.w*vec2(.5,-.5)+.5;
        uv+=vec2(grain*.009,(grain+ripple)*.032)*(roughnessFactor+.12);
        vec2 blur=vec2(.004,.022)*roughnessFactor;
        vec3 shine=texture2D(reflection,uv).rgb*.36;
        shine+=.16*(texture2D(reflection,uv+blur).rgb+texture2D(reflection,uv-blur).rgb
                  +texture2D(reflection,uv+blur.yx*vec2(.34,-1.)).rgb
                  +texture2D(reflection,uv-blur.yx*vec2(.34,-1.)).rgb);
        float glint = .11*(1.-smoothstep(.0,.014,abs(.49-level)))*max(0.,grain+.22);
        outgoingLight=totalDiffuse*.86 + totalSpecular*.37;
        outgoingLight+=shine*(.047+.098*wet+.11*puddle+.29*fresnel+glint)*(1.-.6*seam)*wetBoost;
        #include <opaque_fragment>
      `)
  }
  const deck = new T.Mesh(new T.PlaneGeometry(2 * X, 2 * Z), mat)
  deck.rotation.x = -PI / 2
  deck.receiveShadow = true
  scene.add(deck)
  pool(scene, 0xff76b2, 0, -11, 29, 34, 0.19)
  pool(scene, 0x6c58ff, 0, 5, 31, 25, 0.123)
  const inlays = new Form()
  for (const side of [-1, 1]) {
    const color = side < 0 ? pink : cyan
    for (const z of [-11, 5]) {
      inlays.box(ink, side * 10.6, 0.004, z, 0.31, 0.012, 9)
      for (const dz of [-2.85, 0, 2.85]) {
        inlays.neon(color, side * 10.6, 0.014, z + dz, 0.086, 0.012, 2.68)
      }
      pool(scene, color, side * 10.6, z, 4, 18, 0.64)
    }
    for (const x of [-8, 8]) {
      pool(scene, color, x, side * 6.25, 12, 15, 0.24)
      for (const k of [-1, 1]) {
        inlays.neon(side < 0 ? pink : cyan, x + k * 1.41, 0.013, side * 5.72, 0.65, 0.011, 0.095)
      }
    }
  }
  inlays.build(scene)
  return (camera: T.PerspectiveCamera, renderer: T.WebGLRenderer, time: number) => {
    clock.value=time
    const {width,height} = renderer.domElement
    const scale = Math.min(.46,640 / width)
    target.setSize(Math.ceil(width*scale), Math.ceil(height*scale))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.position.copy(camera.position)
    mirror.position.y *= -1
    mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ')
    deck.visible = false
    renderer.setRenderTarget(target)
    renderer.render(scene,mirror)
    renderer.setRenderTarget(null)
    deck.visible = true
  }
}
// The walkable lid is flush with the collision surface. Recess the fans
// into the front panels, with a raised wire guard and a separate service bay.
function machinery(scene:T.Scene){
  const units=obstacles.map(({x,z,w,d,h})=>{
    const ac=group(scene,x,0,z)
    shadow(ac,.12,.17,w*1.75,d*1.83)
    const f=new Form('alloy')
    const accent=x<0?0xff5186:0x4de6ff
    const r=h*.307
    f.box(ink,0,.104,0,w+.087,.209,d+.084)
      .box(0x797591,0,h*.535,0,w,h*.83,d)
      .box(0xb8aabb,0,h-.042,0,w+.083,.084,d+.074)
      .box(ink,0,h-.101,0,w+.04,.04,d+.041)
    for(const s of [-1,1]){
      const cx=-s*w*.211, y=h*.527, front=s*(d/2)
      f.box(0x494867,cx,y,front,2.36*r,2.36*r,.049)
        .drum(ink,cx,y,front+s*.039,r*1.063,.051,0,PI/2)
        .drum(0x827a93,cx,y,front+s*.101,.107,.053,0,PI/2)
      for(let j=0;j<6;j++){
        const a=j*PI/3
        f.box(0x4d516a,cx+r*.51*Math.sin(a),y+r*.51*Math.cos(a),front+s*.072,r*.43,r*.81,.029,0,.38-a)
      }
      for(let j=1;j<=5;j++)
        f.shape(new T.TorusGeometry(r*j/5,j===5?.026:.011,4,32),j===5?0xac9eb2:0x696684,
          new T.Vector3(cx,y,front+s*.117),new T.Vector3(1,1,1),new T.Euler())
      for(let j=0;j<4;j++)
        f.box(ink,cx,y,front+s*.139,.018,r*2,.024,0,PI*j/4)
      f.drum(ink,cx,y,front+s*.152,.091,.034,0,PI/2)
      const vent = w*.41
      f.box(charcoal,-cx,y,front,vent,h*.644,.062)
      for(let i=0;i<9;i++)
        f.box(0x686884,-cx,y+h*(i-4)*.062,front+s*.053,vent-.064,.029,.066,0,0,-s*.27)
      f.neon(accent,-cx,h*.882,front+s*.022,vent-.02,.039,.022)
        .box(ink,s*w*.455,y,front,.101,h*.595,.08)
        .neon(0xffb437,s*w*.455,y+.24,front+s*.061,.056,.116,.04)
        .neon(accent,s*w*.455,y+.095,front+s*.061,.056,.058,.04)
        .box(charcoal,w*.5*s,h*.532,0,.051,h*.612,1.63)
      for(let j=0;j<17;j++)
        f.box(0x525272,w*.5*s,h*.537,(j-8)*.093,.093,h*.546,.031)
      f.neon(accent,(w*.5+.031)*s,h*.838,0,.064,.036,1.62)
      for(let j=0;j<3;j++)
        f.neon(0xffae41,(w*.5+.024)*s,h*.303,(j-1)*.13+.55,.068,.12,.052,0,-.52)
      f.box(0x998da6,s*w*.249,h-.009,0,w*.462,.021,1.826)
      for(let j=0;j<12;j++)
        f.box(0x463e63,s*w*.249,h+.002,(j-5.5)*.111,w*.394,.009,.046)
      pool(ac,accent,0,s*1.07,w*1.82,1.85,.24)
    }
    f.build(ac).castShadow=true
    const bounds = new T.Box3(new T.Vector3(x-w/2-.16,0,z-d/2-.16),new T.Vector3(x+w/2+.16,h,z+d/2+.16))
    return {ac,bounds}
  })
  const ray=new T.Ray(), hit=new T.Vector3()
  const padded=new T.Box3()
  return (eye:T.Vector3,player:T.Vector3,pad:number)=>{
    ray.origin.copy(eye)
    ray.direction.copy(player).sub(eye)
    ray.direction.y+=.095
    const distance=ray.direction.lengthSq()
    ray.direction.normalize()
    for(const {ac,bounds} of units) {
      // Sweep the width of the shoulders as well as the centre ray.
      padded.copy(bounds).expandByVector(hit.set(.21,0,.21))
      ac.visible = player.y>=bounds.max.y-.01 ||
        !(bounds.distanceToPoint(eye)<pad ||
          (ray.intersectBox(padded, hit) && hit.distanceToSquared(eye)<distance))
    }
  }
}
// Solid maintenance ledge under the rail. Keep it out of the reflected
// view, whose eye is below the deck and would see the building from inside.
function podium(scene:T.Scene) {
  const facade=group(scene)
  for(let i=0;i<4;i++){
    const side=group(facade)
    side.rotation.y=i*PI/2
    const d=i%2?X:Z, l=i%2?Z:X
    const f=new Form('alloy')
    f.box(ink,0,-12.41,-d-.86,2*l+3.56,24,1.82)
      .box(0x443e60,0,-.293,-d-.93,2*l+3.68,.49,1.86)
      .box(0x675e7e,0,-.057,-d-.183,2*l+.69,.107,.391)
      .neon(i%2?pink:cyan,0,-.003,-d-.183,2*l+.38,.012,.031)
    for(let j=0;j<22;j++) {
      const x=((j+.5)/11-1)*l
      f.box(0x302b4b,x,-.056,-d-1.063,l/11-.023,.041,1.33)
      for(let k=0;k<7;k++)
        f.box(ink,x,-.028,-d-.59-k*.156,l/11-.18,.024,.067)
      f.box(steel,x,-.065,-d-1.77,l/11-.05,.094,.117)
    }
    f.build(side)
  }
  return facade
}

export function arena(scene: T.Scene) {
  sky(scene)
  const reflect = deck(scene)
  const cutAway = machinery(scene)
  const facade=podium(scene)
  const edges: ((eye:T.Vector3,player:T.Vector3,pad:number)=>void)[] = []
  const barriers = new T.MeshBasicMaterial({
    color: 0x735fff,
    opacity: 0.17,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  })
  for (let i = 0; i < 4; i++) {
    const g = group(scene)
    // Measure the sections before rotating this edge into world space.
    const l = i % 2 ? Z : X,
      d = i % 2 ? X : Z
    const span=l/5
    const pane=new T.PlaneGeometry(span,1.12)
    for(let j=0;j<10;j++){
      const fence=group(g,(j+.5)*span-l,0,-d)
      const screen = new T.Mesh(pane, barriers)
      screen.position.y=.58
      fence.add(screen)
      const f = new Form()
      const post=(x:number)=>{
        f.box(ink,x,.595,0,.193,1.19,.194,.022).neon(cyan,x,1.19,0,.201,.065,.2)
      }
      post(-span/2)
      if(j===9)post(span/2)
      if(j%2)glow(fence,cyan,-span/2,1.07,.101,2,.71,.36)
      for(const y of [.15,.24,.99,1.06])
        f.neon(y<.5?0x685aff:cyan,0,y,0,span,.027,.033)
      f.build(fence)
    }
    market(g,i,l,d)
    // Occlude individual sections only along the camera boom. Static
    // local boxes avoid a scene-wide raycast every frame.
    const sections=g.children.map(obj=>({obj,box:new T.Box3().setFromObject(obj)}))
    g.rotation.y=i*PI/2
    const eyeLocal=new T.Vector3(), target=new T.Vector3()
    const axis=new T.Vector3(0,1,0)
    edges.push((eye,player,pad)=>{
      eyeLocal.copy(eye).applyAxisAngle(axis,-g.rotation.y)
      target.copy(player).applyAxisAngle(axis,-g.rotation.y)
      const z=eyeLocal.z+d
      for(const {obj,box} of sections) {
        // A perpendicular stall or a tall corner lightbox can enter the
        // near plane even when the eye is inside this side of the fence.
        if(box.max.y>1.35 && box.distanceToPoint(eyeLocal)<1.45+pad){
          obj.visible=false
          continue
        }
        const near=Math.max(0,Math.min(box.max.z-eyeLocal.z,target.z-eyeLocal.z))
        const u=near/Math.max(.001,target.z-eyeLocal.z)
        const cross=T.MathUtils.lerp(eyeLocal.x,target.x,u)
        obj.visible=z>pad || eyeLocal.z>box.max.z+pad ||
          box.min.x>Math.max(eyeLocal.x,cross)+pad ||
          box.max.x<Math.min(eyeLocal.x,cross)-pad
      }
    })
  }
  buildBukitBintangRelics(scene)
  return (time: number, camera: T.PerspectiveCamera, renderer: T.WebGLRenderer,player:T.Vector3) => {
    animateMarket(time)
    animateBukitBintangRelics(time)
    const eye = camera.position
    const pad=.29+camera.near*Math.hypot(1,camera.aspect)*Math.tan(camera.fov*PI/360)
    for(const update of edges)update(eye,player,pad)
    cutAway(eye,player,pad)
    barriers.opacity = 0.176 + 0.043 * Math.sin(time * 4)
    facade.visible=false
    reflect(camera,renderer,time)
    facade.visible=true
  }
}

function buildBukitBintangRelics(scene: T.Scene) {
  // 1. Kucing Oren Jalan Alor perched near the northern rooftop parapet beside the hawker rail
  arenaRelics.cat = group(scene, arenaRelics.catPos.x, 1.24, arenaRelics.catPos.z)
  arenaRelics.cat.rotation.y = -0.55
  const catForm = new Form('paint')
  catForm
    .ball(0xf0852a, 0, 0.16, 0, 0.22, 0.19, 0.3, 0.012)
    .ball(0xffe7c2, 0, 0.13, 0.18, 0.14, 0.13, 0.14, 0.008)
    .ball(0xf0852a, 0, 0.34, 0.22, 0.16, 0.15, 0.16, 0.012)
    .box(0xf0852a, -0.09, 0.49, 0.22, 0.07, 0.11, 0.05, 0.008, 0.22)
    .box(0xf0852a, 0.09, 0.49, 0.22, 0.07, 0.11, 0.05, 0.008, -0.22)
    .neon(lime, -0.055, 0.36, 0.365, 0.036, 0.026, 0.02)
    .neon(lime, 0.055, 0.36, 0.365, 0.036, 0.026, 0.02)
    .build(arenaRelics.cat)
  arenaRelics.catTail = group(arenaRelics.cat, 0, 0.18, -0.26)
  new Form('paint').box(0xf0852a, 0, 0.16, -0.05, 0.055, 0.34, 0.055, 0.008, 0, -0.35).build(arenaRelics.catTail)
  glow(arenaRelics.cat, 0xffae45, 0, 0.35, 0.25, 1.4, 1.4, 0.38)

  // 2. Holographic Cyber Wau Bulan soaring over Bukit Bintang & Menara KL
  arenaRelics.wau = group(scene, 0, 14.5, -34)
  const wauForm = new Form('alloy')
  wauForm
    .neon(0xffbe3b, 0, 0, -0.5, 4.4, 0.1, 1.2)
    .neon(pink, 0, 0.04, -0.95, 4.6, 0.08, 0.35)
    .neon(cyan, 0, 0, 0.75, 2.8, 0.1, 0.9)
    .box(ink, 0, 0, 0.1, 0.18, 0.14, 2.8)
    .build(arenaRelics.wau)
  glow(arenaRelics.wau, 0xffce54, 0, 0.1, 0, 5.2, 5.2, 0.55)

  // 3. Volumetric Bukit Bintang Sky Searchlights sweeping gently above the skyline
  arenaRelics.beams = []
  const beamGeo = new T.CylinderGeometry(0.45, 3.8, 52, 12, 1, true)
  const beamSpecs: [number, number, number, number][] = [
    [-26, 22, -48, pink],
    [24, 22, -52, cyan],
    [6, 24, -64, 0x9b5cff],
  ]
  for (const [x, y, z, col] of beamSpecs) {
    const m = new T.Mesh(
      beamGeo,
      new T.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.065,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    )
    m.position.set(x, y, z)
    scene.add(m)
    arenaRelics.beams.push(m)
  }
}

function animateBukitBintangRelics(t: number) {
  arenaRelics.catExcited = Math.max(0, arenaRelics.catExcited - 0.016)
  arenaRelics.cat.position.y =
    1.24 + Math.sin(t * 2.5) * 0.016 + Math.sin(arenaRelics.catExcited * PI * 4) * 0.18 * arenaRelics.catExcited
  arenaRelics.catTail.rotation.z = Math.sin(t * (2.8 + arenaRelics.catExcited * 5)) * 0.42
  arenaRelics.wauBoost = Math.max(0, arenaRelics.wauBoost - 0.01)
  const wa = t * (0.22 + arenaRelics.wauBoost * 0.35) + 0.6
  const wr = 32 - arenaRelics.wauBoost * 10
  arenaRelics.wau.position.set(Math.sin(wa) * wr, 13.5 - arenaRelics.wauBoost * 3 + Math.sin(t * 1.4) * 1.2, -24 - Math.cos(wa) * 18)
  arenaRelics.wau.rotation.set(0.24, -wa + PI / 2, Math.sin(t * 1.9) * 0.28)
  for (let i = 0; i < arenaRelics.beams.length; i++) {
    arenaRelics.beams[i].rotation.z = Math.sin(t * (0.28 + i * 0.07) + i * 2.1) * 0.34
    arenaRelics.beams[i].rotation.x = 0.18 + Math.cos(t * 0.21 + i) * 0.12
  }
}
