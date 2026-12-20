import { prefs } from './audio'
const get = (id: string) => document.getElementById(id)!
export class Input {
  keys = new Set<string>()
  actions = new Set<string>()
  x = 0
  y = 0
  dx = 0
  dy = 0
  active = false
  firing = false
  private touchIds = new Map<number, string>()
  private touches = new Map<number, [number, number]>()
  private target = get('world')
  constructor(pause: () => void) {
    window.addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (e.code === 'Escape') {
        e.preventDefault()
        pause()
        return
      }
      if (e.code === 'Space') e.preventDefault()
      this.keys.add(e.code)
      this.actions.add(e.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => {
      if (this.active) pause()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.active) pause()
    })
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement && !this.active) document.exitPointerLock()
      if (!document.pointerLockElement && this.active) pause()
    })
    document.addEventListener('mousemove', (e) => {
      if (!this.active || (!document.pointerLockElement && !this.firing)) return
      const gain = 0.00062 + prefs.sensitivity * 0.000033
      this.dx += e.movementX * gain
      this.dy += e.movementY * gain
    })
    this.target.onmousedown = (e) => {
      if (!this.active || e.button !== 0) return
      this.firing = true
      this.actions.add('Fire')
      if (!document.pointerLockElement) this.lock()
    }
    window.addEventListener('mouseup', () => (this.firing = false))
    this.target.oncontextmenu = (e) => e.preventDefault()
    document.addEventListener('pointerdown', (e) => {
      if (!this.active) return
      const id = (e.target as HTMLElement).closest('button, #stick, #world')?.id
      if (!id || !['stick', 'world', 'jump', 'blink', 'shoot', 'arc', 'overdrive'].includes(id)) return
      if (e.pointerType === 'mouse' && id === 'world') return
      e.preventDefault()
      const target = get(id)
      target.setPointerCapture(e.pointerId)
      this.touchIds.set(e.pointerId, id)
      this.touches.set(e.pointerId, [e.clientX, e.clientY])
      if (id === 'stick') this.moveStick(e)
      else if (id === 'shoot') {
        this.firing = true
        this.actions.add('Fire')
      } else if (id !== 'world') {
        const code = (
          { jump: 'Space', blink: 'ShiftLeft', overdrive: 'KeyQ', arc: 'KeyE' } as Record<string, string>
        )[id]
        this.actions.add(code)
        if (id === 'jump') this.keys.add(code)
      }
    })
    document.addEventListener('pointermove', (e) => {
      const id = this.touchIds.get(e.pointerId)
      if (!id || !this.active) return
      if (id === 'stick') this.moveStick(e)
      if (id === 'world' || id === 'shoot') {
        const [x, y] = this.touches.get(e.pointerId)!
        const gain = 0.0015 + prefs.sensitivity * 0.00008
        this.dx += (e.clientX - x) * gain
        this.dy += (e.clientY - y) * gain
        this.touches.set(e.pointerId, [e.clientX, e.clientY])
      }
    })
    for (const type of ['pointerup', 'pointercancel']) {
      document.addEventListener(type, (ev) => {
        const e = ev as PointerEvent
        const id = this.touchIds.get(e.pointerId)
        if (id === 'stick') this.resetStick()
        if (id === 'jump') this.keys.delete('Space')
        if (id === 'shoot') this.firing = false
        this.touchIds.delete(e.pointerId)
        this.touches.delete(e.pointerId)
      })
    }
  }
  private moveStick(e: PointerEvent) {
    const rect = get('stick').getBoundingClientRect()
    const x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2
    const len = Math.max(36, Math.hypot(x, y))
    this.x = x / len
    this.y = y / len
    get('stick').firstElementChild!.setAttribute(
      'style',
      `transform:translate(${this.x * 34}px,${this.y * 34}px)`,
    )
  }
  private resetStick() {
    this.x = this.y = 0
    get('stick').firstElementChild!.removeAttribute('style')
  }
  private lock() {
    if (matchMedia('(pointer:coarse)').matches || !this.target.requestPointerLock) return
    try {
      this.target.requestPointerLock()?.catch(() => {
        /* Drag aiming remains available. */
      })
    } catch {}
  }
  start() {
    this.active = true
    this.lock()
  }
  stop() {
    this.active = this.firing = false
    this.keys.clear()
    this.actions.clear()
    this.touchIds.clear()
    this.touches.clear()
    this.resetStick()
    this.dx = this.dy = 0
    if (document.pointerLockElement) document.exitPointerLock()
  }
}
