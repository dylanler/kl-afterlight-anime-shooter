import * as T from 'three'
import { Form, group, ink, lime, PI, steel, V } from './graphics'

// Sweep a flattened, tapered section along each lock. Its broad axis follows
// the head circumference, so separate layers can curl over one another.
function lock(form:Form, color:number, points:number[][], width:number, depth:number, angle:number) {
  const path = new T.CatmullRomCurve3(points.map(([x,y,z])=>new V(x,y,z)))
  const along = 24, around = 10
  const axis = new V(Math.cos(angle),0,-Math.sin(angle))
  const positions:number[] = [], indices:number[] = []
  for(let i=0;i<=along;i++) {
    const t=i/along, p=path.getPoint(t), tangent=path.getTangent(t)
    const out = new V().crossVectors(tangent,axis).normalize()
    const side = new V().crossVectors(out,tangent)
    const size = Math.sin(PI*t)**.73 * (1.25-.5*t)
    for(let j=0;j<around;j++) {
      const a=j*PI*2/around
      const v=p.clone().addScaledVector(side,width*size*Math.cos(a)).addScaledVector(out,depth*size*Math.sin(a))
      positions.push(v.x,v.y,v.z)
      const k=i*around+j, next=i*around+(j+1)%around
      if(i<along)indices.push(k,next,k+around,k+around,next,next+around)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  form.shape(g,color,new V(),new V(1,1,1),new T.Euler())
}

export function bob(head:T.Group) {
  head.scale.set(.69,.67,.69)
  const hair = new Form('silk')
  const cap = new T.SphereGeometry(1,40,24)
  hair.shape(cap,0xc1b6dc,new V(0,.109,.011),new V(.233,.219,.231),new T.Euler(),.005)
  for(let layer=0;layer<2;layer++) {
    for(let i=-7;i<=7;i++) {
      const angle = (i+layer*.47)*.269
      const x=Math.sin(angle), z=Math.cos(angle)
      const swept = .064 + .034*Math.sin(i*2) + layer*.069
      const tip = -.193+.045*Math.cos(i*4.13)+layer*.084+.046*Math.abs(x)
      const r = .211+layer*.018
      const points=[
        [-.052,.324,.016],
        [x*.103-.034,.304+layer*.01,.023+z*.109],
        [x*.189-.014,.233,.017+z*(r-.038)],
        [x*r,.112,.009+z*r],
        [x*(r-.009)+swept*.35,.002+layer*.026,.009+z*(r+.006)],
        [x*(r+.018)+swept,tip,z*(r+.061)+.02],
      ]
      const tone = layer ? [0xfff7fd,0xe6e2fa,0xf4eeff,0xe3d8f8] : [0x9b92c5,0xbfb4e2,0xd3ccf2,0xc9c2e7]
      lock(hair,tone[(i+7)%4],points,layer?.059:.063,layer?.026:.035,angle)
      if (layer && i%2===0) {
        const strand=points.map(([a,b,c],j)=>[a+x*.026+.006,b+.01*j,c+z*.028])
        lock(hair,0xfffaff,strand,.005,.004,angle)
      }
    }
  }
  // Windblown silhouette and fine silver flyaways.
  for(let i=0; i<7; i++) {
    const y=.183-i*.043
    lock(hair,i%2?0xc9c2ed:0xfff5ff,[[-.036,.329,.016],[.096,.285,.13],[.185,y+.062,.171],[.254,y-.004,.158],[.408-.082*(i%3),y+.061-i*.012,.19]],i%2?.029:.012,.012,.92)
  }
  lock(hair,0xfff1ff,[[.026,.311,.036],[-.105,.361,.054],[-.172,.33,.072],[-.174,.29,.075]],.009,.006,1.3)
  lock(hair,0xfff8ff,[[-.052,.312,.033],[-.191,.238,.121],[-.254,.08,.137],[-.238,-.072,.14],[-.269,-.116,.121]],.009,.006,-1.2)
  hair.build(head)

  const phones = new Form('vinyl')
  phones.shape(cap,0xf6b59b,new V(0,.019,-.047),new V(.184,.203,.168),new T.Euler(),.004)
  for(const s of [-1,1]) {
    // Fringe, tapered side locks and amber eyes beneath the headset.
    lock(phones,0xe2dbff,[[0,.325,0],[s*.147,.24,-.15],[s*.185,.126,-.16],
      [s*.171,-.01,-.164],[s*.18,-.139,-.118]],.042,.033,s*1.85)
    phones.ball(ink,s*.081,.002,-.201,.043,.025,.012,.001)
      .ball(0xffbc6a,s*.081,.001,-.21,.017,.019,.008,.001)
      .ball(ink,s*.081,.004,-.217,.009,.014,.004,0)
      .ball(0xffffff,s*.073,.011,-.22,.005,.005,.004,0,false)
      .box(ink,s*.087,.03,-.201,.101,.012,.014,.001,s*.16)
    const ear=group(head,s*.224,.05,-.002)
    ear.rotation.y=-s*.2
    const pad=new Form()
    pad.drum(ink,s*.014,0,0,.115,.065,.004,0,PI/2)
       .drum(0x453d62,s*.052,0,0,.101,.035,.004,0,PI/2)
       .drum(ink,s*.072,0,0,.085,.019,.003,0,PI/2)
       .drum(steel,s*.086,0,0,.04,.012,.002,0,PI/2)
       .shape(new T.TorusGeometry(.078,.009,8,40),lime,new V(s*.085,0,0),new V(1,1,1),new T.Euler(0,PI/2,0),0,false)
       .box(ink,s*.038,.12,-.02,.044,.108,.036,.004,s*.1)
       .neon(lime,s*.043,.126,.0,.02,.069,.008,s*.1)
       .build(ear)
  }
  // Two enamel clips, offset like the ones in the title portrait.
  for(const i of [0,1]) {
    const x=-.161+i*.032, y=.197+i*.042
    phones.box(ink,x,y,.195,.118,.037,.023,.003,.47,-.26,-.56)
      .neon(lime,x-.005,y+.004,.206,.101,.022,.009,.47,-.26,-.56)
  }
  phones.build(head)
}
