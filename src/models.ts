import * as T from 'three'
import { bob } from './hair'
import { leg } from './legs'
import { ribbon } from './scarf'
import {
  Form,
  V,
  wind,
  group,
  PI,
  charcoal,
  ink,
  steel,
  lime,
  snow,
  pink,
  cyan,
  shadow,
  glow,
  paint,
  card,
  flat,
} from './graphics'

// The sleeve and gauntlet bend independently. Both hands follow sockets in
// the same moving local frame, even when the jacket twists with the stride.
function arm(body:T.Group, grip:T.Group, side:number) {
  const s=side
  const upper=group(body,s*.202,.489,-.016)
  const lower=group(upper,0,-.314)
  const wrist=group(grip,s===1 ? .008 : -.024,-.027,s===1 ? .034 : -.243)
  new Form('fabric')
    .shell(0x3a355b,[
      [-.326,.051,.058],[-.293,.068,.066],[-.262,.078,.076],
      [-.249,.069,.073],[-.225,.084,.082],[-.197,.081,.081],
      [-.145,.094,.092],[-.075,.097,.098],[-.018,.1,.099],
      [.035,.089,.093],[.073,.058,.063],[.088,.004,.003],
    ],.004,24)
    .shell(ink,[[-.183,.092,.09],[-.14,.096,.097]],0,24)
    .finish('vinyl')
    .box(ink,0,-.1,.082,.116,.147,.032,.003)
    .box(steel,0,-.086,.103,.093,.088,.015,.001)
    .neon(lime,0,-.073,.113,.052,.018,.006)
    .neon(lime,s*.06,.001,.065,.033,.084,.01,0,0,s*.53)
    .ball(ink,0,-.31,0,.066,.066,.066,.004)
    .build(upper)
  new Form('vinyl')
    .shell(0x494062,[[-.288,.049,.046],[-.239,.053,.055],[-.124,.068,.064],[-.062,.074,.078],[.006,.055,.058]],.004,20)
    .shell(ink,[[-.261,.059,.061],[-.195,.062,.063]],.003,20)
    .shell(lime,[[-.236,.063,.065],[-.224,.064,.065]],0,20,false)
    .build(lower)
  new Form('vinyl').ball(ink,0,0,0,.055,.07,.072,.003).build(wrist)
  const down=new T.Vector3(0,-1,0), pole=new T.Vector3(), direction=new T.Vector3()
  return () => {
    const target=wrist.position.clone().applyQuaternion(grip.quaternion).add(grip.position)
    direction.subVectors(target,upper.position)
    const d=T.MathUtils.clamp(direction.length(),.06,.597)
    direction.normalize()
    pole.set(s*.66,-1,.2)
    pole.addScaledVector(direction,-pole.dot(direction)).normalize()
    const reach=(.314**2+d*d-.284**2)/(2*d)
    const elbow=pole.multiplyScalar(Math.sqrt(Math.max(0,.314**2-reach))).addScaledVector(direction,reach)
    const forearm=direction.multiplyScalar(d).sub(elbow).normalize()
    upper.quaternion.setFromUnitVectors(down,elbow.normalize())
    lower.quaternion.copy(upper.quaternion).invert().multiply(new T.Quaternion().setFromUnitVectors(down,forearm))
  }
}

