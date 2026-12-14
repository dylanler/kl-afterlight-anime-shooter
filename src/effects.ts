import * as T from 'three'
import { V, PI, clamp, flat, group, lime, cyan, pink } from './graphics'
import { tracer, burst, pulse } from './plasma'
import type { Foe } from './game'
import { drawTiming, drawCutIn } from './balas'

const $ = (id: string) => document.getElementById(id)!
const ringShape = new T.TorusGeometry(1, 0.012, 5, 80)
const particleShape = new T.OctahedronGeometry(1)
const colors = new Map([lime, cyan, pink, 0xffb947, 0xffffff].map((v) => [v, luminous(v)]))
function luminous(color:number) {
  const mat=flat(color)
  mat.color.multiplyScalar(3.3)
  mat.blending=T.AdditiveBlending
  mat.transparent=true
  mat.depthWrite=false
  return mat
}
type Effect = {
  obj: T.Object3D
  age: number
  duration: number
  animate?: (progress: number, dt: number) => void
}
export class Effects {
  private layer: T.Group
  private flashLight = new T.PointLight(lime,0,3.9)
  incoming = new T.PointLight(0xff1549,0,3.4)
  private fx: Effect[] = []
  private damage: { p: T.Vector3; value: number; crit: boolean; t: number }[] = []
  private canvas = $('effects') as HTMLCanvasElement
  private c = this.canvas.getContext('2d')!
  private bannerTime = 0
  private portrait = document.querySelector<HTMLImageElement>('.status img')!
  private cutIn = 0
  hit = 0
  hurt = 0
  flash = 0
  private crit = false
  constructor(scene: T.Scene) {
    this.layer = group(scene)
    scene.add(this.flashLight,this.incoming)
  }
  resize() {
    const ratio = Math.min(devicePixelRatio, 1.75)
    this.canvas.width = innerWidth * ratio
    this.canvas.height = innerHeight * ratio
    this.canvas.style.width = innerWidth + 'px'
    this.canvas.style.height = innerHeight + 'px'
    this.c.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  clear() {
    this.layer.clear()
    this.flashLight.intensity=this.incoming.intensity=0
    this.fx = []
    this.damage = []
    this.hurt = this.flash = this.hit = this.bannerTime = this.cutIn = 0
  }
  message(text: string, time = 1.65) {
    $('banner').innerText = text
    this.bannerTime = time
  }
  private add(obj: T.Object3D, duration: number, animate?: Effect['animate']) {
    this.layer.add(obj)
    this.fx.push({ obj, duration, age: 0, animate })
  }
  landing(p: T.Vector3) {
    const ring = new T.Mesh(ringShape, colors.get(pink))
    ring.position.copy(p)
    ring.rotation.x = PI / 2
    this.add(ring, 0.75, u => ring.scale.setScalar(1.65 - u))
  }
  balas(origin: T.Vector3) {
    this.cutIn = 0.8
    this.sparks(origin, cyan, 18)
    for (const side of [-1, 1]) {
      const slash = new T.Mesh(ringShape, colors.get(side > 0 ? cyan : 0xffffff))
      slash.position.copy(origin)
      slash.rotation.set(PI * 0.38, side * 0.55, 0)
      this.add(slash, 0.34, u => {
        slash.scale.set(4 * (1 - (1 - u) ** 3), 1.45 * u, 1 - u)
        slash.rotation.y = side * (0.55 + u * 0.32)
      })
    }
  }
  threat(eta: number, charged: boolean, teach: boolean, aim: number, angle: number) {
    if (this.cutIn > 0) drawCutIn(this.c, this.portrait, 1 - this.cutIn / 0.8)
    drawTiming(this.c, eta, charged, teach, aim, angle)
  }
  tracer(a: T.Vector3, b: T.Vector3) {
    const beam=tracer(a,b)
    const flash=burst(lime)
    flash.position.copy(a)
    this.flashLight.position.copy(a)
    this.flashLight.intensity=4
    this.add(flash,.12,u=>flash.scale.setScalar(1.48*(1-u*u)))
    this.add(beam,.119,u=>{beam.scale.x=beam.scale.y=1-u*u})
  }
  shock(p: T.Vector3, r: number, arc = false) {
    const wave = new T.Mesh(ringShape, colors.get(arc ? cyan : lime))
    wave.position.copy(p)
    wave.position.y += 0.27
    wave.rotation.x = PI / 2
    this.add(wave, 0.394, (u) => wave.scale.setScalar(r * (1 - (1 - u) ** 3)))
    if (arc) {
      const slash = new T.Mesh(ringShape, colors.get(0xffffff))
      slash.rotation.x = PI / 2 + 0.139
      slash.position.copy(p)
      slash.position.y += 0.996
      this.add(slash, 0.295, (u) => slash.scale.setScalar(r * u))
      this.flash = 0.16
    }
  }
  sparks(p: T.Vector3, color: number, amount: number) {
    const core=burst(color)
    core.position.copy(p)
    this.add(core,.18,u=>core.scale.setScalar((amount>12?3:1.35)*(1-u)))
    for (let i = 0; i < amount; i++) {
      const s = new T.Mesh(particleShape, colors.get(i % 4 === 0 ? 0xffffff : color))
      s.position.copy(p)
      const velocity = new V(Math.random() - 0.5, Math.random() - 0.25, Math.random() - 0.5).multiplyScalar(
        12,
      )
      s.lookAt(velocity.clone().add(p))
      this.add(s, 0.27 + Math.random() * 0.354, (u, dt) => {
        velocity.multiplyScalar(Math.exp(-2.1*dt))
        velocity.y -= 10 * dt
        s.position.addScaledVector(velocity, dt)
        s.lookAt(s.position.clone().add(velocity))
        const width = (i%3===0?.028:.014)*(1-u)
        s.scale.set(width,width,(i%3===0?.14:.39)*(1-u))
      })
    }
  }
  number(p: T.Vector3, value: number, crit: boolean) {
    this.crit = crit
    this.hit = 0.16
    this.damage.push({ p: p.clone().add(new V(Math.random() - 0.5, 0.36, 0)), value, crit, t: 0 })
  }
  draw(dt: number, time: number, camera: T.PerspectiveCamera, enemies: Foe[], dash: boolean, power: boolean, aimHeight:number) {
    $('aim').style.top = aimHeight * 100 + '%'
    pulse(time)
    this.flashLight.intensity *= Math.exp(-dt*15)
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]
      f.age += dt
      if (f.age >= f.duration) {
        this.layer.remove(f.obj)
        this.fx.splice(i, 1)
      } else f.animate?.(f.age / f.duration, dt)
    }
    this.cutIn = Math.max(0, this.cutIn - dt)
    if (!this.cutIn) this.bannerTime = Math.max(0, this.bannerTime - dt)
    $('banner').style.opacity = String(this.cutIn ? 0 : Math.min(1, this.bannerTime * 4))
    this.hit = Math.max(0, this.hit - dt)
    this.hurt = Math.max(0, this.hurt - dt)
    this.flash = Math.max(0, this.flash - dt)
    const c = this.c,
      w = innerWidth,
      h = innerHeight,
      u = w / 2,
      v = h / 2
    c.clearRect(0, 0, w, h)
    if (dash || power || this.hurt) {
      const grad = c.createRadialGradient(u, v, 0, u, v, Math.hypot(u, v))
      grad.addColorStop(0.43, 'transparent')
      grad.addColorStop(1, this.hurt ? '#ff1749' : '#3dedef')
      c.globalAlpha = this.hurt ? this.hurt * 2.6 : dash ? 0.58 : 0.351
      c.fillStyle = grad
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
    }
    if (this.flash) {
      c.fillStyle = `rgba(255,255,237,${this.flash * 2.1})`
      c.fillRect(0, 0, w, h)
    }
    if (dash || power) {
      c.save()
      c.translate(u, v)
      c.scale(u, v)
      for (let j = 0; j < 86; j++) {
        c.rotate(2.4)
        const r = 0.97 + Math.sin(j * 54 + time * 68) * 0.266
        c.fillStyle = dash ? '#ffffffe0' : '#bcfff97a'
        c.beginPath()
        c.moveTo(r, 0)
        c.lineTo(1.6, 0.012)
        c.lineTo(1.6, -0.011)
        c.fill()
      }
      c.restore()
    }
    for (const e of enemies) {
      if (e.drop > 0.3) continue
      const p = e.obj.position.clone()
      const loc = p.clone().applyMatrix4(camera.matrixWorldInverse)
      p.y += e.kind === 'boss' ? 2.1 : e.kind === 'drone' ? 0.698 : 1.19
      p.project(camera)
      if ((loc.z > 0 || Math.abs(p.x) > 0.984 || Math.abs(p.y) > 1) && e.drop <= 0) {
        const a = Math.atan2(-loc.y, loc.x) + (loc.z > 0 && Math.abs(loc.x) < 0.5 ? PI : 0)
        c.save()
        const x = Math.cos(a),
          y = Math.sin(a)
        const d = Math.min((u - 27) / Math.abs(x), (v - 26) / Math.abs(y))
        c.translate(u + x * d, v + y * d)
        c.rotate(a)
        c.fillStyle = '#ff416e'
        c.strokeStyle = '#241027'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(9, 0)
        c.lineTo(-6, -7)
        c.lineTo(-3, 0)
        c.lineTo(-6, 7)
        c.closePath()
        c.stroke()
        c.fill()
        c.restore()
      } else if (loc.z < 0 && e.kind !== 'boss' && Math.abs(p.x)<.99 && Math.abs(p.y)<.97) {
        const x = p.x * u + u,
          y = -p.y * v + v
        const width = clamp(660 / -loc.z, 31, 79)
        if(x-width*.5<4||x+width*.5>w-4||y<9||y>h-9)continue
        c.fillStyle = '#1b1029'
        c.fillRect(x - width / 2 - 2, y - 2, width + 4, 7)
        c.fillStyle = e.cd < 0.52 ? '#ffb537' : '#ff3c71'
        c.fillRect(x - width / 2, y, (width * e.hp) / e.maxHp, 3)
      }
    }
    c.textAlign = 'center'
    c.lineJoin = 'round'
    this.damage = this.damage.filter((d) => {
      d.t += dt
      d.p.y += dt * 1.6
      const p = d.p.clone().project(camera)
      if (d.t > 0.62 || p.z > 1) return false
      const x = p.x * u + u,
        y = -p.y * v + v
      c.globalAlpha = Math.min(1, (0.62 - d.t) * 5)
      c.font = `900 italic ${(d.crit ? 38 : 27) * (1 + Math.max(0.15 - d.t, 0) * 3)}px "Barlow Condensed"`
      c.lineWidth = 5
      c.strokeStyle = '#1e0d2c'
      c.strokeText(String(d.value), x, y)
      c.fillStyle = d.crit ? '#ceff2d' : 'white'
      c.fillText(String(d.value), x, y)
      c.globalAlpha = 1
      return true
    })
    if (this.hit) {
      c.strokeStyle = this.crit ? '#ceff2d' : '#fff'
      c.lineWidth = 3
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          c.beginPath()
          c.moveTo(u + 7 * x, h * aimHeight + 7 * y)
          c.lineTo(u + x * 15, h * aimHeight + y * 15)
          c.stroke()
        }
    }
  }
}
