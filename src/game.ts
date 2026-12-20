import * as T from 'three'
import { createLook } from './look'
import { skyReady, skyTintUniform } from './sky'
import { arena, arenaRelics, obstacles, wetBoostUniform, X, Z } from './arena'
import { operative, mecha, type Kind } from './models'
import { V, clamp, glow, shadow, cyan, lime, pink } from './graphics'
import { Input } from './input'
import { sound, prefs } from './audio'
import { makeBolt } from './plasma'
import { Framing } from './framing'
import { Effects } from './effects'
import { MOODS, type EggId, type StudioPerf, type StudioTuning } from './studio'
import {
  BufferedAction, bearing, counterWindow, coverTime, exposedCore, focusSpeed,
  impact, overdriveSpeed, playerTime, tigerAttack, tigerWindup, warning,
} from './combat'

const _local = new V()
const _dir = new V()
const _delta = new V()
const _vel = new V()
const _repel = new V()
const _side = new V()
const _ray = new T.Ray()
const _contact = new V()
const _core = new V()
const _legs = new V()
const _muzzle = new V()
const _end = new V()
const _shotOrigin = new V()
const _shotAim = new V()
const _vMood = new V()
const _raycaster = new T.Raycaster()
const _ndc = new T.Vector2()

// The 3D signs are painted once, so ensure the fonts are ready before launch.
export const ready = Promise.allSettled([
  skyReady,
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
  beat: number
  enraged: boolean
}
type Projectile = {
  obj: T.Group
  velocity: T.Vector3
  damage: number
  owner: Foe
  blockedAt: number
}
const $ = (id: string) => document.getElementById(id)!
const up = new V(0, 1, 0)
// Alternate the approach side, then bring in flankers after the first
// group's opening shots. Harimau has the rooftop to itself at first.
type Entrance = [kind: Kind, preferredPad: number, delay?: number]
const waves: Entrance[][] = [
  [['drone', 0], ['drone', 1], ['drone', 2], ['drone', 3]],
  [
    ['sentinel', 2], ['drone', 0], ['drone', 5],
    ['sentinel', 1, 1.95], ['drone', 4, 1.95],
  ],
  [
    ['drone', 1], ['sentinel', 3], ['drone', 2],
    ['sentinel', 4, 1.95], ['drone', 5, 1.95], ['drone', 7, 1.95],
  ],
  [
    ['sentinel', 1], ['sentinel', 2], ['drone', 0],
    ['drone', 4, 1.95], ['sentinel', 5, 1.95], ['drone', 8, 1.95], ['sentinel', 7, 1.95],
  ],
  [
    ['boss', 0],
    ['drone', 4, 3], ['drone', 5, 3],
    ['sentinel', 1, 5.5], ['sentinel', 2, 5.5],
  ],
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
// The last quarter-second of a drop is targetable. Count these enemies
// as active on the same frame that shots and Keris can connect.
const targetableDrop = 0.25
const spawnHP = { drone: 64, sentinel: 125, boss: 2100 }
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
  private blinkInput = new BufferedAction()
  private jumpInput = new BufferedAction()
  private incoming?: Projectile
  private eta = Infinity
  private focus = 0
  private counters = 0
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
  private showcaseRaf = 0
  private showcasing = false
  private restoring = false
  private fovPunch = 0
  private punchScale = 1
  private wetScale = 1
  private activeMood: StudioTuning['mood'] = 'afterlight'
  private avgFrameMs = 16.6
  private perfAccum = 0
  private currentDpr = 1
  private overdriveCount = 0
  private onEgg?: (id: EggId) => void
  private onPerf?: (perf: StudioPerf) => void
  private getEggsCount: () => number = () => 0
  get available() {
    return !this.restoring && !this.renderer.getContext().isContextLost()
  }
  constructor(
    pause: () => void,
    private finish: (won: boolean, stats: number[]) => void,
    graphicsChanged: () => void,
    hooks?: { onEgg?: (id: EggId) => void; onPerf?: (perf: StudioPerf) => void; getEggsCount?: () => number },
  ) {
    this.onEgg = hooks?.onEgg
    this.onPerf = hooks?.onPerf
    if (hooks?.getEggsCount) this.getEggsCount = hooks.getEggsCount
    this.renderer.info.autoReset = false
    this.scene.background = new T.Color(0x291654)
    // Finish allocating the drawing buffers before installing global input
    // handlers so a failed launch can retry without duplicate listeners.
    this.resize()
    this.input = new Input(pause)
    const canvas = this.renderer.domElement
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.restoring = true
      canvas.hidden = true
      this.stop()
      graphicsChanged()
    })
    canvas.addEventListener('webglcontextrestored', () => {
      // Three's own listener runs first. Repaint the paused frame before
      // offering Resume and lower the buffer cost after a GPU reset.
      try {
        this.look.restore()
        this.quality = 0.75
        this.restoring = false
        this.resize()
        canvas.hidden = !this.available
      } catch (error) {
        console.error(error)
        this.restoring = true
      }
      graphicsChanged()
    })
    $('world').append(canvas)
    window.addEventListener('resize', this.resize)
  }
  applyTuning(tuning: StudioTuning) {
    this.activeMood = tuning.mood
    this.punchScale = tuning.punch
    this.wetScale = tuning.wet
    this.look.applyTuning(tuning)
  }
  celebrateRelic(id: EggId) {
    if (id === 'jalan-alor-cat') {
      arenaRelics.catExcited = 1
      this.fx.sparks(arenaRelics.cat.position, 0xffb947, 16)
    } else if (id === 'saloma-wau') {
      arenaRelics.wauBoost = 1
      this.fx.sparks(this.arya.root.position, cyan, 18)
    } else if (id === 'teh-tarik-kurang-manis') {
      this.fx.shock(this.arya.root.position, 5, false)
    } else if (id === 'balas-master') {
      this.fx.shock(this.arya.root.position, 6, true)
    } else if (id === 'harimau-salute') {
      this.fx.sparks(this.arya.root.position, pink, 20)
    }
  }
  pickRelic(clientX: number, clientY: number): EggId | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    _ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    _raycaster.setFromCamera(_ndc, this.camera)
    if (_raycaster.intersectObject(arenaRelics.cat, true).length > 0) return 'jalan-alor-cat'
    if (_raycaster.intersectObject(arenaRelics.wau, true).length > 0) return 'saloma-wau'
    return null
  }
  startShowcase() {
    if (this.showcasing || !this.available) return
    this.showcasing = true
    this.arya.clear()
    this.arya.root.position.set(1.3, 0, 5.8)
    this.arya.root.rotation.y = 0.28
    this.lastFrame = performance.now()
    this.renderShowcaseFrame(0)
    this.showcaseRaf = requestAnimationFrame(this.showcaseLoop)
  }
  stopShowcase() {
    this.showcasing = false
    cancelAnimationFrame(this.showcaseRaf)
  }
  private showcaseLoop = (now: number) => {
    if (!this.showcasing || !this.available) return
    const delta = (now - this.lastFrame) * 0.001
    this.lastFrame = now
    const dt = clamp(delta, 0, 0.05)
    this.renderShowcaseFrame(dt)
    this.showcaseRaf = requestAnimationFrame(this.showcaseLoop)
  }
  private renderShowcaseFrame(dt: number) {
    this.time += dt
    this.stepAtmosphere(dt)
    const drift = Math.sin(this.time * 0.35)
    this.arya.pose(dt, this.time, _local.set(0, 0, 0), 0, -0.05, 0, false, 0)
    const aspect = this.camera.aspect
    this.camera.fov = (aspect < 0.9 ? 66 : 54) + this.fovPunch
    this.camera.updateProjectionMatrix()
    this.camera.position.set(0.35 + drift * 0.45, 1.56 + Math.sin(this.time * 0.7) * 0.05, 9.75)
    this.camera.rotation.set(-0.045, 0.16 + drift * 0.045, 0, 'YXZ')
    this.camera.updateMatrixWorld()
    this.renderer.info.reset()
    this.look.followSun(this.arya.root.position)
    this.updateArena(this.time, this.camera, this.renderer, this.arya.root.position)
    this.look.render(0)
    this.updatePerf(dt > 0 ? dt : 1 / 60)
  }
  private stepAtmosphere(dt: number) {
    const preset = MOODS[this.activeMood]
    const k = Math.min(1, dt * 4.2 || 1)
    this.look.stepMood(dt, this.time)
    _vMood.set(...preset.skyTint)
    skyTintUniform.value.lerp(_vMood, k)
    wetBoostUniform.value = T.MathUtils.lerp(wetBoostUniform.value, preset.wetBoost * this.wetScale, k)
  }
  private updatePerf(rawDt: number) {
    const ms = Math.max(4, Math.min(100, rawDt * 1000))
    this.avgFrameMs = this.avgFrameMs * 0.92 + ms * 0.08
    this.perfAccum += rawDt
    if (this.perfAccum < 0.25 && window.__STUDIO_PERF__) return
    this.perfAccum = 0
    const tier: StudioPerf['qualityTier'] = this.quality > 0.9 ? 'ULTRA' : this.quality > 0.74 ? 'HIGH' : 'BALANCED'
    const perf: StudioPerf = {
      fps: Math.min(120, Math.round((1000 / Math.max(1, this.avgFrameMs)) * 10) / 10),
      frameMs: Math.round(this.avgFrameMs * 100) / 100,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      dpr: Math.round(this.currentDpr * 100) / 100,
      qualityTier: tier,
      easterEggsFound: this.getEggsCount(),
      mood: this.activeMood,
    }
    window.__STUDIO_PERF__ = perf
    this.onPerf?.(perf)
  }
  dispose() {
    this.stop()
    this.stopShowcase()
    window.removeEventListener('resize', this.resize)
    this.look.dispose()
    this.renderer.dispose()
  }
  private resize = () => {
    if (!this.available) return
    const w = Math.max(1, innerWidth)
    const h = Math.max(1, innerHeight)
    const ratio = w / h
    this.camera.aspect = ratio
    this.camera.fov = ratio < 0.9 ? 69 : 56
    this.camera.updateProjectionMatrix()
    const dpr = this.quality * Math.min(devicePixelRatio, 1.6, Math.sqrt(2580000 / (w * h)))
    this.currentDpr = dpr
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h)
    this.look.resize()
    this.fx.resize()
    if (this.wave && !this.input.active) this.render(0)
  }
  prepareRound() {
    this.stopShowcase()
    for (const e of this.foes) this.removeFoe(e)
    for (const b of this.bolts) this.scene.remove(b.obj)
    this.foes = []
    this.bolts = []
    this.framing.reset()
    this.arya.clear()
    this.arya.root.position.set(0, 0, 10)
    this.yaw = this.vy = this.jumps = this.dash = this.slow = this.q = this.e = this.fire = 0
    this.combo = this.chain = this.next = this.invincible = this.time = this.hitStop = this.shake = 0
    this.points = this.wave = this.kills = this.bestChain = this.overdriveCount = 0
    this.fovPunch = 0
    this.hp = 100
    this.energy = 2
    this.focus = this.counters = 0
    this.incoming = undefined
    this.eta = Infinity
    this.pitch = -0.085
    this.fx.clear()
    sound.round()
    this.spawn()
    // Draw a complete frame under the title before starting either clock.
    this.updatePlayer(0)
    this.moveFoes(0, 0)
    if (this.available) this.render(0)
  }
  resume() {
    if (this.input.active || !this.available) return
    this.input.start()
    this.lastFrame = performance.now()
    sound.combat(true)
    this.raf = requestAnimationFrame(this.frame)
  }
  stop() {
    cancelAnimationFrame(this.raf)
    this.input.stop()
    this.blinkInput.clear()
    this.jumpInput.clear()
    sound.combat(false)
  }
  private complete(won: boolean) {
    this.stop()
    sound.play(won ? 'wave' : 'end')
    this.finish(won, [this.points, this.wave, this.kills, this.bestChain, this.counters])
  }
  private spawn() {
    this.wave++
    this.next = 0
    const pos = this.arya.root.position
    const wave = waves[this.wave - 1]
    const order = wave.map(([, pad]) => pad)
    const options = [...new Set([...order, ...pads.keys()])]
      .map(i => pads[i])
      .filter(([x, z]) => Math.hypot(pos.x - x, pos.z - z) > 6)
    wave.forEach(([kind, , delay = 0], i) => {
      const obj = this.prototypes[kind].clone()
      const [x, z] = options[i % options.length]
      obj.position.set(x, 11, z)
      this.scene.add(obj)
      const shade = shadow(this.scene, x, z, kind === 'boss' ? 5 : 2.1, kind === 'boss' ? 3 : 1.2)
      const charge = glow(obj, 0xff571a, 0, 0, 0.598, 1.8)
      charge.visible = false
      const hp = spawnHP[kind]
      const drop = 0.53 + i * 0.138 + delay
      this.foes.push({
        obj,
        kind,
        hp,
        maxHp: hp,
        drop,
        cd: 2.35 - 0.2 * this.wave + (i % 3) * 0.49,
        shade,
        phase: i * 2.17,
        charge,
        beat: 0,
        enraged: false,
      })
    })
    this.fx.message(this.wave === 5 ? 'HARIMAU ZERO' : 'WAVE  ' + toText(this.wave))
    if (this.wave === 5) this.onEgg?.('harimau-salute')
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
    const elapsed = clamp(delta, 0, 0.05)
    this.lastFrame = now
    const dt = this.hitStop > 0 ? elapsed * 0.12 : elapsed
    this.hitStop = Math.max(0, this.hitStop - elapsed)
    this.time += dt
    this.fovPunch = T.MathUtils.damp(this.fovPunch, 0, 9, elapsed)
    this.stepAtmosphere(elapsed)
    this.fire = Math.max(0, this.fire - dt)
    this.q = Math.max(0, this.q - dt)
    this.e = Math.max(0, this.e - dt)
    this.slow = Math.max(0, this.slow - dt)
    this.focus = Math.max(0, this.focus - dt)
    this.invincible = Math.max(0, this.invincible - dt)
    this.chain = Math.max(0, this.chain - dt)
    if (!this.chain) this.combo = 0
    this.shake = Math.max(0, this.shake - dt * 0.31)
    const shoot = this.input.firing || this.input.actions.has('Fire')
    this.updatePlayer(dt)
    const worldTime = dt * (this.slow > 0 ? overdriveSpeed : this.focus > 0 ? focusSpeed : 1)
    this.moveFoes(worldTime, dt)
    this.moveBolts(worldTime)
    if (shoot && this.fire <= 0) this.shoot()
    if (!this.foes.length && !this.next && this.hp > 0) {
      this.next = 2.65
      if (this.wave < 5) {
        this.hp = Math.min(100, this.hp + 22)
        this.energy = 2
        this.fx.message('WAVE CLEAR')
      } else this.fx.message('SECTOR SECURED')
      this.bolts.forEach((b) => this.scene.remove(b.obj))
      this.bolts = []
    }
    this.trackThreat()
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
    _local.set(
      +k.has('KeyD') - +k.has('KeyA') + i.x,
      0,
      +k.has('KeyS') - +k.has('KeyW') + i.y,
    ).clampLength(0, 1)
    _dir.copy(_local).applyAxisAngle(up, this.yaw)
    this.energy = Math.min(2, this.energy + dt * 0.55)
    const blink = a.has('ShiftLeft') || a.has('ShiftRight')
    if (this.blinkInput.take(blink, this.energy >= 1 && this.dash <= 0, dt)) {
      this.energy--
      this.dash = 0.168
      this.invincible = Math.max(this.invincible, 0.29)
      if (_dir.lengthSq()) this.dashVector.copy(_dir).normalize()
      else this.dashVector.set(0, 0, -1).applyAxisAngle(up, this.yaw)
      sound.setPan(_local.x * 0.65)
      if (this.incoming && this.eta <= counterWindow) this.counter(this.incoming)
      else {
        this.fovPunch = 3.2 * this.punchScale
        sound.play('dash')
        this.fx.sparks(pos, lime, 10)
      }
    }
    if (this.jumpInput.take(a.has('Space'), this.jumps < 2, dt)) {
      this.vy = this.jumps === 0 ? 9.26 : 8.85
      this.jumps++
      this.fx.shock(pos, 1.27)
      sound.play('jump')
    }
    if (a.has('KeyQ') && this.q <= 0) {
      this.slow = 4.8
      this.q = 16
      this.overdriveCount++
      this.fovPunch = -4.2 * this.punchScale
      this.fx.flash = 0.13
      sound.play('power')
      this.fx.shock(pos, 10)
      if (this.overdriveCount >= 2 || pos.distanceToSquared(arenaRelics.tehPos) < 64) {
        this.onEgg?.('teh-tarik-kurang-manis')
      }
    }
    if (a.has('KeyE') && this.e <= 0) {
      this.e = 5
      this.invincible = Math.max(this.invincible, 0.36)
      this.shake = 0.049
      this.fovPunch = 5.0 * this.punchScale
      sound.play('arc')
      this.fx.shock(pos, 8, true)
      this.fx.sparks(pos, cyan, 26)
      if (this.slow > 0) this.onEgg?.('balas-master')
      for (const foe of this.foes.slice())
        if (foe.drop <= targetableDrop && foe.obj.position.distanceTo(pos) < 8.15) this.hit(foe, 145, false)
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
    move(pos, _dir, 7.4 * (dt - blinkTime), pos.y, 0.417)
    // Proximity Easter egg checks along Jalan Alor rooftop stalls
    if (pos.distanceToSquared(arenaRelics.catPos) < 16) this.onEgg?.('jalan-alor-cat')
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
    const baseFov = this.camera.aspect < 0.9 ? 69 : 56
    this.camera.fov = baseFov + this.fovPunch
    this.camera.updateProjectionMatrix()
    const pitch=this.framing.aim(this.camera,pos,this.yaw,this.pitch,prefs.shake?this.shake*this.punchScale:0)
    this.arya.pose(dt,this.time,_local,floor,pitch,this.fire*9,this.dash>0,this.fx.hurt)
  }
  private moveFoes(dt: number, entranceTime: number) {
    const pos = this.arya.root.position
    for (const e of this.foes) {
      const p = e.obj.position
      const boss = e.kind === 'boss',
        walker = e.kind === 'sentinel'
      const delta = _delta.copy(pos).sub(p)
      delta.y = 0
      const dist = delta.length()
      e.obj.rotation.y = Math.atan2(delta.x, delta.z)
      e.phase += dt
      const level = boss ? 3.25 : walker ? 1.547 : 2.04
      if (e.drop > 0) {
        // Keep the entrance beats moving even during Overdrive so landing
        // enemies can be caught in its remaining duration.
        e.drop -= entranceTime
        e.obj.visible = e.drop < 0.54
        e.shade.visible = e.drop < 0.9
        if (e.drop < 0.75 && e.drop + entranceTime >= 0.75) this.fx.landing(e.shade.position)
        p.y = level + Math.min(Math.max(0, e.drop) ** 2 * 42, 11)
        if (e.drop <= 0) this.fx.sparks(e.shade.position, pink, 6)
        continue
      }
      p.y = level + Math.sin(e.phase * (walker ? 7 : 2)) * (walker ? 0.026 : 0.321)
      const side = Math.sin(e.phase * 1.38)
      const approach = clamp((dist - (walker ? 3.3 : boss ? 9 : 7.1)) * 0.43, -1, 1)
      delta.normalize()
      const v = _vel.copy(delta).multiplyScalar(approach)
      _side.set(delta.z, 0, -delta.x).multiplyScalar(side * (walker ? 0.31 : 0.77))
      v.add(_side)
      for (const other of this.foes) {
        if (other === e || other.drop > 0) continue
        _repel.copy(p).sub(other.obj.position)
        _repel.y = 0
        const radius = boss || other.kind === 'boss' ? 4.5 : 2.2
        if (_repel.length() < radius) v.add(_repel.normalize().multiplyScalar(1.24))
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
      const attack = boss ? tigerAttack(e.beat, e.enraged) : undefined
      if (attack) {
        const crown = e.obj.getObjectByName('crown')!
        const windup = clamp(1 - e.cd / tigerWindup, 0, 1)
        crown.rotation.z += dt * (attack.name === 'CAKAR' ? -1 : 1) * (0.74 + windup * 4)
        crown.scale.setScalar(1 + windup * (attack.name === 'CAKAR' ? -0.22 : 0.27))
        const gape = (e.enraged ? 0.23 : 0.02) + windup ** 2 * 0.55
        e.obj.getObjectByName('jawR')!.rotation.z = gape
        e.obj.getObjectByName('jawL')!.rotation.z = -gape
        if (e.cd > tigerWindup && e.cd - dt <= tigerWindup) sound.play('roar')
      }
      e.cd -= dt
      e.charge.visible = e.cd < (boss ? tigerWindup : 0.5)
      if (e.charge.visible) e.charge.scale.setScalar(1.21 + Math.abs(Math.sin(e.phase * 19)))
      if (e.cd <= 0) {
        _shotOrigin.set(0, 0, e.obj.scale.x * 0.58).applyQuaternion(e.obj.quaternion).add(p)
        _shotAim.copy(pos).setY(pos.y + 1.095).sub(_shotOrigin).normalize()
        const count = attack?.wings ?? 0
        for (let j = -count; j <= count; j++) {
          const velocity = _shotAim
            .clone()
            .applyAxisAngle(up, j * (attack?.spread ?? 0))
            .multiplyScalar(attack?.speed ?? (walker ? 9 : 7.77))
          const obj = makeBolt()
          obj.position.copy(_shotOrigin)
          _end.copy(_shotOrigin).add(velocity)
          obj.lookAt(_end)
          this.scene.add(obj)
          this.bolts.push({
            obj, velocity, damage: boss ? 13 : walker ? 11 : 8,
            owner: e, blockedAt: coverTime(_shotOrigin, velocity, cover),
          })
        }
        sound.setPan(clamp((p.x - pos.x) * 0.05, -0.75, 0.75))
        sound.play('enemy')
        e.beat++
        e.cd = attack?.cooldown ?? (walker ? 2.14 : 2.875) + 0.31 * (1 + Math.sin(e.phase + e.beat))
        e.charge.visible = false
      }
      if (boss) {
        const exposed = exposedCore(e.beat, e.cd)
        e.charge.material.color.setHex(exposed ? lime : 0xff571a)
        if (exposed) {
          e.charge.visible = true
          e.charge.scale.setScalar(1.3 + Math.sin(e.phase * 12) * 0.18)
        }
      }
    }
  }
  // Sample after movement. A press on the next frame resolves against the
  // exact bolt the player saw, even if the next frame arrives late.
  private trackThreat() {
    const previous = this.incoming
    const wasReady = this.eta <= counterWindow
    this.eta = Infinity
    this.incoming = undefined
    if (this.dash > 0) return
    for (const bolt of this.bolts) {
      const contact = impact(bolt.obj.position, bolt.velocity, this.arya.root.position)
      if (contact >= bolt.blockedAt || contact > warning) continue
      const eta = playerTime(contact, this.slow, this.focus)
      if (eta <= warning && eta < this.eta) {
        this.eta = eta
        this.incoming = bolt
      }
    }
    if (this.energy >= 1 && this.eta <= counterWindow && (!wasReady || previous !== this.incoming)) {
      sound.play('timing')
    }
  }
  private counter(bolt: Projectile) {
    this.bolts.splice(this.bolts.indexOf(bolt), 1)
    this.scene.remove(bolt.obj)
    this.counters++
    this.energy = Math.min(2, this.energy + 1)
    this.q = Math.max(0, this.q - 3)
    this.focus = 0.68
    const origin = bolt.obj.position
    this.fx.balas(origin)
    // A bolt outlives its emitter. Redirect it to the closest active core
    // if Arya already took out the source.
    let target = bolt.owner
    if (target.hp <= 0) {
      let nearest = Infinity
      for (const foe of this.foes) {
        const distance = foe.obj.position.distanceToSquared(origin)
        if (foe.drop <= 0 && distance < nearest) {
          target = foe
          nearest = distance
        }
      }
    }
    if (target.hp > 0) {
      this.fx.tracer(origin, target.obj.position)
      this.hit(target, target.kind === 'boss' ? 230 : 92, true)
    }
    this.hitStop = Math.max(this.hitStop, 0.081)
    this.fovPunch = -3.8 * this.punchScale
    if (this.counters >= 2) this.onEgg?.('balas-master')
    sound.play('balas')
    sound.payoff()
  }
  private moveBolts(dt: number) {
    const pos = this.arya.root.position
    this.bolts = this.bolts.filter((b) => {
      const p = b.obj.position
      const eta = impact(p, b.velocity, pos)
      const contact = eta <= dt && eta < b.blockedAt
      p.addScaledVector(b.velocity, Math.min(dt, eta, b.blockedAt))
      b.blockedAt -= dt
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
        b.blockedAt <= 0
      ) {
        this.scene.remove(b.obj)
        this.fx.sparks(p, pink, contact?10:6)
        return false
      }
      return true
    })
  }
  private shoot() {
    _ray.origin.copy(this.camera.position)
    _ray.direction.set(0, 1 - 2 * this.framing.reticle, 0.5).unproject(this.camera).sub(this.camera.position).normalize()
    let nearest = 70,
      target: Foe | undefined,
      crit = false
    for (const box of cover)
      if (_ray.intersectBox(box, _contact)) nearest = Math.min(nearest, _contact.distanceTo(_ray.origin))
    if (_ray.direction.y < 0) nearest = Math.min(nearest, -_ray.origin.y / _ray.direction.y)
    for (const e of this.foes) {
      if (e.drop > targetableDrop) continue
      const p = e.obj.position,
        s = e.obj.scale.x
      const dist = _ray.origin.distanceTo(p)
      const assist = Math.min(0.86, dist * (smallScreen ? 0.048 : 0.018))
      _core.set(0, 0, 0.439 * s).applyQuaternion(e.obj.quaternion).add(p)
      const hitCore = _ray.distanceToPoint(_core) < 0.216 * s + 0.31 * assist
      const hitBody = _ray.distanceToPoint(p) < 0.732 * s + assist
      _legs.set(p.x, p.y - 0.94, p.z)
      const legs = e.kind === 'sentinel' && _ray.distanceToPoint(_legs) < 0.663 + assist
      if ((hitCore || hitBody || legs) && dist - s * 0.42 < nearest) {
        nearest = dist - s * 0.42
        target = e
        crit = hitCore
      }
    }
    if (target) _end.copy(target.obj.position)
    else _ray.at(nearest, _end)
    this.arya.muzzle.getWorldPosition(_muzzle)
    this.fx.tracer(_muzzle, _end)
    this.fx.sparks(_end, target ? lime : 0xffb947, target ? 5 : 2)
    this.fire = this.slow ? 0.065 : 0.107
    this.shake = Math.max(0.021, this.shake)
    sound.setPan(target ? clamp((target.obj.position.x - this.arya.root.position.x) * 0.04, -0.5, 0.5) : 0)
    sound.play('shot')
    if (target) {
      const exposed = target.kind === 'boss' && exposedCore(target.beat, target.cd)
      const multiplier = crit ? (exposed ? 3 : 2) : 1
      this.hit(target, 23 * multiplier, crit)
    }
  }
  private hit(foe: Foe, damage: number, crit: boolean) {
    this.fx.number(foe.obj.position, damage, crit)
    foe.hp -= damage
    if (foe.kind === 'boss' && !foe.enraged && foe.hp > 0 && foe.hp <= foe.maxHp / 2) {
      foe.enraged = true
      foe.beat = 1
      foe.cd = 1.1
      this.fx.shock(foe.obj.position, 5)
      this.fx.sparks(foe.obj.position, 0xffb947, 26)
      this.fx.message('HARIMAU  //  AMUK', 1.05)
      this.hitStop = 0.09
    }
    this.combo++
    this.chain = 3.5
    this.bestChain = Math.max(this.combo, this.bestChain)
    if (this.combo >= 11) this.onEgg?.('saloma-wau')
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
      if (this.kills === 2) sound.payoff()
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
    const angle = this.incoming ? bearing(this.incoming.obj.position, player, this.yaw) : 0
    this.fx.threat(this.eta, this.energy >= 1, this.counters === 0, this.framing.reticle, angle)
    const bar = (id: string, f: number) =>
      (($(id).firstElementChild as HTMLElement).style.transform = 'scaleX(' + f + ')')
    const label = (id: string, val: string | number) => {
      if ($(id).textContent !== String(val)) $(id).textContent = String(val)
    }
    label('wave', toText(this.wave))
    const inbound = this.foes.reduce((total, foe) => total + Number(foe.drop > targetableDrop), 0)
    label('count', toText(this.foes.length - inbound))
    label('arrivals', inbound ? '+' + toText(inbound) + ' INCOMING' : '')
    label('points', toText(this.points, 6))
    label('hp', this.hp)
    $('hint').hidden = this.wave !== 1 || this.time > 3.15 || this.next > 0 || this.counters > 0
    label(
      'rank',
      this.combo >= 30
        ? 'SS EPIC!'
        : this.combo >= 18
          ? 'S'
          : this.combo >= 11
            ? 'A'
            : this.combo >= 5
              ? 'B'
              : 'C',
    )
    label('hits', this.combo + (this.combo === 1 ? ' HIT' : ' HITS'))
    bar('health', this.hp * 0.01)
    bar('dash', this.energy / 2)
    $('combo').hidden = this.combo === 0
    $('combo').style.fontSize = this.combo >= 30 ? '.67em' : '1em'
    const meter = $('combo').querySelector<HTMLElement>('.meter b')!
    meter.style.transform = 'scaleX(' + this.chain / 3.5 + ')'
    const boss = this.foes.find((e) => e.kind === 'boss')
    $('boss').hidden = !boss
    if (boss) {
      $('boss').querySelector('b')!.style.transform = 'scaleX(' + boss.hp / boss.maxHp + ')'
      $('boss').classList.toggle('enraged', boss.enraged)
      const exposed = exposedCore(boss.beat, boss.cd)
      $('pattern').classList.toggle('open', exposed)
      const attack = boss.charge.visible ? tigerAttack(boss.beat, boss.enraged).name : ''
      label('pattern', exposed ? 'CORE ×3' : attack)
    }
    $('power').hidden = this.slow <= 0
    $('power').querySelector('b')!.textContent = this.slow.toFixed(1)
    const ability = (id: string, t: number) => {
      $(id).classList.toggle('cool', t > 0)
      $(id).querySelector('span')!.textContent = t > 0 ? String(Math.ceil(t)) : ''
    }
    ability('overdrive', this.q)
    ability('arc', this.e)
    this.renderer.info.reset()
    this.look.followSun(this.arya.root.position)
    this.updateArena(this.time, this.camera, this.renderer, this.arya.root.position)
    this.look.render(this.focus)
    this.updatePerf(dt > 0 ? dt : 1 / 60)
  }
}
