import * as T from 'three'
import { Form, PI, card, cyan, glow, group, ink, paint, pink, pool, shadow, steel, V } from './graphics'

const stalls = [
  { name:'JALAN ALOR', sub:'亚 罗 街 美 食', color:0xff335c, background:'#861335', roof:0xa44250 },
  { name:'TEH TARIK', sub:'தேநீர் கடை', color:0x15f6df, background:'#00415b', roof:0x2c7689 },
  { name:'MAMAK 24', sub:'உணவகம்', color:0xffac2b, background:'#73321f', roof:0x457878 },
  { name:'CHAR KUEY TEOW', sub:'亚罗街炒粿条', color:0xff477e, background:'#63143d', roof:0xd46141 },
]
const districts = [
  ['BUKIT BINTANG','K U A L A   L U M P U R'],
  ['ROTI CANAI','பரோட்டா'],
  ['NASI LEMAK','椰 浆 饭'],
  ['KOPI AIS','海 南 咖 啡'],
]
function lightbox(parent:T.Group,label:string, sub:string, color:number, back:string, width:number, height:number, y:number, vertical=false) {
  const W=vertical?256:1024, H=vertical?1024:288
  const tint='#'+new T.Color(color).getHexString()
  const map=paint(W,H,c=>{
    const field=c.createLinearGradient(0,0,W*.65,H)
    field.addColorStop(0,back)
    field.addColorStop(.56,'#140e32')
    field.addColorStop(1,back)
    c.fillStyle=field
    c.fillRect(0,0,W,H)
    c.shadowColor=tint
    c.shadowBlur=6
    c.lineWidth=8
    c.strokeStyle=tint
    c.strokeRect(13,13,W-26,H-26)
    c.lineWidth=2
    c.strokeStyle='#ffe9cb'
    c.strokeRect(23,23,W-46,H-46)
    c.textAlign='center'
    c.shadowBlur=0
    c.fillStyle='#fffcf0'
    if(vertical) {
      c.font='800 184px AlorSC'
      Array.from(label).forEach((l,i)=>c.fillText(l,128,98+(i+.69)*(H-150)/label.length,193))
      c.fillStyle=tint
      for (const v of [59,H-59])
        for(const u of [80,128,176]) {
          c.beginPath()
          c.arc(u,v,10,0,2*PI)
          c.fill()
        }
    } else {
      c.font='700 166px "Barlow Condensed"'
      c.fillText(label,512,153,W-92)
      c.font='800 74px Barlow, AlorSC, AlorTamil'
      c.fillStyle=color===pink||color===0xff335c||color===0xff477e?'#ffb5ac':'#dcffff'
      c.fillText(sub,512,240,756)
      for(const x of [86,938]){
        c.translate(x,218)
        c.rotate(PI/4)
        c.fillRect(-18,-18,36,36)
        c.resetTransform()
      }
    }
    const gloss=c.createLinearGradient(0,0,0,H)
    gloss.addColorStop(0,'#fff6f23b')
    gloss.addColorStop(.48,'#fdf0ff10')
    gloss.addColorStop(.49,'#ffffff00')
    c.fillStyle=gloss
    c.fillRect(0,0,W,H)
  })
  new Form().box(ink,0,y,0,width+.14,height+.13,.33)
    .neon(color,0,y,0,width+.16,height+.14,.046)
    .box(0x100b24,0,y,.155,width+.079,height+.085,.052)
    .build(parent)
  const face=card(parent,map,0,y,.191,width,height)
  map.anisotropy=8
  face.name=label
  face.userData.horizontalSign=!vertical
  face.material.color.setScalar(1.27)
  face.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor *= texture2D(map,vMapUv,-.56);')
  }
  face.material.transparent=false
  face.material.depthWrite=true
  glow(parent,color,0,y,.26,width*1.53,height*2.04,.102)
}

