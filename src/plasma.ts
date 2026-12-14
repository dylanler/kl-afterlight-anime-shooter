import * as T from 'three'
import { V, glow, lime, pink, cyan } from './graphics'

// Plasma travels along +Z. Each filament is a tapered volume with its own
// phase, so the braid reads from the side as well as head-on.
const clock = {value:0}
export function pulse(time:number) {
  clock.value=time
}
function filament(tint:number, length:number, width:number, twist:number, phase:number, power:number) {
  const geo = new T.CylinderGeometry(1,1,1,9,28,true).rotateX(Math.PI/2)
  const mat = new T.ShaderMaterial({
    uniforms:{time:clock, tint:{value:new T.Color(tint).multiplyScalar(power)},
      shape:{value:new T.Vector4(length,width,twist,phase)}},
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      varying float age, shine;
      uniform vec4 shape;
      uniform float time;
      void main(){
        age=.5-position.z;
        float angle=shape.w+age*11.-time*18.;
        float flare=sin(age*3.14159);
        float radius = pow(1.-age,1.4)*smoothstep(.0,.09,age);
        float offset=shape.z*flare*(.7+.3*cos(angle*2.));
        vec2 orbit=vec2(cos(angle),sin(angle))*offset;
        vec3 p=vec3(orbit+position.xy*radius*shape.y,-age*shape.x);
        shine=.75+.25*sin(angle+age*12.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float age, shine;
      void main(){
        gl_FragColor=vec4(tint*(.8+.6*shine),1.-age);
      }`,
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  return mesh
}

// A radial corona and diffraction spikes with a hot centre that rolls
// into the scene's bloom threshold. The quad faces the camera in both views.
function flare(tint:number, strength:number, hostile = false) {
  const material=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(tint).multiplyScalar(strength)}, time:clock},
    defines: hostile ? { HOSTILE: 1 } : {},
    transparent:true, depthWrite:false, blending:hostile ? T.NormalBlending : T.AdditiveBlending,
    vertexShader:`
      varying vec2 q;
      void main(){
        q=2.*uv-1.;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec2 span=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        #ifdef HOSTILE
          // Keep the head legible at range, even in the wide mobile view.
          span=max(span,vec2(-.166*p.z/projectionMatrix[1][1]));
        #endif
        p.xy+=position.xy*span;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 q;
      uniform float time;
      uniform vec3 tint;
      void main(){
        vec2 v=abs(q);
        float r=length(v);
        float star=exp(-14.*v.x-72.*v.y)+exp(-90.*v.x-12.*v.y);
        float rays=exp(-112.*abs(v.x-v.y*.76)-9.*r);
        float halo=exp(-6.8*r)+.11*exp(-45.*abs(r-.21));
        float power=(.92+.08*sin(time*35.))*(halo+1.6*star+.42*rays);
        vec3 col=tint*power+vec3(5.,3.6,1.9)*exp(-r*r*530.);
        #ifdef HOSTILE
          // A black keyline cuts through emissive signs. The clipped
          // diamond and ivory rim stay distinct from circular enemy cores.
          float d=max(v.x*1.11+v.y*.85,max(v.x*1.25,v.y));
          float aa=max(fwidth(d)*.55,.006);
          float alpha=1.-smoothstep(.315-aa,.315+aa,d);
          vec3 head=mix(vec3(3.2,1.22,.16),vec3(1.6,.009,.03),smoothstep(.04,.15,d));
          head=mix(head,vec3(1.66,1.12,.48),smoothstep(.145-aa,.145+aa,d));
          head=mix(head,vec3(.012,.002,.035),smoothstep(.222-aa,.222+aa,d));
          gl_FragColor=vec4(mix(col,head,alpha),max(alpha,.55*(1.-smoothstep(.28,.72,r))));
        #else
          gl_FragColor=vec4(col,1.-smoothstep(.7,1.,r));
        #endif
      }`,
  })
  return new T.Mesh(new T.PlaneGeometry(),material)
}

const bolt = new T.Group()
bolt.add(filament(0xff134b,1.49,.121,0,0,2.3),filament(0xffd088,1.12,.044,0,1,5.1))
for(let i=0;i<3;i++)bolt.add(filament(i===0?0xff8524:pink,1.32+i*.18,.026,.106,2.094*i,3))
const corona=flare(0xff0741,2.8,true)
corona.renderOrder=2
corona.scale.setScalar(1.48)
bolt.add(corona)
glow(bolt,0xff145b,0,0,-.17,1.38,.57,.69)
export const makeBolt=()=>bolt.clone()

const stream = new T.Group()
stream.add(filament(lime,1,.037,0,0,2.1),filament(0xf7ffff,1,.014,0,1,3.6),
  filament(cyan,1,.016,.049,0,1.85),filament(lime,1,.012,.048,Math.PI,2.65))
// The emitter sits at the thick end and the beam narrows towards the hit.
export function tracer(a:T.Vector3,b:T.Vector3) {
  const obj=stream.clone()
  obj.position.copy(a)
  obj.lookAt(a.clone().sub(b).add(a))
  obj.scale.z=a.distanceTo(b)
  return obj
}
const flares=new Map<number,T.Mesh>()
export function burst(color:number) {
  if(!flares.has(color))flares.set(color,flare(color,2.25))
  return flares.get(color)!.clone()
}
