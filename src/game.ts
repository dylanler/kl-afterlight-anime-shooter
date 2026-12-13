import * as T from 'three'
import { createLook } from './look'
import { arena, obstacles, X, Z } from './arena'
import { operative, mecha, type Kind } from './models'
import { V, clamp, glow, shadow, cyan, lime, pink } from './graphics'
import { Input } from './input'
import { sound, prefs } from './audio'
import { makeBolt } from './plasma'
import { Framing, signSafeZone } from './framing'
import { Effects } from './effects'

// The 3D signs are painted once, so ensure the fonts are ready before launch.
export const ready = Promise.all([
  document.fonts.load('800 64px AlorSC', '亚罗街'),
  document.fonts.load('800 64px AlorTamil', 'உணவகம்'),
  document.fonts.load('italic 900 64px "Barlow Condensed"'),
  document.fonts.load('800 64px Barlow'),
  document.fonts.load('700 64px "Barlow Condensed"'),
])

export interface Foe {
  obj: T.Group
  kind: Kind
  hp: number
  maxHp: number
  cd: number
  drop: number
  phase: number
  shade: T.Mesh
  charge: T.Sprite
}
type Projectile = { obj: T.Group; velocity: T.Vector3; damage: number }
const $ = (id: string) => document.getElementById(id)!
const up = new V(0, 1, 0)
const waves: Kind[][] = [
  ['drone', 'drone', 'drone', 'drone'],
  ['sentinel', 'drone', 'drone', 'sentinel', 'drone'],
  ['drone', 'sentinel', 'drone', 'sentinel', 'drone', 'drone'],
  ['sentinel', 'sentinel', 'drone', 'drone', 'sentinel', 'drone', 'sentinel'],
  ['boss', 'drone', 'drone', 'sentinel', 'sentinel'],
]
const pads = [
  [1, -2],
  [-6, 1],
  [7, -1],
  [3, -9],
  [-11, -9],
  [12, -9],
  [-3, 9],
  [13, 8],
  [-14, 7],
  [0, -13],
  [0, 13],
]
const toText = (n: number, count = 2) => String(n).padStart(count, '0')
const smallScreen = matchMedia('(pointer:coarse)').matches
const gravity = 21
const spawnHP = { drone: 64, sentinel: 125, boss: 1520 }
const cover = obstacles.map(
  (o) => new T.Box3(new V(o.x - o.w / 2, 0, o.z - o.d / 2), new V(o.x + o.w / 2, o.h, o.z + o.d / 2)),
)
function move(p: T.Vector3, dir: T.Vector3, speed: number, feet: number, radius: number) {
  p.addScaledVector(dir, speed)
  p.x = clamp(p.x, -X + radius, X - radius)
  p.z = clamp(p.z, -Z + radius, Z - radius)
  for (const o of obstacles) {
    if (feet >= o.h - 0.02) continue
    const dx = p.x - o.x,
      dz = p.z - o.z
    const x = o.w / 2 + radius - Math.abs(dx),
      z = o.d / 2 + radius - Math.abs(dz)
    if (x > 0 && z > 0) {
      if (x < z) p.x += Math.sign(dx || 1) * x
      else p.z += Math.sign(dz || 1) * z
    }
  }
}

