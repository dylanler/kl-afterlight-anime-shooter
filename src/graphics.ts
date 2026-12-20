import * as T from 'three'

export const V = T.Vector3
export const PI = Math.PI
export const clamp = T.MathUtils.clamp
export const ink = 0x100e25,
  charcoal = 0x252342,
  steel = 0x54517c,
  snow = 0xf3efff
export const lime = 0xceff2d,
  pink = 0xff236d,
  cyan = 0x42fdfa
export const flat = (color: number) => new T.MeshBasicMaterial({ color })

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}

// Retain the ink silhouette and graphic light bands over the physical BRDF.
// Packed material parameters keep the rigid assemblies in one draw call.
export type Finish = 'fabric' | 'alloy' | 'paint' | 'silk' | 'vinyl'
const finish: Record<Finish, [number,number]> = {
  fabric: [.77,.025], alloy: [.33,.64], paint: [.46,.21], silk: [.39,.09], vinyl: [.29,.04],
}
export const wind = {value: new V()}
function surface(silk = false) {
  const mat = new T.MeshStandardMaterial({vertexColors: true})
  mat.customProgramCacheKey = () => silk ? 'silver' : 'paint'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind
    const channels = 'varying vec3 vFinish, vWorld; varying float vHeight;'
    shader.vertexShader = 'attribute vec3 finish; uniform vec3 wind;\n'+channels+'\n'+shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFinish=finish;
        vHeight=position.y;
        ${silk ? `
          float loose=pow(1.-smoothstep(-.17,.23,position.y),1.55);
          float flutter=sin(wind.x*5.+position.x*12.+position.z*9.+position.y*10.);
          transformed.x+=loose*(.03+.049*flutter+wind.y);
          transformed.y+=loose*(wind.z+.019*flutter);
          transformed.z+=loose*(.024*flutter+wind.z*.66);` : ''}
        vWorld=(modelMatrix*vec4(transformed,1.)).xyz;`)
    shader.fragmentShader = channels+'\n'+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        roughnessFactor=vFinish.x;
        metalnessFactor=vFinish.y;`)
      .replace('#include <opaque_fragment>', `
        vec3 n = normal;
        vec3 viewDir = vViewPosition / max(length(vViewPosition), 0.0001);
        float edge = 1.-clamp(dot(n,viewDir),0.,1.);
        vec3 sun = mat3(viewMatrix)*normalize(vec3(.28,.54,-1.));
        float d = dot(n,sun);
        float side = dot(n,mat3(viewMatrix)*vec3(1.,0.,0.));
        vec3 rim = mix(vec3(.055,.28,1.),vec3(1.,.068,.32),smoothstep(-.67,.64,side));
        rim = mix(rim,vec3(1.65,.58,.23),smoothstep(.04,.64,d));
        float strip = exp(-1.1*abs(abs(vWorld.x)-10.6)-1.3*abs(vWorld.y));
        float rail = exp(-.92*abs(max(abs(vWorld.x)-19.,abs(vWorld.z)-17.))-abs(vWorld.y-1.));
        vec3 spill = mix(vec3(.7,.011,.16),vec3(.012,.52,.75),step(0.,vWorld.x))*(strip+rail);
        vec3 pigment = diffuseColor.rgb;
        vec3 lit = outgoingLight + pigment*vec3(.16,.13,.34);
        lit += (.14+pigment)*spill;
        lit += (smoothstep(.72,.92,edge)*.54+pow(edge,4.)*.46)*rim;
        lit += smoothstep(.23,.275,d)*(.15*pigment+vec3(.022,.008,.014));
        // Subtle brushed-metal anisotropic highlight on metallic alloy trims
        float aniso = step(0.45, vFinish.y) * pow(max(0., 1. - abs(dot(n, normalize(viewDir + sun)))), 6.) * 0.28;
        lit += rim * aniso;
        ${silk ? `
          float band=abs(vHeight-.17+.047*n.x+.015*n.z);
          lit=mix(lit,pigment*vec3(.78,.72,.99),.38);
          lit+=vec3(.62,.53,.6)*(1.-smoothstep(.012,.024,band))*(.5+.5*n.y);
          lit+=vec3(.23,.17,.15)*smoothstep(.215,.34,vHeight);` : ''}
        outgoingLight=mix(lit,pigment*vFinish.z,step(.01,vFinish.z));
        #include <opaque_fragment>`)
  }
  return mat
}
const surfaces = { solid:surface(), silk:surface(true) }
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(1, 16, 10)
const drum = new T.CylinderGeometry(1, 1, 1, 16)
const outline = new T.MeshBasicMaterial({ color: 0x0a081b, side: T.BackSide })
const zero = new V()