function stall(parent:T.Group,style:number) {
  const shop=stalls[style]
  const f=new Form()
  const warm=0xffc077
  // Open counter, tiled splashback and a pitched corrugated zinc canopy.
  f.box(0x2c1b36,0,1.04,-1.13,6.8,4.15,.19)
    .box(0x945453,0,1.61,-1.015,6.7,1.53,.06)
    .box(ink,0,.12,.92,6.87,1.73,1.22)
    .box(0xb598a5,0,.991,1.04,6.96,.113,1.14)
    .neon(shop.color,0,.855,1.554,6.74,.07,.073)
    .box(ink,0,3.05,.17,7.29,.121,3.75,0,0,.17)
    .box(shop.roof,0,3.112,.178,7.26,.101,3.73,0,0,.17)
    .box(0x512b4d,0,2.62,2.01,7.36,.232,.113)
    .neon(warm,0,2.518,2.053,7.28,.035,.061)
    .neon(0xfff4ce,0,2.704,.99,5.41,.083,.149)
  for(let i=-19;i<=19;i++) {
    f.box(i%5?shop.roof:0xc9b0b9,i*.187,3.18,.183,.052,.072,3.74,0,0,.17)
    if(i%2===0)f.box(i%4?0xffdeb0:shop.roof,i*.373/2,2.615,2.078,.371,.19,.039)
  }
  for(const s of [-1,1]) {
    f.box(ink,s*3.25,1.55,-.94,.134,3.32,.132)
      .box(ink,s*3.27,1.19,1.72,.11,3.18,.132)
      .box(steel,s*3.27,2.451,1.16,.09,.089,1.42,0,0,-.647)
      .neon(shop.color,s*3.27,1.68,1.797,.051,1.49,.025)
      .box(ink,s*2.51,3.53,-.46,.097,1.27,.147)
    glow(parent,0xff9a40,s*1.66,2.04,1.25,4.3,3.45,.5)
  }
  // Stacked plates, drink dispensers, metal lids and a lit glass display.
  f.box(0x502d42,-1.97,1.78,.918,2.22,.11,.83)
    .neon(0xffeaba,-1.97,1.704,1.302,2.12,.059,.043)
  for(let i=0;i<4;i++){
    const x=-2.79+i*.54
    f.drum(steel,x,1.208,.937,.247,.329)
      .drum(0xffd8ac,x,1.383,.938,.254,.06)
      .drum(ink,x,1.431,.937,.062,.063)
      .drum(0xffe4ad,x+3.41,1.106,1.25,.191,.086)
    if(i<3) f.drum([0xff8c3c,0x8ac470,0xc0485f][i],x+4.63,1.48,.612,.224,.76)
      .drum(0xd5c7cb,x+4.63,1.906,.612,.238,.116)
      .drum(ink,x+4.63,1.254,.87,.042,.156,0,PI/2)
  }
  for(const x of [-3.02,-.92]) f.box(0xbbb5c5,x,1.38,1.243,.048,.79,.053)
  for(let i=0;i<6;i++)
    f.drum(0xffede2,-.65,1.088+.055*i,1.11,.224,.039)
  for(let i=0;i<7;i++) {
    const x=(i-3)*.935
    const c=style%2?warm:i%2?0xff343b:0xff9552
    f.drum(ink,x,2.362,1.74,.03,.315)
      .ball(c,x,2.16,1.74,.164,.217,.164,0,false)
      .drum(0x932743,x,1.94,1.74,.082,.041)
      .drum(0xffcd74,x,1.856,1.74,.022,.14,0,0,0,false)
  }
  f.build(parent)
  wok(parent)
  const sign = group(parent,0,0,-.45)
  lightbox(sign,shop.name,shop.sub,shop.color,shop.background,6.94,1.83,4.306)
}

// Moulded water tank with circumferential ribs, service ladder and downpipe.
function tangki(parent:T.Group,x:number,z:number,blue:boolean){
  const tank=group(parent,x,1.51,z)
  tank.scale.setScalar(1.14)
  const color=blue?0x3155a4:0x252341
  const frame=new Form()
  frame.box(ink,0,-.193,0,2.85,.36,2.86)
    .shell(color,[[0,1.04,1.04],[.18,1.223,1.223],[2.17,1.223,1.223],[2.39,1.11,1.11],[2.61,.55,.55]],0,32)
    .drum(ink,0,2.641,0,.512,.18)
    .drum(0x657199,0,2.75,0,.546,.062)
    .drum(steel,-1.513,.321,.13,.081,3.79)
    .drum(steel,-1.284,2.16,.13,.081,.608,0,0,PI/2)
    .neon(0xff6261,0,2.836,0,.116,.141,.112)
  for(let i=0;i<6;i++)frame.drum(blue?0x506ab1:0x464169,0,.275+i*.355,0,1.255,.088)
  for(const s of [-1,1])frame.drum(steel,s*.34,.53,1.304,.042,3.96)
  for(let i=0;i<12;i++)frame.drum(steel,0,i*.318-1.202,1.304,.034,.69,0,0,PI/2)
  frame.build(tank)
}