export function operative(scene: T.Scene) {
  const root = group(scene),
    body = group(root, 0, 1.03),
    head = group(body, 0, .802, -.043)
  const legs = [-1,1].map(s=>leg(scene,root,s))
  const shade = shadow(scene, 0, 0, 1.36, .94)
  const cloth = new Form('fabric')
  cloth
    .shell(ink,[[.578,.093,.08],[.791,.08,.079]],.002,22)
    .shell(0x201d39, [
      [-.135,.145,.08],[-.092,.186,.121],[-.041,.206,.14],[.018,.199,.133],
      [.131,.159,.113],[.262,.154,.112],[.45,.19,.121],[.59,.077,.082],
    ],.006,30)
    .shell(0x37305b, [
      [.103,.163,.119],[.14,.189,.143],[.157,.204,.157],[.184,.19,.15],
      [.207,.2,.151],[.247,.186,.138],[.313,.197,.153],[.404,.233,.17],
      [.465,.254,.166],[.51,.251,.145],[.554,.211,.136],[.587,.122,.096],
    ],.007,36)
    .shell(ink,[[.073,.176,.126],[.087,.181,.133],[.135,.183,.143]],.005,28)
    .shell(0x252342,[[.42,.218,.166],[.49,.26,.174],[.547,.243,.155],[.57,.187,.117]],.004,32)
    .shell(ink,[[.494,.19,.13],[.54,.212,.183],[.578,.246,.197],[.61,.24,.197],
      [.639,.255,.206],[.686,.245,.194],[.694,.172,.146]],.007,36)
    .shell(lime,[[.626,.252,.206],[.644,.258,.209]],0,32,false)
    .shell(steel,[[.032,.202,.146],[.082,.193,.142]],.003,28)
    .shell(ink,[[.037,.204,.148],[.075,.197,.146]],0,28)
  for(const s of [-1,1]){
    cloth.box(ink,s*.165,.332,.11,.046,.37,.038,.005,-s*.168)
      .box(steel,s*.167,.334,.128,.031,.344,.011,.003,-s*.168)
      .neon(lime,s*.165,.336,.137,.016,.231,.01,-s*.168)
      .box(ink,s*.182,.465,.126,.063,.058,.022,.003,-s*.168)
      .neon(lime,s*.183,.468,.14,.039,.014,.006,-s*.168)
      .box(ink,s*.188,.046,.032,.085,.115,.149,.006,-s*.11)
      .box(0x4f486b,s*.191,.063,.04,.087,.048,.15,.002,-s*.11)
      .neon(lime,s*.19,.058,.12,.041,.016,.006)
      .box(ink,s*.099,.027,.127,.031,.107,.024,.003,s*.066)
      .neon(lime,s*.099,.025,.142,.014,.048,.004)
      .box(ink,s*.095,.207,.137,.14,.017,.012,.002,s*.26)
  }
  cloth.finish('vinyl')
    .shell(0x17162c,[[.156,.201,.159],[.173,.198,.157],[.195,.192,.156]],.002,32)
    .shell(0x494467,[[.531,.219,.17],[.549,.238,.185],[.557,.242,.188]],0,32)
    .shell(0x50426a,[[.594,.247,.199],[.599,.247,.199]],0,32)
  for(const s of [-1,1]){
    cloth.box(ink,s*.137,.182,.137,.035,.084,.023,.002,-s*.17)
      .box(steel,s*.137,.173,.15,.021,.028,.012,.001)
      .box(ink,s*.17,.004,.094,.034,.19,.014,.003,s*.18)
      .neon(lime,s*.163,-.036,.102,.014,.074,.006,s*.18)
  }
  cloth.build(body).scale.set(.86,1,.88)
  const id = paint(256, 224, (c) => {
    c.fillStyle = '#fcf5ff'
    c.textAlign = 'center'
    c.font = 'italic 900 207px "Barlow Condensed"'
    c.fillText('07', 123, 171)
    c.fillStyle = '#ceff2d'
    c.fillRect(46,186,156,8)
    c.globalCompositeOperation='destination-out'
    c.fillRect(0,102,256,4)
    c.globalCompositeOperation='source-over'
  })
  card(body,id,0,.343,.158,.245,.233,0,-.08)
  const weapon = group(body, .195,.474,-.267)
  const arms = [-1,1].map(s=>arm(body,weapon,s))
  new Form('alloy')
    .box(ink, 0, 0.058, -0.174, 0.142, 0.161, 0.794, 0.009)
    .box(steel, 0, 0.057, -0.238, 0.157, 0.096, 0.454, 0.007)
    .box(ink, 0, 0.158, -0.088, 0.094, 0.062, 0.17, 0.006)
    .neon(lime, 0, 0.151, 0.002, 0.055, 0.026, 0.014)
    .neon(lime, 0, 0.088, -0.252, 0.168, 0.02, 0.359)
    .box(charcoal, 0, 0.034, -0.645, 0.1, 0.114, 0.347, 0.007)
    .neon(lime, 0, 0.04, -0.805, 0.112, 0.12, 0.043)
    .box(ink, 0, 0.04, -0.867, 0.123, 0.123, 0.109, 0.005)
    .build(weapon)
  const muzzle = group(weapon, 0, .046, -.95)
  bob(head)
  root.traverse(o=>{if(o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)o.castShadow=true})
  const tails = [ribbon(body,0),ribbon(body,1)]
  let previousYaw=0, stride=0, flinch=0
  const ghosts = Array.from({ length: 5 }, () => {
    const clone = root.clone(),
      mat = new T.MeshBasicMaterial({
        color: lime,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    clone.traverse((o) => {
      if (o instanceof T.Mesh) o.material = mat
      if (o instanceof T.Sprite) o.visible = false
    })
    clone.visible = false
    scene.add(clone)
    return { clone, mat }
  })
  let gait = 0,
    ghostIndex = 0
  function pose(
    dt: number,
    t: number,
    motion: T.Vector3,
    floor: number,
    pitch: number,
    recoil: number,
    dash: boolean,
    hurt: number,
  ) {
    const air=root.position.y>floor
    const speed = motion.length()
    stride=T.MathUtils.damp(stride,speed,14,dt)
    flinch=T.MathUtils.damp(flinch,hurt,20,dt)
    // At 7.4 m/s the kit's running cadence is ~3.45 steps / second.
    gait = (gait + dt * (1.24+2.21*speed) * .5 * Math.min(1,speed*8))%1
    const step = Math.cos(2*PI*gait)*stride
    const breath = Math.sin(t*3)
    body.position.y = 1.1 + breath*.005 - flinch*.086 -
      (dash?.145:air?.06:(.093+.03*Math.cos(4*PI*(gait-.115)))*stride)
    body.position.x = .011*Math.sin(t*1.55)-step*.025
    body.rotation.set(-.056-.156*stride-(dash?.31:0)+pitch*.15+flinch*.37,
      -.21+.083*step+flinch*.36,-motion.x*.126+.026*breath,'YXZ')
    head.rotation.x = pitch*.54-body.rotation.x*.66
    head.rotation.y = -.024+.057*Math.sin(t*1.8)-step*.061
    head.rotation.z = breath*.017+motion.x*.075
    weapon.rotation.set(pitch-body.rotation.x+recoil*.115,-body.rotation.y,0,'YXZ')
    weapon.position.set(.202,.467+.08*Math.sin(pitch),-.25+.061*recoil)
    for(const poseArm of arms)poseArm()
    for(const place of legs)place(body.position.y,gait,motion,air,dash,floor)
    const turn=T.MathUtils.clamp((root.rotation.y-previousYaw)/Math.max(dt,.001),-5,5)
    previousYaw=root.rotation.y
    wind.value.set(t,T.MathUtils.damp(wind.value.y,-turn*.022-motion.x*.074,7,dt),.105*stride+(dash?.153:0))
    for(const tail of tails)tail(dt,t,motion,air,dash,turn)
    shade.position.set(root.position.x, floor+.016, root.position.z)
    shade.material.opacity = 1-.15*(root.position.y-floor)
    if (dash) {
      const ghost = ghosts[ghostIndex++ % 5]
      const snapshot = (to: T.Object3D, from: T.Object3D) => {
        to.position.copy(from.position)
        to.quaternion.copy(from.quaternion)
        from.children.forEach((c, i) => snapshot(to.children[i], c))
      }
      snapshot(ghost.clone, root)
      ghost.clone.visible = true
      ghost.mat.opacity = 0.167
    }
    for (const ghost of ghosts)
      if (ghost.clone.visible) {
        ghost.mat.opacity -= dt * 0.52
        if (ghost.mat.opacity < 0.01) ghost.clone.visible = false
      }
  }
  return { root, pose, muzzle, clear: () => {
    ghosts.forEach((g) => (g.clone.visible = false))
    gait=previousYaw=stride=flinch=0
    wind.value.set(0,0,0)
  } }
}

export type Kind = 'drone' | 'sentinel' | 'boss'

// A soft wash behind each chassis, before transparent lights and plasma.
// Offset along the eye ray so it stays centred at oblique viewing angles.
// Depth testing leaves foreground cover and the model itself untouched.
const backdrop = new T.Mesh(new T.PlaneGeometry(), new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `
    varying vec2 q;
    void main() {
      q=2.*uv-1.;
      vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
      float size=length(modelMatrix[0].xyz);
      float offset=1.+.8*size/max(.1,-p.z);
      p.xy+=position.xy*vec2(4.9,3.8)*size;
      p.xyz*=offset;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader: `
    varying vec2 q;
    void main() {
      float fade=1.-smoothstep(.17,1.,dot(q,q));
      gl_FragColor=vec4(.012,.004,.038,.81*fade*fade);
    }`,
}))
backdrop.renderOrder=-1
backdrop.frustumCulled=false

export function mecha(kind: Kind) {
  const obj = new T.Group()
  obj.add(backdrop.clone())
  const boss = kind === 'boss',
    walker = kind === 'sentinel'
  const armor = boss ? 0xffa42a : walker ? 0x9190c3 : snow
  const f = new Form()
  f.ball(ink, 0, 0, 0, 0.462, 0.377, 0.409, 0.016)
    .box(charcoal, 0, -0.176, -0.08, 0.685, 0.26, 0.636, 0.012)
    .box(armor, 0, 0.223, 0.079, 0.696, 0.167, 0.584, 0.013)
    .box(steel, 0, -0.235, 0.332, 0.416, 0.118, 0.12, 0.01)
    .drum(ink, 0, 0, 0.391, 0.249, 0.174, 0.01, PI / 2)
    .drum(0xffc045, 0, 0, 0.481, 0.197, 0.032, 0, PI / 2, 0, false)
    .drum(0xd62132, 0, 0, 0.491, 0.168, 0.06, 0.005, PI / 2, 0, false)
    .drum(0xffedcb, 0, 0, 0.533, 0.097, 0.035, 0, PI / 2, 0, false)
  for (const s of [-1, 1]) {
    f.box(armor, s * 0.276, 0.135, 0.398, 0.359, 0.121, 0.212, 0.013, s * 0.32)
      .box(charcoal, s * 0.484, 0.012, 0, 0.296, 0.213, 0.257, 0.016)
      .box(armor, s * 0.696, 0.035, -0.046, 0.277, 0.444, 0.497, 0.018, -s * 0.32)
      .neon(pink, s * 0.728, 0.083, 0.221, 0.17, 0.045, 0.025, -s * 0.32)
      .drum(ink, s * 0.659, -0.174, 0.191, 0.113, 0.46, 0.008, PI / 2)
      .drum(pink, s * 0.659, -0.174, 0.43, 0.068, 0.021, 0, PI / 2, 0, false)
    if (!walker) {
      f.box(armor, s * 0.907, 0.232, -0.166, 0.487, 0.153, 0.389, 0.012, s * 0.72)
        .box(ink, s * 0.874, 0.19, -0.133, 0.543, 0.079, 0.438, 0.013, s * 0.72)
        .neon(pink, s * 1.014, 0.333, 0.094, 0.193, 0.04, 0.022, s * 0.72)
        .box(steel, s * 0.705, -0.325, -0.075, 0.116, 0.493, 0.222, 0.013, s * 0.393)
        .neon(cyan, s * 0.697, -0.284, -0.077, 0.148, 0.057, 0.232, s * 0.393)
      glow(obj, cyan, s * 0.693, -0.346, -0.013, 0.47, 0.63)
    }
    if (boss || walker) {
      f.box(ink, s * 0.52, 0.41, -0.24, 0.102, 0.809, 0.23, 0.013, -s * 0.39)
        .neon(pink, s * 0.612, 0.648, -0.116, 0.043, 0.281, 0.031, -s * 0.39)
        .box(ink, s * 0.644, -0.431, 0.174, 0.217, 0.527, 0.284, 0.016, s * 0.19)
        .box(armor, s * 0.59, -0.582, 0.27, 0.304, 0.46, 0.392, 0.019, s * 0.15)
        .neon(pink, s * 0.59, -0.571, 0.483, 0.156, 0.063, 0.032)
    }
    if (walker) {
      const leg = group(obj, s * 0.201, -0.31, 0)
      leg.name = s === 1 ? 'right' : 'left'
      new Form()
        .box(ink, 0, -0.407, 0, 0.235, 0.94, 0.262, 0.015, s * 0.17)
        .box(armor, s * 0.079, -0.683, 0.087, 0.294, 0.491, 0.302, 0.018)
        .box(ink, s * 0.079, -0.934, 0.103, 0.336, 0.144, 0.428, 0.016)
        .neon(pink, s * 0.079, -0.586, 0.249, 0.189, 0.058, 0.048)
        .build(leg)
    }
    if (boss) {
      f.box(ink, s * 0.31, 0.452, 0.21, 0.091, 0.666, 0.117, 0.014, -s * 0.78)
        .box(armor, s * 0.908, 0.461, -0.11, 0.209, 0.912, 0.35, 0.02, -s * 0.69)
        .neon(pink, s * 0.931, 0.455, 0.095, 0.101, 0.739, 0.038, -s * 0.69)
    }
  }
  f.build(obj).castShadow=true
  glow(obj, 0xff6325, 0, 0, 0.563, 0.93, 0.71)
  glow(obj, 0xffac45, 0, 0, 0.56, 1.4, 0.09)
  if (boss) {
    // Two hinged cheek plates unfold into fangs as the core charges.
    for (const side of [-1, 1]) {
      const jaw = group(obj, side * 0.28, -0.12, 0.56)
      jaw.name = side > 0 ? 'jawR' : 'jawL'
      const plate = new Form('alloy')
        .box(armor, side * 0.095, -0.055, 0, 0.32, 0.28, 0.16, 0.016, side * 0.34)
        .box(ink, 0, -0.19, 0, 0.142, 0.22, 0.14, 0.012, side * 0.19)
        .shape(new T.ConeGeometry(1, 1, 5), snow, new V(side * 0.036, -0.425, 0),
          new V(0.101, 0.54, 0.079), new T.Euler(0, 0, PI + side * 0.08), 0.012)
        .neon(pink, side * 0.09, -0.01, 0.086, 0.31, 0.04, 0.02, side * 0.34)
      for (let j = 0; j < 3; j++) {
        plate.box(ink, side * (0.03 + j * 0.08), -0.094 + j * 0.024, 0.085,
          0.037, 0.12, 0.016, 0, side * 0.54)
      }
      plate.build(jaw)
    }
    const crown = group(obj, 0, 0.223, -0.492)
    for (const r of [1.08, 1.175]) crown.add(new T.Mesh(new T.TorusGeometry(r, 0.013, 5, 64), flat(pink)))
    for (let i = 0; i < 10; i++) {
      const spike = group(crown)
      spike.rotation.z = (i * PI) / 5
      new Form()
        .box(ink, 0, 1.143, 0, 0.149, 0.44, 0.172, 0.008)
        .neon(pink, 0, 1.183, 0.1, 0.082, 0.262, 0.047)
        .build(spike)
    }
    crown.name = 'crown'
  }
  const size = boss ? 2.35 : walker ? 1.18 : 0.86
  obj.scale.setScalar(size)
  return obj
}
