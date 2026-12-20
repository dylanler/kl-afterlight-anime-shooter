import * as T from 'three'
import { clamp, V } from './graphics'
import type { Foe } from './game'

export const aimHeight = .425
const up = new V(0,1,0)
const _followDelta = new V()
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
      _followDelta.copy(e.obj.position).sub(pos).applyAxisAngle(up,-yaw)
      const range=Math.hypot(_followDelta.x,_followDelta.z)
      const bearing=Math.atan2(-_followDelta.x,-_followDelta.z)
      if(Math.abs(bearing)<Math.abs(angle)){
        angle=bearing
        elevation=Math.atan2(_followDelta.y-1.61,Math.max(1,range))-.08
      }
      if(_followDelta.z<0)width=Math.max(width,Math.abs(_followDelta.x)/(4-_followDelta.z))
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