function palm(parent:T.Group,x:number,z:number,h:number) {
  const palm=group(parent,x,0,z)
  palm.scale.setScalar(h/6)
  const f=new Form()
  f.shell(0x3a233c,[[-1,.34,.34,-.19],[1,.212,.21],[3.5,.174,.172,.21],[5,.139,.139,.11],[6,.143,.143]],0)
  const leaves:number[]=[], faces:number[]=[]
  for(let i=0;i<16;i++) {
    const a=i*2.4
    const along=new V(Math.sin(a),0,Math.cos(a))
    const cross=new V(along.z,0,-along.x)
    const length=2.53+.58*Math.sin(i*1.97)
    const lift=.61+1.6*Math.cos(i*1.88)
    const arc=(u:number)=>along.clone().multiplyScalar(length*u)
      .addScaledVector(cross,.35*u*u*Math.cos(i))
      .setY(6+(lift+3.01)*u-5.18*u*u)
    // One continuous midrib and two staggered rows of pointed leaflets.
    for(let j=0;j<17;j++){
      const t=j/17
      const p=arc(t), q=arc(t+.069)
      const width=.05+.47*Math.sin(t*PI)**.72
      for(const s of [-1,1]){
        const split=.79+.194*Math.cos(i+j*32+s)
        const tip=arc(t+.116).addScaledVector(cross,width*s*split)
        tip.y-=width*(.67+.3*Math.sin(i)-.13*s)
        const center=p.clone().lerp(tip,.6).lerp(q,.12)
        center.y+=width*.19
        const k=leaves.length/3
        leaves.push(...p.toArray(),...q.toArray(),...tip.toArray(),...center.toArray())
        faces.push(k,k+1,k+3,k+3,k+1,k+2)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  // Double-sided fronds with blue-green undersides and sunset facing tips.
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 shade;
      void main(){
        float n=dot(normalize(mat3(modelMatrix)*normal),normalize(vec3(.83,.61,-.76)));
        float canopy = smoothstep(4.,8.,position.y);
        shade=mix(vec3(.009,.006,.041),vec3(.025,.094,.118),canopy*.8+n*.22);
        shade+=vec3(.165,.063,.09)*smoothstep(.67,.96,n)*canopy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 shade;
      void main() {
        gl_FragColor=vec4(shade,1.);
        #include <colorspace_fragment>
      }`
  })
  palm.add(new T.Mesh(g,material))
  f.build(palm)
}
function lanterns(parent:T.Group,l:number,d:number,style:number){
  const rig=group(parent,l-9.65,0,-d-1.12)
  const cable=new Form()
  const sag=(x:number)=>7.61+.105*x-1.57*Math.sin(x*PI/9)
  const points=Array.from({length:19},(_,i)=>new V(i/2,sag(i/2),0))
  cable.shape(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,.023,5),ink,new V(),new V(1,1,1),new T.Euler())
  cable.drum(ink,0,3.8,0,.052,7.62).neon(0xff8a68,0,7.69,0,.152,.15,.152)
  for(let i=1;i<=7;i++){
    const x=i*9/8,y=sag(x)-.441
    const color=style%2&&i%2?0xffb24a:0xff3940
    cable.drum(ink,x,y+.284,0,.031,.363)
      .ball(color,x,y,0,.216,.27,.215,0,false)
      .drum(0xffb047,x,y,0,.224,.037,0,0,0,false)
      .drum(ink,x,y-.273,0,.11,.064)
      .drum(0xffbc5f,x,y-.381,0,.023,.17,0,0,0,false)
    glow(rig,color,x,y,.212,1.95,1.95,.714)
  }
  cable.build(rig)
}

// Steam uses one shared clock. Soft curls move up through the warm light
// under each awning, thinning and drifting as they reach the eaves.
const steamTime = {value:0}
const steamMaterial = new T.ShaderMaterial({
  transparent:true, depthWrite:false,
  uniforms:{time:steamTime},
  vertexShader:`
    uniform float time;
    varying float fade;
    void main(){
      float t=fract(time*.58+position.x);
      vec3 centre=vec3(.37*t*t+position.y+.076*sin(t*11.+position.z+time),
        t*1.23,.16*cos(position.z+3.*t));
      vec4 p=modelViewMatrix*vec4(centre,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp((.22+.64*t)*projectionMatrix[1][1]*390./-p.z,1.,112.);
      fade=.22*smoothstep(0.,.19,t)*(1.-smoothstep(.29,1.,t));
    }`,
  fragmentShader:`
    varying float fade;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.7,1.1,.69,fade*(1.-smoothstep(.06,.5,r)));
    }`,
})
export function animateMarket(time:number){ steamTime.value=time }

function wok(parent:T.Group) {
  const f=new Form('alloy')
  f.drum(ink,0,1.119,1.13,.328,.161)
    .drum(0xff6e18,0,1.222,1.13,.257,.058,0,0,0,false)
    .shell(0x343141,[[1.232,.19,.19,0,1.13],[1.25,.28,.28,0,1.13],
      [1.32,.379,.379,0,1.13],[1.439,.454,.454,0,1.13]],0,32)
    .drum(0xca8c69,0,1.423,1.13,.428,.026)
    .drum(0xf5c497,0,1.437,1.13,.46,.023)
    .drum(ink,.601,1.481,1.13,.052,.44,0,0,-1.32)
    .drum(0xbab3c7,-.243,1.623,1.03,.024,.57,0,0,.59)
    .build(parent)
  glow(parent,0xff661b,0,1.25,1.45,1.35,.62,.73)
  const particles = new T.BufferGeometry(), seeds:number[]=[]
  for(let i=0;i<42;i++)seeds.push(i/42,.184*Math.cos(i*3.67),i*1.22)
  particles.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  particles.boundingBox=new T.Box3(new V(-.45,0,-.45),new V(.8,1.23,.45))
  const steam = new T.Points(particles,steamMaterial)
  steam.position.set(0,1.435,1.13)
  steam.frustumCulled=false
  parent.add(steam)
}

function dining(parent:T.Group,style:number,x:number,d:number) {
  // A raised dining ledge outside the playable fence leaves the dash lanes clear.
  const patio=group(parent,x,.56,-d-1.57)
  const f=new Form()
  f.box(ink,0,-.624,-.48,5.5,1.12,3.89)
    .box(0x736179,0,-.056,-.48,5.54,.107,3.9)
    .neon(style%2?pink:cyan,0,-.125,1.464,5.52,.044,.049)
  f.finish('alloy')
    .drum(steel,0,.85,0,.783,.073)
    .drum(0xe5c6b7,0,.896,0,.79,.043)
    .drum(ink,0,.419,0,.087,.843)
    .drum(steel,0,.039,0,.448,.076)
  for(const s of [-1,1]){
    f.drum(0xffcd84,s*.412,1.046,.008,.092,.26)
      .drum(0xfff0d5,s*.412,1.182,.008,.095,.025)
      .drum(0xff4654,s*.44,1.277,.014,.011,.226,0,0,-s*.28)
      .drum(s<0?0xe12d34:0xffac21,s*.074,1.006,-.14,.063,.18)
      .drum(0xffeed0,s*.074,1.124,-.14,.03,.06)
  }
  f.build(patio).castShadow=true
  const positions=[[-1.14,.04,-.18],[.95,.57,.37],[-.44,1.02,-.4],[1.05,-.61,.19],[-1.99,-.65,.43]]
  positions.forEach(([a,z,angle],j)=>{
    const stool=group(patio,a,0,z)
    stool.rotation.y=angle
    const c=j===4 && style%2?0x20cbd2:0xfc222a
    const plastic=new Form('vinyl')
    // Rolled seat lip, finger hole, four splayed feet and low cross braces.
    plastic.drum(c,0,.497,0,.285,.107,.002)
      .drum(0xff5646,0,.555,0,.28,.016)
      .drum(0x490e22,0,.565,0,.047,.008)
    for(const s of [-1,1]){
      plastic.box(c,s*.181,.338,0,.054,.071,.36)
        .box(c,0,.275,s*.192,.354,.05,.053)
      for(const k of [-1,1])plastic.box(c,s*.203,.239,k*.203,.079,.49,.082,0,s*.157,-k*.157)
    }
    plastic.build(stool).castShadow=true
    shadow(stool,0,0,.91,.84)
  })
}
function utilities(parent:T.Group,x:number,d:number,style:number){
  const pole=group(parent,x,0,-d-4.5)
  const sign=Math.sign(x), dir=style%2?1:-1
  const wires=new Form('alloy')
  for(const end of [0,1]) {
    const dx=-sign*end*11.6,h=7.06+end*.62
    wires.drum(ink,dx,h/2,0,.083,h)
      .box(steel,dx,h-.25,0,.091,.109,1.48)
      .box(0x33334b,dx,h-1.44,0,.417,.617,.406)
      .neon(0xff617e,dx,h,0,.12,.084,.128)
  }
  for(let i=0;i<3;i++){
    const points=Array.from({length:13},(_,j)=>{
      const u=j/12
      return new V(-sign*11.6*u,6.83+.62*u-(.83+i*.24)*4*u*(1-u),.53*(i-1))
    })
    wires.shape(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,i===0?.038:.021,6),ink,
      new V(),new V(1,1,1),new T.Euler())
    for(const p of [points[0],points[12]])wires.drum(0x92809e,p.x,p.y,p.z,.09,.218)
  }
  wires.build(pole)
  const mast=group(parent,x-sign*8.68,0,-d-4.13)
  mast.rotation.y=dir*.82
  new Form('alloy').box(ink,0,1.16,0,1.34,.48,1.33)
    .drum(steel,0,2.086,0,.095,1.56)
    .box(ink,0,2.731,0,.362,.35,.282)
    .build(mast)
  const dish=group(mast,0,2.78,.11)
  dish.rotation.x=-.59
  const profile = Array.from({length:12},(_,i)=>new T.Vector2(i*.092,(i/11)**2*.29))
  const bowl=new T.LatheGeometry(profile,40).rotateX(PI/2)
  const plate=new T.Mesh(bowl,new T.MeshStandardMaterial({color:0xdcd4e3,metalness:.31,roughness:.4,side:T.DoubleSide}))
  dish.add(plate)
  const feed=new Form('alloy')
  feed.shape(new T.TorusGeometry(1.012,.033,7,48),0xeac6c9,new V(0,0,.29),new V(1,1,1),new T.Euler())
    .drum(ink,0,0,.89,.114,.235,0,PI/2)
    .drum(0xd07f5d,0,0,.916,.127,.05,0,PI/2)
  for(let i=0;i<3;i++){
    const a=PI*2*i/3, p=new V(.92*Math.cos(a),.92*Math.sin(a),.25)
    const path=new T.LineCurve3(p,new V(0,0,.935))
    feed.shape(new T.TubeGeometry(path,1,.026,5),steel,new V(),new V(1,1,1),new T.Euler())
  }
  feed.build(dish)
}

export function market(g:T.Group,i:number,l:number,d:number){
  const s=i%2?1:-1
  const stand=group(g,s*l*.724,0,-d-3.36)
  stand.rotation.y=-s*.207
  stall(stand,i)
  dining(g,i,s*(l*.724-5.82),d)
  utilities(g,s*(l-.47),d,i)
  pool(g,stalls[i].color,stand.position.x,-d+2,16,19,.55)
  const district=group(g,-s*l*.706,0,-d-2.79)
  district.rotation.y=s*.226
  const [label,sub]=districts[i]
  const color=i%2?pink:cyan
  lightbox(district,label,sub,color,i%2?'#641548':'#0c4564',7.4,2.07,4.37)
  const supports=new Form()
  for (const a of [-1,1])
    supports.box(ink,a*2.66,1.546,0,.157,3.65,.14)
      .box(steel,a*1.54,2.358,0,.094,2.74,.07,0,-a*.849)
  supports.box(ink,0,.37,0,8.23,1.87,3.15).build(district)
  pool(g,color,district.position.x,-d+2,14,22,.31)
  const vertical=group(g,l+.6,0,-d-1.15)
  vertical.rotation.y=-.76
  lightbox(vertical,['美食街','亚罗街','茶餐室','夜市'][i],'',i%2?0xff3978:0xb781ff,
    i%2?'#ba164a':'#61209c',1.79,8.85,4.39,true)
  lanterns(g,l,d,i)
  const base=new Form()
  for(let j=-3;j<=3;j++){
    const x=j*l*.29
    const h=1.15+.48*Math.cos(i+j*2.37)
    base.box(0x262443,x,h-2,-d-7.125,l*.28,4,4.29)
      .box(0x524877,x,h,-d-7.125,l*.285,.113,4.35)
      .neon(i%2?pink:0x7a8ffa,x,h-.22,-d-4.958,l*.271,.055,.053)
  }
  base.build(g)
  tangki(g,-s*6.56,-d-6.79,i%2===1)
  palm(g,-s*(l-1.91),-d-5.73,7.37+.62*i)
  if(i!==0)palm(g,s*(l-14.96),-d-5,5.18+.336*i)
}