// Pack all the colored parts of one rigid body into two draw calls, including ink.
export class Form {
  private indices: number[] = []
  private outlineIndices: number[] = []
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private lights: number[] = []
  private contours: number[] = []
  constructor(private material: Finish = 'paint') {}
  finish(material: Finish) {
    this.material = material
    return this
  }
  shape(
    geo: T.BufferGeometry,
    color: number,
    pos: T.Vector3,
    size: T.Vector3,
    rot: T.Euler,
    edge = 0,
    lit = true,
  ) {
    const a = geo.attributes,
      idx = geo.index,
      c = new T.Color(color)
    const q = new T.Quaternion().setFromEuler(rot)
    const mat = new T.Matrix4().compose(pos, q, size)
    const norm = new T.Matrix3().getNormalMatrix(mat)
    const v = new V(),
      center = new V()
    if (edge) {
      geo.computeBoundingBox()
      geo.boundingBox!.getCenter(center)
    }
    const start = this.positions.length / 3, border = this.contours.length / 3
    for (let i = 0; i < (idx?.count ?? a.position.count); i++) {
      const j = idx ? idx.getX(i) : i
      this.indices.push(start+j)
      if(edge) this.outlineIndices.push(border+j)
    }
    for (let j = 0; j < a.position.count; j++) {
      v.fromBufferAttribute(a.position, j).applyMatrix4(mat)
      this.positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(a.normal, j).applyNormalMatrix(norm)
      this.normals.push(v.x, v.y, v.z)
      this.colors.push(c.r, c.g, c.b)
      this.lights.push(...finish[this.material], lit ? 0 : 1.85)
      if (edge) {
        v.fromBufferAttribute(a.position, j).sub(center).multiply(size)
        v.addScaledVector(v.clone().normalize(), edge * 1.65)
          .add(center.clone().multiply(size))
          .applyQuaternion(q)
          .add(pos)
        this.contours.push(v.x, v.y, v.z)
      }
    }
    return this
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    edge = 0,
    rz = 0,
    rx = 0,
    ry = 0,
    lit = true,
  ) {
    return this.shape(cube, c, new V(x, y, z), new V(w, h, d), new T.Euler(rx, ry, rz), edge, lit)
  }
  neon(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, rx = 0, ry = 0) {
    return this.box(c, x, y, z, w, h, d, 0, rz, rx, ry, false)
  }
  ball(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    edge = 0.008,
    lit = true,
  ) {
    return this.shape(ball, c, new V(x, y, z), new V(w, h, d), new T.Euler(), edge, lit)
  }
  drum(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    edge = 0,
    rx = 0,
    rz = 0,
    lit = true,
  ) {
    return this.shape(drum, c, new V(x, y, z), new V(r, h, r), new T.Euler(rx, 0, rz), edge, lit)
  }
  // Elliptical cross sections [height, half width, half depth, x-offset, z-offset].
  shell(c: number, rings: number[][], edge = 0.008, sides = 12, lit = true) {
    const p: number[] = [], idx: number[] = []
    const point = (row: number, j: number) => {
      const [y, x, z, dx = 0, dz = 0] = rings[row]
      const t = (j * 2 * PI) / sides
      p.push(dx + x * Math.sin(t), y, dz + z * Math.cos(t))
    }
    for (let r=0; r<rings.length; r++) {
      for (let i=0; i<sides; i++) {
        point(r,i)
        if(r===rings.length-1) continue
        const a=r*sides+i, b=r*sides+(i+1)%sides
        idx.push(a,b,a+sides, a+sides,b,b+sides)
      }
    }
    const g = new T.BufferGeometry()
    g.setIndex(idx)
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.computeVertexNormals()
    return this.shape(g, c, zero, new V(1, 1, 1), new T.Euler(), edge, lit)
  }
  build(parent: T.Object3D, x = 0, y = 0, z = 0) {
    const geo = new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('finish', new T.Float32BufferAttribute(this.lights, 3))
    const mesh = new T.Mesh(geo, this.material === 'silk' ? surfaces.silk : surfaces.solid)
    mesh.receiveShadow = true
    if (this.contours.length) {
      const lines = new T.BufferGeometry()
      lines.setIndex(this.outlineIndices)
      lines.setAttribute('position', new T.Float32BufferAttribute(this.contours, 3))
      mesh.add(new T.Mesh(lines, outline))
    }
    parent.add(mesh)
    mesh.position.set(x, y, z)
    return mesh
  }
}

export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
const square = new T.PlaneGeometry()
export function card(
  parent: T.Object3D,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  ry = 0,
  rx = 0,
  opacity = 1,
) {
  const m = new T.Mesh(
    square,
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity }),
  )
  m.scale.set(w, h, 1)
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, 0, 'YXZ')
  parent.add(m)
  return m
}
const gradient = paint(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [pos, a] of [
    [0, 1],
    [0.15, 0.6],
    [0.38, 0.22],
    [0.7, 0.055],
    [1, 0],
  ])
    g.addColorStop(pos, `rgba(255,255,255,${a})`)
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function glow(
  parent: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  opacity = 0.84,
) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: gradient,
      color: c,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity,
    }),
  )
  s.position.set(x, y, z)
  s.scale.set(w, h, 1)
  parent.add(s)
  return s
}
const shadowMap = paint(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#08041dcc')
  g.addColorStop(0.64, '#0904218a')
  g.addColorStop(1, '#08041d00')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function shadow(parent: T.Object3D, x: number, z: number, w: number, d: number) {
  return card(parent, shadowMap, x, 0.022, z, w, d, 0, -PI / 2)
}
export function pool(
  parent: T.Object3D,
  c: number,
  x: number,
  z: number,
  w: number,
  d: number,
  opacity = 0.32,
) {
  const s = card(parent, gradient, x, 0.018, z, w, d, 0, -PI / 2, opacity)
  s.material.color.setHex(c)
  s.material.blending = T.AdditiveBlending
  return s
}
