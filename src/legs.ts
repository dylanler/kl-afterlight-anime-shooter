import * as T from 'three'
import { Form, group, ink, charcoal, steel, lime, shadow, clamp, V, PI } from './graphics'

const thigh = .501, calf = .492, ankle = .104
export function leg(scene:T.Scene,root:T.Group,side:number) {
  const hip=group(root,side*.099), knee=group(hip,0,-thigh), foot=group(knee,0,-calf)
  const contact=shadow(scene,0,0,.37,.54)
  const s=side
  const pants = new Form('fabric')
  pants.shell(0x332e54,[
    [-.548,.018,.02],[-.514,.061,.065],[-.47,.067,.069],[-.405,.069,.076],[-.361,.076,.078],
    [-.27,.087,.084],[-.151,.107,.112],[-.072,.11,.12],[-.005,.105,.114],[.05,.073,.076],
  ],.005,26)
  .shell(ink,[[-.24,.096,.1],[-.224,.098,.101],[-.192,.105,.112]],.003,24)
  .shell(0x18162f,[[-.439,.074,.079],[-.409,.075,.081],[-.395,.082,.087],[-.36,.082,.086]],.003,24)
  .finish('vinyl')
  .box(ink,s*.097,-.201,.003,.058,.181,.143,.005,-s*.052)
  .box(0x504970,s*.103,-.188,.012,.06,.119,.145,.004,-s*.052)
  .neon(lime,s*.109,-.163,.087,.03,.054,.008)
  .neon(lime,s*.074,-.306,.039,.01,.099,.014,-s*.104)
  .build(hip).scale.set(.89,1,.88)
  const boot = new Form('vinyl')
  boot.shell(ink,[
    [-.51,.053,.055],[-.395,.061,.066],[-.36,.059,.065],[-.271,.071,.079],[-.167,.091,.088,0,.012],
    [-.091,.088,.08,0,.009],[-.039,.076,.076],[.016,.066,.068],
  ],.005,24)
  .shell(0x4d446a,[[-.293,.074,.08],[-.244,.084,.092],[-.15,.098,.099,0,.008],[-.108,.094,.092,0,.009]],.003,24)
  .shell(charcoal,[[-.348,.066,.074],[-.306,.078,.085],[-.283,.073,.079]],.003,20)
  .shell(ink,[[-.143,.102,.11],[-.079,.097,.097]],.004,26)
  .shell(lime,[[-.105,.1,.105],[-.093,.101,.105]],0,26,false)
  .box(ink,0,-.207,.091,.07,.144,.026,.003,0,.15)
  .neon(lime,0,-.201,.106,.031,.105,.008,0,.15)
  .box(steel,s*.08,-.19,0,.034,.16,.114,.004,-s*.112)
  .finish('alloy')
  .box(ink,s*.061,-.056,.04,.04,.128,.06,.003,-s*.1)
  .neon(lime,s*.061,-.054,.073,.014,.062,.01,-s*.1)
  .build(knee).scale.set(.83,1.08,.85)
  new Form('vinyl')
    .shell(ink,[[-ankle,.001,.001],[-ankle,.079,.16,0,-.062],[-.084,.088,.169,0,-.062],[-.066,.087,.16,0,-.059]],.004,28)
    .shell(0x393350,[[-.078,.092,.163,0,-.059],[-.037,.088,.162,0,-.061],[-.009,.085,.119,0,-.018],[.031,.076,.079],[.075,.069,.079]],.005,28)
    .shell(ink,[[.012,.081,.089],[.044,.085,.092],[.077,.079,.087]],.004,26)
    .box(ink,0,-.035,.086,.128,.077,.05,.004)
    .neon(lime,0,-.042,.115,.105,.025,.009)
    .box(steel,0,.019,.083,.067,.056,.03,.002)
    .build(foot).scale.set(.84,1,.81)
  const point=new V(), planted=new V(), goal=new V()
  let down=false
  // Stance is a world-space constraint. Swing starts and ends at opposite
  // ends of the support interval, even on a diagonal or backward stride.
  return (height:number,phase:number,motion:T.Vector3,air:boolean,dash:boolean,floor:number)=>{
    const speed=motion.length()
    const cycle=(phase+(side>0?.5:0))%1
    const duty=.62-.39*speed
    const swing=clamp((cycle-duty)/(1-duty),0,1)
    const lift=Math.sin(PI*swing)
    const support = cycle<duty && !air && !dash && speed>.05
    hip.position.y=height-.024
    const reach=.397*speed
    const stride=reach*(support?1-2*cycle/duty:-Math.cos(swing*PI))
    goal.set(s*(.196-.093*speed)+stride*motion.x,ankle,
      s*(air?.234:.14)*(1-speed)+stride*motion.z)
    if(support){
      if(!down)planted.copy(root.localToWorld(goal.clone()))
      goal.copy(planted)
      root.worldToLocal(goal)
    }
    down=support
    if(air||dash)goal.set(.144*s,ankle+(s>0?.235:.131),s*.225+(dash?.18:0))
    else goal.y+=lift*speed*.35
    const x=goal.x-hip.position.x, z=goal.z
    const y=hip.position.y-goal.y
    const bend=Math.acos(clamp((x*x+y*y+z*z-thigh*thigh-calf*calf)/(2*thigh*calf),-1,1))
    const pitch=Math.atan2(-z,Math.hypot(x,y))+Math.atan2(calf*Math.sin(bend),thigh+calf*Math.cos(bend))
    hip.rotation.set(pitch,0,Math.atan2(x,y),'ZXY')
    knee.rotation.x=-bend
    foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert()
    foot.rotateY(-s*.18)
    foot.rotateX(air?-.48:dash?-.16:-.49*lift*speed)
    foot.getWorldPosition(point)
    contact.position.set(point.x,floor+.022,point.z)
    contact.rotation.set(-PI/2,root.rotation.y,0,'YXZ')
    contact.material.opacity=clamp(1.1-(point.y-ankle-floor)*4,0,1)
  }
}
