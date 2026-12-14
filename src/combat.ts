import { Box3, Ray, Vector3 } from 'three'

// The timing ring runs on Arya's clock, even during a time slowdown.
export const warning = 0.72
export const counterWindow = 0.31
export const tigerWindup = 0.85
const radius = 0.52
export const overdriveSpeed = 0.24
export const focusSpeed = 0.34

// Time spent in Overdrive takes precedence over the shorter counter focus.
// Account for either buff expiring before the bolt would reach the player.
export function playerTime(eta: number, overdrive: number, focus: number) {
  const slowed = Math.min(overdrive, eta / overdriveSpeed)
  const remaining = Math.max(0, eta - slowed * overdriveSpeed)
  const focused = Math.min(Math.max(0, focus - slowed), remaining / focusSpeed)
  return slowed + focused + Math.max(0, remaining - focused * focusSpeed)
}

// Clockwise relative to straight ahead. A rear threat points down.
export function bearing(bolt: Vector3, feet: Vector3, yaw: number) {
  return Math.atan2(bolt.x - feet.x, feet.z - bolt.z) + yaw
}

// Intersect the horizontal circle and vertical slab in time. This same
// interval drives the warning, blink decision and continuous hit test.
export function impact(p: Vector3, v: Vector3, feet: Vector3) {
  const x = p.x - feet.x, z = p.z - feet.z
  const speed2 = v.x * v.x + v.z * v.z
  const gap = x * x + z * z - radius * radius
  let enter = 0, exit = Infinity
  if (speed2 > 0) {
    const dot = x * v.x + z * v.z
    const disc = dot * dot - speed2 * gap
    if (disc < 0) return Infinity
    enter = Math.max(0, (-dot - Math.sqrt(disc)) / speed2)
    exit = (-dot + Math.sqrt(disc)) / speed2
  } else if (gap > 0) return Infinity
  const y = p.y - feet.y
  if (v.y !== 0) {
    const a = (-0.07 - y) / v.y, b = (2.23 - y) / v.y
    enter = Math.max(enter, Math.min(a, b))
    exit = Math.min(exit, Math.max(a, b))
  } else if (y < -0.07 || y > 2.23) return Infinity
  return enter <= exit ? enter : Infinity
}

// Shots are straight and the scenery is static. Trace scenery only on launch.
export function coverTime(p: Vector3, v: Vector3, boxes: Box3[]) {
  const ray = new Ray(p, v.clone().normalize())
  const contact = new Vector3()
  let distance = Infinity
  for (const box of boxes) {
    if (box.containsPoint(p)) return 0
    if (ray.intersectBox(box, contact)) distance = Math.min(distance, contact.distanceTo(p))
  }
  return distance / v.length()
}

export class BufferedAction {
  private remaining = 0
  take(pressed: boolean, ready: boolean, dt: number) {
    this.remaining = pressed ? 0.125 : Math.max(0, this.remaining - dt)
    if (!ready || this.remaining <= 0) return false
    this.remaining = 0
    return true
  }
  clear() {
    this.remaining = 0
  }
}

// Harimau alternates a single broad fan with three re-aimed claw strikes.
// Cooldown is the space *after* this shot, including the next windup.
export function tigerAttack(beat: number, enraged: boolean) {
  const step = beat % 4
  if (step === 0) {
    return { name: 'KIPAS', wings: enraged ? 3 : 2, spread: 0.21, speed: 9.8, cooldown: 1.72 }
  }
  return {
    name: 'CAKAR',
    wings: enraged ? 1 : 0,
    spread: 0.145,
    speed: 12.4,
    cooldown: step === 3 ? 2.3 : enraged ? 0.39 : 0.5,
  }
}

// The crown opens after the third claw and closes as the next fan charges.
export function exposedCore(beat: number, cooldown: number) {
  return beat > 0 && beat % 4 === 0 && cooldown > tigerWindup
}
