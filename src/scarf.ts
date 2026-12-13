import * as T from 'three'
import { V } from './graphics'

// A damped chain with a pinned collar and distance constraints. Simulate in
// the character frame, with acceleration from travel, lift and turns.
export function ribbon(body:T.Group, index:number) {
  const length=index?.87:1.15, nodes=16, segments=44, sides=10
  const rest=length/nodes
  const root=new V(index?-.082:-.14,index?.549:.602,.157)
  const points=Array.from({length:nodes+1},(_,i)=>root.clone().addScaledVector(new V(-.72,index?-.61:-.32,.54),i*rest))
  const last=points.map(p=>p.clone())
  const curve=new T.CatmullRomCurve3(points)
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array((segments+1)*sides*3),3).setUsage(T.DynamicDrawUsage)
  const indices:number[]=[], uv:number[]=[]
  for(let i=0;i<=segments;i++) {
    for(let j=0;j<sides;j++){
      const angle=2*Math.PI*j/sides
      uv.push(i/segments,.5+.5*Math.cos(angle))
      const k=i*sides+j, next=i*sides+(j+1)%sides
      if(i<segments)indices.push(k,next,k+sides,next,next+sides,k+sides)
    }
  }
  geometry.setAttribute('position',positions)
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec2 tex;
      varying vec3 n;
      void main() {
        tex=uv;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying vec3 n;
      void main() {
        vec3 normal=normalize(n)*(gl_FrontFacing?1.:-1.);
        float sun=dot(normal,mat3(viewMatrix)*normalize(vec3(.6,.8,-.4)));
        float edge=min(tex.y,1.-tex.y);
        float piping=1.-smoothstep(.035,.115,edge);
        float stripe=tex.x+.038*tex.y;
        vec3 col=mix(vec3(.2,.36,.009),vec3(.91,1.45,.012),.52+.48*sun);
        col+=vec3(.67,.89,.12)*piping;
        col+=vec3(.17,.23,.078)*pow(abs(normal.x),3.);
        if(abs(stripe-.9)<.011 || abs(stripe-.944)<.006) col*=.063;
        if(abs(tex.y-.28)<.046 && tex.x<.84) col*=.52;
        if(edge<.017)col=vec3(.028,.019,.062);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }))
  mesh.frustumCulled=false
  body.add(mesh)
  let accumulator=0
  const dt=1/90, delta=new V(), p=new V(), tangent=new V(), across=new V(), normal=new V(), offset=new V()
  return (elapsed:number,t:number, motion:T.Vector3, airborne:boolean, dash:boolean, turn:number)=>{
    accumulator+=elapsed
    while(accumulator>=dt) {
      accumulator-=dt
      for(let i=1;i<=nodes;i++) {
        const point=points[i], u=i/nodes
        const wave=t*3.5-u*7.7+index*1.35
        delta.subVectors(point,last[i]).multiplyScalar(.923)
        last[i].copy(point)
        point.add(delta)
        // The two tails fan apart first, then trail in the same crosswind.
        point.x+=dt*dt*(-24*(1-u)-(index?9:13)-13*motion.x-turn*5)
        point.y+=dt*dt*((index?-23:-9)+20*Math.sin(wave)+(airborne||dash?16:0)+8*motion.length())
        point.z+=dt*dt*(11+4*Math.cos(wave)-motion.z*13+(dash?37:0))
      }
      for(let pass=0;pass<5;pass++) {
        for(let i=1;i<=nodes;i++) {
          const a=points[i-1], b=points[i]
          delta.subVectors(b,a)
          delta.multiplyScalar(1-rest/Math.max(.0001,delta.length()))
          if(i>1)a.addScaledVector(delta,.5)
          b.addScaledVector(delta,i===1?-1:-.5)
          b.z=Math.max(.164,b.z)
        }
      }
    }
    for(let i=0;i<=segments;i++) {
      const u=i/segments
      curve.getPoint(u,p)
      curve.getTangent(u,tangent)
      // Curl the fabric across its width and bevel the edges so the
      // silhouette keeps some thickness even when viewed edge-on.
      const twist=.62*Math.sin(t*3.6-u*7.3+index)+.25*u
      across.set(Math.sin(twist),.12,Math.cos(twist)).cross(tangent).normalize()
      normal.crossVectors(tangent,across).normalize()
      const width=(index?.041:.066)*(1.-.23*u)
      for(let j=0;j<sides;j++){
        const a=2*Math.PI*j/sides, w=Math.cos(a)
        offset.copy(p).addScaledVector(across,width*w)
          .addScaledVector(normal,.006*Math.sin(a)+.019*w*w)
          .addScaledVector(tangent,-.043*(1+w)*u**14)
        positions.setXYZ(i*sides+j,offset.x,offset.y,offset.z)
      }
    }
    positions.needsUpdate=true
    geometry.computeVertexNormals()
  }
}
