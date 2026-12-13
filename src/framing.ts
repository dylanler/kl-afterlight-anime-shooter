import * as T from 'three'
import { clamp, V } from './graphics'
import type { Foe } from './game'

export const aimHeight = .425
const up = new V(0,1,0)
export class Framing {
  private idle = 0
  private spread = 0
  reticle = aimHeight
  reset() {
    this.idle = this.spread = 0
    this.reticle = aimHeight
  }
  // Pick the closest bearing, never the arithmetic mean of drones on
  // opposite sides of the player. Manual input always takes priority.
  follow(dt:number,manual:boolean,pos:T.Vector3,foes:Foe[],yaw:number,pitch:number) {
    this.idle=manual?0:this.idle+dt
    let angle=Infinity, elevation=pitch, width=0
    for(const e of foes) {
      if(e.drop>0)continue
      const delta=e.obj.position.clone().sub(pos).applyAxisAngle(up,-yaw)
      const range=Math.hypot(delta.x,delta.z)
      const bearing=Math.atan2(-delta.x,-delta.z)
      if(Math.abs(bearing)<Math.abs(angle)){
        angle=bearing
        elevation=Math.atan2(delta.y-1.61,Math.max(1,range))-.08
      }
      if(delta.z<0)width=Math.max(width,Math.abs(delta.x)/(4-delta.z))
    }
    this.spread=T.MathUtils.damp(this.spread,clamp((width-.52)*2.1,0,1),3,dt)
    if(this.idle>1.65 && isFinite(angle)){
      const ease=clamp((this.idle-1.65)*2,0,1)*dt
      yaw+=clamp(angle*1.7,-.95,.95)*ease*T.MathUtils.smoothstep(Math.abs(angle),.22,.51)
      pitch+=clamp(elevation-pitch,-.3,.3)*ease*1.8
    }
    return {yaw,pitch}
  }
  aim(cam:T.PerspectiveCamera,player:T.Vector3,yaw:number,pitch:number,shake:number){
    // Separate low aim from orbit. The horizon stays in view on the deck,
    // while jumping and standing on cover unlock steeper angles.
    const orbit=clamp(pitch,-.258-.115*player.y,.134)
    const slope=Math.tan(T.MathUtils.degToRad(cam.fov/2))
    const aim=pitch+Math.atan((1-2*aimHeight)*slope)
    this.reticle=.5-.5*Math.tan(aim-orbit)/slope
    cam.rotation.set(orbit,yaw,0,'YXZ')
    const shoulder=clamp(cam.aspect*.48,.34,.71)
    const reach=(cam.aspect<.9?3.56:3.93)+this.spread*.36
    cam.position.set(shoulder,0,reach).applyQuaternion(cam.quaternion).add(player)
    cam.position.y+=1.61
    if(shake){
      cam.position.x+=(Math.random()-.5)*shake
      cam.position.y+=(Math.random()-.5)*shake
    }
    cam.updateMatrixWorld()
    return aim
  }
}

// Project all four corners, since a sign can cross the corner of the
// viewport even if its centre is off screen. Do the layout in CSS pixels.
export function signSafeZone(scene:T.Scene) {
  const controls=document.querySelector('aside')!
  const signs:T.Object3D[]=[]
  scene.traverse(o=>{if(o.userData.horizontalSign)signs.push(o)})
  const face=[new V(-.5,-.5),new V(-.5,.5),new V(.5,.5),new V(.5,-.5)]
  const p=new V(),pixel=new T.Vector2()
  const projected=signs.map(sign=>({sign,bounds:new T.Box2()}))
  function visible(node:T.Object3D) {
    for(let o:T.Object3D|null=node;o;o=o.parent)if(!o.visible)return false
    return true
  }
  return (camera:T.PerspectiveCamera)=>{
    const {offsetLeft:x,offsetTop:y,offsetWidth:w,offsetHeight:h}=controls
    for(const {sign,bounds} of projected){
      bounds.makeEmpty()
      if(!visible(sign))continue
      for(const corner of face){
        p.copy(corner).applyMatrix4(sign.matrixWorld).project(camera)
        if(p.z>1)continue
        bounds.expandByPoint(pixel.set((1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2))
      }
      bounds.expandByScalar(15)
    }
    // Keep a stable top-right anchor whenever free. Alternate docks are
    // separated from the score and spaced away from the signs' lit trim.
    const docks=[[x,y]]
    if(innerWidth*.6+w<x)docks.push([innerWidth*.6,y])
    docks.push([x,innerHeight*.39],[x,innerHeight*.5])
    const free=(left:number,top:number,b:T.Box2)=>
      b.min.x>=left+w || b.max.x<=left || b.min.y>=top+h || b.max.y<=top
    const mamak=projected.find(({sign})=>sign.name==='MAMAK 24')!
    const [left,top]=docks.find(([a,b])=>projected.every(({bounds})=>free(a,b,bounds)))
      ?? docks.find(([a,b])=>free(a,b,mamak.bounds)) ?? docks[0]
    const offset=left===x && top===y ? '' : `translate(${Math.round(left-x)}px,${Math.round(top-y)}px)`
    if(controls.style.transform!==offset)controls.style.transform=offset
  }
}