export class Game {
  private scene = new T.Scene()
  private renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  private camera = new T.PerspectiveCamera(56, 1, 0.15, 185)
  private look = createLook(this.renderer,this.scene,this.camera)
  private fx = new Effects(this.scene)
  private updateArena = arena(this.scene)
  private framing = new Framing()
  private dock = signSafeZone(this.scene)
  private arya = operative(this.scene)
  private input: Input
  private prototypes = { drone: mecha('drone'), sentinel: mecha('sentinel'), boss: mecha('boss') }
  private foes: Foe[] = []
  private bolts: Projectile[] = []
  private yaw = 0
  private pitch = -0.085
  private vy = 0
  private jumps = 0
  private dash = 0
  private dashVector = new V()
  private energy = 2
  private slow = 0
  private q = 0
  private e = 0
  private fire = 0
  private hp = 100
  private combo = 0
  private chain = 0
  private next = 0
  private invincible = 0
  private time = 0
  private hitStop = 0
  private shake = 0
  private wave = 0
  private kills = 0
  private points = 0
  private bestChain = 0
  private lastFrame = 0
  private quality = 1
  private sampleFrames = 0
  private sampleTime = 0
  private raf = 0
  constructor(
    pause: () => void,
    private finish: (won: boolean, stats: number[]) => void,
  ) {
    this.input = new Input(pause)
    this.scene.background = new T.Color(0x291654)
    $('world').append(this.renderer.domElement)
    window.addEventListener('resize', this.resize)
    this.resize()
  }
  private resize = () => {
    const ratio = innerWidth / innerHeight
    this.camera.aspect = ratio
    this.camera.fov = ratio < 0.9 ? 69 : 56
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(
      this.quality * Math.min(devicePixelRatio, 1.6, Math.sqrt(2580000 / (innerWidth * innerHeight))),
    )
    this.renderer.setSize(innerWidth, innerHeight)
    this.look.resize()
    this.fx.resize()
    if (!this.input.active && this.wave) this.render(0)
  }
  start() {
    for (const e of this.foes) this.removeFoe(e)
    for (const b of this.bolts) this.scene.remove(b.obj)
    this.foes = []
    this.bolts = []
    this.framing.reset()
    this.arya.clear()
    this.arya.root.position.set(0, 0, 10)
    this.yaw = this.vy = this.jumps = this.dash = this.slow = this.q = this.e = this.fire = 0
    this.combo = this.chain = this.next = this.invincible = this.time = this.hitStop = this.shake = 0
    this.points = this.wave = this.kills = this.bestChain = 0
    this.hp = 100
    this.energy = 2
    this.pitch = -0.085
    this.fx.clear()
    this.spawn()
    this.resume()
  }
  resume() {
    if (this.input.active) return
    this.input.start()
    this.lastFrame = performance.now()
    sound.combat(true)
    this.raf = requestAnimationFrame(this.frame)
  }
  stop() {
    cancelAnimationFrame(this.raf)
    this.input.stop()
    sound.combat(false)
  }
  private complete(won: boolean) {
    this.stop()
    sound.play(won ? 'wave' : 'end')
    this.finish(won, [this.points, this.wave, this.kills, this.bestChain])
  }
  private spawn() {
    this.wave++
    this.next = 0
    const pos = this.arya.root.position
    const options = pads.filter(([x, z]) => Math.hypot(pos.x - x, pos.z - z) > 6)
    waves[this.wave - 1].forEach((kind, i) => {
      const obj = this.prototypes[kind].clone()
      const [x, z] = options[i % options.length]
      obj.position.set(x, 11, z)
      this.scene.add(obj)
      const shade = shadow(this.scene, x, z, kind === 'boss' ? 5 : 2.1, kind === 'boss' ? 3 : 1.2)
      const charge = glow(obj, 0xff571a, 0, 0, 0.598, 1.8)
      charge.visible = false
      const hp = spawnHP[kind],
        drop = 0.53 + i * 0.138
      this.foes.push({
        obj,
        kind,
        hp,
        maxHp: hp,
        drop,
        cd: 2.35 - 0.2 * this.wave + i * 0.49,
        shade,
        phase: i * 2.17,
        charge,
      })
    })
    this.fx.message(this.wave === 5 ? 'BOSS  //  HARIMAU ZERO' : 'WAVE  ' + toText(this.wave))
    sound.play('wave')
  }
  private removeFoe(e: Foe) {
    this.scene.remove(e.obj, e.shade)
    e.charge.material.dispose()
    ;(e.shade.material as T.Material).dispose()
  }
  private frame = (now: number) => {
    if (!this.input.active) return
    // Adapt only the 3D buffer, keeping HUD and damage text at native scale.
    const delta = (now - this.lastFrame) * 0.001
    if (delta < 0.5 && this.time > 1) {
      this.sampleTime += delta
      if (++this.sampleFrames === 45) {
        const average = this.sampleTime / this.sampleFrames
        const quality = clamp(
          this.quality + (average > 0.033 ? -0.125 : average < 0.018 ? 0.0625 : 0),
          0.625,
          1,
        )
        if (quality !== this.quality) {
          this.quality = quality
          this.resize()
        }
        this.sampleTime = this.sampleFrames = 0
      }
    }
    const elapsed = clamp(delta, 0, 0.065)
    this.lastFrame = now
    const dt = this.hitStop > 0 ? elapsed * 0.12 : elapsed
    this.hitStop = Math.max(0, this.hitStop - elapsed)
    this.time += dt
    this.fire = Math.max(0, this.fire - dt)
    this.q = Math.max(0, this.q - dt)
    this.e = Math.max(0, this.e - dt)
    this.slow = Math.max(0, this.slow - dt)
    this.invincible = Math.max(0, this.invincible - dt)
    this.chain = Math.max(0, this.chain - dt)
    if (!this.chain) this.combo = 0
    this.shake = Math.max(0, this.shake - dt * 0.31)
    const shoot = this.input.firing || this.input.actions.has('Fire')
    this.updatePlayer(dt)
    const worldTime = dt * (this.slow > 0 ? 0.24 : 1)
    this.moveFoes(worldTime)
    this.moveBolts(worldTime)
    if (shoot && this.fire <= 0) this.shoot()
    if (!this.foes.length && !this.next) {
      this.next = 2.65
      if (this.wave < 5) {
        this.hp = Math.min(100, this.hp + 22)
        this.energy = 2
        this.fx.message('WAVE CLEAR')
      } else this.fx.message('SECTOR SECURED')
      this.bolts.forEach((b) => this.scene.remove(b.obj))
      this.bolts = []
    }
    this.render(elapsed)
    if (this.hp <= 0) {
      this.complete(false)
      return
    }
    if (this.next > 0 && (this.next -= dt) <= 0) {
      if (this.wave === 5) {
        this.complete(true)
        return
      }
      this.spawn()
    }
    this.raf = requestAnimationFrame(this.frame)
  }
  private updatePlayer(dt: number) {
    const i = this.input,
      k = i.keys,
      a = i.actions
    const player = this.arya.root,
      pos = player.position
    const manual=!!(i.dx||i.dy||i.firing||i.x||i.y||k.size||a.size)
    const follow=this.framing.follow(dt,manual,pos,this.foes,this.yaw-i.dx,this.pitch-i.dy)
    this.yaw=follow.yaw
    this.pitch=clamp(follow.pitch,-.616-.073*pos.y,.24)
    i.dx = i.dy = 0
    const local = new V(
      +k.has('KeyD') - +k.has('KeyA') + i.x,
      0,
      +k.has('KeyS') - +k.has('KeyW') + i.y,
    ).clampLength(0, 1)
    const dir = local.clone().applyAxisAngle(up, this.yaw)
    this.energy = Math.min(2, this.energy + dt * 0.55)
    if ((a.has('ShiftLeft') || a.has('ShiftRight')) && this.energy >= 1 && this.dash <= 0) {
      this.energy--
      this.dash = 0.168
      this.invincible = 0.29
      this.dashVector.copy(dir.lengthSq() ? dir.normalize() : new V(0, 0, -1).applyAxisAngle(up, this.yaw))
      sound.play('dash')
      this.fx.sparks(pos, lime, 10)
    }
    if (a.has('Space') && this.jumps < 2) {
      this.vy = this.jumps === 0 ? 9.26 : 8.85
      this.jumps++
      this.fx.shock(pos, 1.27)
      sound.play('jump')
    }
    if (a.has('KeyQ') && this.q <= 0) {
      this.slow = 4.8
      this.q = 16
      this.fx.flash = 0.13
      sound.play('power')
      this.fx.shock(pos, 10)
    }
    if (a.has('KeyE') && this.e <= 0) {
      this.e = 5
      this.invincible = 0.36
      this.shake = 0.049
      sound.play('arc')
      this.fx.shock(pos, 8, true)
      this.fx.sparks(pos, cyan, 26)
      for (const foe of this.foes.slice())
        if (foe.obj.position.distanceTo(pos) < 8.15) this.hit(foe, 145, false)
      this.bolts = this.bolts.filter((b) => {
        if (b.obj.position.distanceTo(pos) > 8) return true
        this.scene.remove(b.obj)
        return false
      })
    }
    a.clear()
    const blinkTime = Math.min(this.dash, dt)
    if (blinkTime) move(pos, this.dashVector, 32 * blinkTime, pos.y, 0.417)
    this.dash -= blinkTime
    move(pos, dir, 7.4 * (dt - blinkTime), pos.y, 0.417)
    let floor = 0
    for (const o of obstacles)
      if (
        Math.abs(pos.x - o.x) < o.w / 2 + 0.395 &&
        Math.abs(pos.z - o.z) < o.d / 2 + 0.395 &&
        pos.y >= o.h - 0.02
      )
        floor = o.h
    if (!this.dash) {
      this.vy -= gravity * dt
      if (k.has('Space') && this.jumps === 2) this.vy = Math.max(-1.92, this.vy)
      pos.y += this.vy * dt
      if (pos.y <= floor) {
        pos.y = floor
        this.vy = this.jumps = 0
      }
    }
    player.rotation.y = this.yaw
    const pitch=this.framing.aim(this.camera,pos,this.yaw,this.pitch,prefs.shake?this.shake:0)
    this.arya.pose(dt,this.time,local,floor,pitch,this.fire*9,this.dash>0,this.fx.hurt)
  }
  private moveFoes(dt: number) {
    const pos = this.arya.root.position
    for (const e of this.foes) {
      const p = e.obj.position
      const boss = e.kind === 'boss',
        walker = e.kind === 'sentinel'
      const delta = pos.clone().sub(p)
      delta.y = 0
      const dist = delta.length()
      e.obj.rotation.y = Math.atan2(delta.x, delta.z)
      e.phase += dt
      const level = boss ? 3.25 : walker ? 1.547 : 2.04
      if (e.drop > 0) {
        e.drop -= dt
        p.y = level + Math.min(e.drop ** 2 * 42, 11)
        if (e.drop <= 0) this.fx.sparks(e.shade.position, pink, 6)
        continue
      }
      p.y = level + Math.sin(e.phase * (walker ? 7 : 2)) * (walker ? 0.026 : 0.321)
      const side = Math.sin(e.phase * 1.38)
      const approach = clamp((dist - (walker ? 3.3 : boss ? 9 : 7.1)) * 0.43, -1, 1)
      delta.normalize()
      const v = delta.clone().multiplyScalar(approach)
      v.add(new V(delta.z, 0, -delta.x).multiplyScalar(side * (walker ? 0.31 : 0.77)))
      for (const other of this.foes) {
        if (other === e) continue
        const repel = p.clone().sub(other.obj.position)
        repel.y = 0
        const radius = boss || other.kind === 'boss' ? 4.5 : 2.2
        if (repel.length() < radius) v.add(repel.normalize().multiplyScalar(1.24))
      }
      move(
        p,
        v.clampLength(0, 1),
        dt * (walker ? 2.69 : boss ? 2.46 : 2.85),
        walker ? 0 : 2.1,
        boss ? 2.9 : 0.785,
      )
      e.shade.position.set(p.x, 0.022, p.z)
      if (walker) {
        const swing = Math.sin(e.phase * 8) * 0.4 * v.length()
        e.obj.getObjectByName('right')!.rotation.x = swing
        e.obj.getObjectByName('left')!.rotation.x = -swing
      } else e.obj.rotation.z = side * (boss ? 0.037 : 0.115)
      if (boss) e.obj.getObjectByName('crown')!.rotation.z = e.phase * 0.74
      e.cd -= dt
      e.charge.visible = e.cd < 0.5
      if (e.charge.visible) e.charge.scale.setScalar(1.21 + Math.abs(Math.sin(e.phase * 19)))
      if (e.cd <= 0) {
        const origin = p.clone().add(new V(0, 0, e.obj.scale.x * 0.58).applyQuaternion(e.obj.quaternion))
        const aim = pos
          .clone()
          .add(new V(0, 1.095, 0))
          .sub(origin)
          .normalize()
        const count = boss ? (e.hp < e.maxHp / 2 ? 3 : 2) : 0
        for (let j = -count; j <= count; j++) {
          const velocity = aim
            .clone()
            .applyAxisAngle(up, j * 0.161)
            .multiplyScalar(boss ? 10.2 : walker ? 9 : 7.77)
          const obj = makeBolt()
          obj.position.copy(origin)
          obj.lookAt(origin.clone().add(velocity))
          this.scene.add(obj)
          this.bolts.push({ obj, velocity, damage: boss ? 13 : walker ? 11 : 8 })
        }
        sound.play('enemy')
        e.cd = (boss ? 1.23 : walker ? 2.14 : 2.875) + Math.random() * 0.63
      }
    }
  }
  private moveBolts(dt: number) {
    const pos = this.arya.root.position
    this.bolts = this.bolts.filter((b) => {
      const p = b.obj.position
      p.addScaledVector(b.velocity, dt)
      const contact = Math.hypot(p.x - pos.x, p.z - pos.z) < 0.52 && p.y > pos.y - 0.07 && p.y < pos.y + 2.23
      if (contact && this.invincible <= 0) {
        this.hp = Math.max(0, this.hp - b.damage)
        this.invincible = 0.65
        this.shake = 0.099
        this.fx.hurt = 0.428
        sound.play('hurt')
        this.chain = 0
      }
      if (
        contact ||
        Math.abs(p.x) > X ||
        Math.abs(p.z) > Z ||
        p.y < 0 ||
        p.y > 16 ||
        cover.some((c) => c.containsPoint(p))
      ) {
        this.scene.remove(b.obj)
        this.fx.sparks(p, pink, contact?10:6)
        return false
      }
      return true
    })
  }
  private shoot() {
    const ray = new T.Ray(this.camera.position, new V(0, 1-2*this.framing.reticle, .5).unproject(this.camera).sub(this.camera.position).normalize())
    let nearest = 70,
      target: Foe | undefined,
      crit = false
    const contact = new V()
    for (const box of cover)
      if (ray.intersectBox(box, contact)) nearest = Math.min(nearest, contact.distanceTo(ray.origin))
    if (ray.direction.y < 0) nearest = Math.min(nearest, -ray.origin.y / ray.direction.y)
    for (const e of this.foes) {
      const p = e.obj.position,
        s = e.obj.scale.x
      const dist = ray.origin.distanceTo(p)
      const assist = Math.min(0.86, dist * (smallScreen ? 0.048 : 0.018))
      const core = p.clone().add(new V(0, 0, 0.439 * s).applyQuaternion(e.obj.quaternion))
      const hitCore = ray.distanceToPoint(core) < 0.216 * s + 0.31 * assist
      const hitBody = ray.distanceToPoint(p) < 0.732 * s + assist
      const legs =
        e.kind === 'sentinel' && ray.distanceToPoint(p.clone().add(new V(0, -0.94, 0))) < 0.663 + assist
      if ((hitCore || hitBody || legs) && dist - s * 0.42 < nearest) {
        nearest = dist - s * 0.42
        target = e
        crit = hitCore
      }
    }
    const end = target ? target.obj.position.clone() : ray.at(nearest, contact)
    this.fx.tracer(this.arya.muzzle.getWorldPosition(new V()), end)
    this.fx.sparks(end, target ? lime : 0xffb947, target ? 5 : 2)
    this.fire = this.slow ? 0.065 : 0.107
    this.shake = Math.max(0.021, this.shake)
    sound.play('shot')
    if (target) this.hit(target, crit ? 46 : 23, crit)
  }
  private hit(foe: Foe, damage: number, crit: boolean) {
    this.fx.number(foe.obj.position, damage, crit)
    foe.hp -= damage
    this.combo++
    this.chain = 3.5
    this.bestChain = Math.max(this.combo, this.bestChain)
    const killed = foe.hp <= 0
    this.points += Math.round(
      (damage + (killed ? (foe.kind === 'boss' ? 2200 : 240) : 0)) * (1 + Math.min(2, this.combo * 0.035)),
    )
    if (killed) {
      this.fx.sparks(foe.obj.position, 0xffb947, foe.kind === 'boss' ? 65 : 21)
      this.fx.shock(foe.obj.position, 1.27)
      this.hitStop = foe.kind === 'boss' ? 0.121 : 0.046
      this.fx.flash = foe.kind === 'boss' ? 0.2 : 0.051
      this.kills++
      this.foes.splice(this.foes.indexOf(foe), 1)
      this.removeFoe(foe)
      sound.play('ko')
    } else sound.play(crit ? 'crit' : 'hit')
  }
  private render(dt: number) {
    // Keep a fixed light count, regardless of the number of boss shots.
    const lamp = this.fx.incoming
    const player = this.arya.root.position
    let nearest=Infinity
    for(const b of this.bolts){
      const d=b.obj.position.distanceToSquared(player)
      if(d<nearest){
        nearest=d
        lamp.position.copy(b.obj.position)
      }
    }
    lamp.intensity=nearest<Infinity?3.2:0
    this.fx.draw(dt, this.time, this.camera, this.foes, this.dash > 0, this.slow > 0, this.framing.reticle)
    const bar = (id: string, f: number) =>
      (($(id).firstElementChild as HTMLElement).style.transform = 'scaleX(' + f + ')')
    const label = (id: string, val: string | number) => {
      if ($(id).textContent !== String(val)) $(id).textContent = String(val)
    }
    label('wave', toText(this.wave))
    label('count', toText(this.foes.length))
    label('points', toText(this.points, 6))
    label('hp', this.hp)
    label(
      'rank',
      this.combo >= 30
        ? 'SS PADU!'
        : this.combo >= 18
          ? 'S'
          : this.combo >= 11
            ? 'A'
            : this.combo >= 5
              ? 'B'
              : 'C',
    )
    label('hits', this.combo + ' HITS')
    bar('health', this.hp * 0.01)
    bar('dash', this.energy / 2)
    $('combo').hidden = this.combo === 0
    $('combo').style.fontSize = this.combo >= 30 ? '.67em' : '1em'
    const meter = $('combo').querySelector<HTMLElement>('.meter b')!
    meter.style.transform = 'scaleX(' + this.chain / 3.5 + ')'
    const boss = this.foes.find((e) => e.kind === 'boss')
    $('boss').hidden = !boss
    if (boss) $('boss').querySelector('b')!.style.transform = 'scaleX(' + boss.hp / boss.maxHp + ')'
    $('power').hidden = this.slow <= 0
    $('power').querySelector('b')!.textContent = this.slow.toFixed(1)
    const ability = (id: string, t: number) => {
      $(id).classList.toggle('cool', t > 0)
      $(id).querySelector('span')!.textContent = t > 0 ? String(Math.ceil(t)) : ''
    }
    ability('overdrive', this.q)
    ability('arc', this.e)
    this.look.followSun(this.arya.root.position)
    this.updateArena(this.time, this.camera, this.renderer, this.arya.root.position)
    this.dock(this.camera)
    this.look.render()
  }
}
