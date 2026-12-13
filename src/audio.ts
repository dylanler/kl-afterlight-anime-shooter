const defaults = { music: 52, sfx: 70, sensitivity: 50, shake: true, muted: false }
export const prefs: typeof defaults = { ...defaults }
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem('kl-prefs') || '{}'))
} catch {}
type Sound =
  | 'shot'
  | 'dash'
  | 'hit'
  | 'crit'
  | 'ko'
  | 'jump'
  | 'hurt'
  | 'power'
  | 'arc'
  | 'select'
  | 'wave'
  | 'end'
  | 'enemy'
class Synth {
  private ctx?: AudioContext
  private fx!: GainNode
  private song!: GainNode
  private noise!: AudioBuffer
  private step = 0
  private next = 0
  private playing = false
  init() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      const compressor = c.createDynamicsCompressor()
      compressor.connect(c.destination)
      this.fx = c.createGain()
      this.song = c.createGain()
      this.fx.connect(compressor)
      this.song.connect(compressor)
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
      const a = this.noise.getChannelData(0)
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
      this.sync()
      window.setInterval(() => this.schedule(), 40)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }
  sync() {
    try {
      localStorage.setItem('kl-prefs', JSON.stringify(prefs))
    } catch {}
    if (!this.ctx) return
    this.fx.gain.setTargetAtTime(prefs.muted ? 0 : prefs.sfx / 100, this.ctx.currentTime, 0.013)
    this.song.gain.setTargetAtTime(
      prefs.muted || !this.playing ? 0 : prefs.music / 100,
      this.ctx.currentTime,
      0.05,
    )
  }
  combat(on: boolean) {
    this.playing = on
    if (on && this.ctx) {
      this.next = this.ctx.currentTime + 0.06
      this.step = 0
    }
    this.sync()
  }
  private tone(
    type: OscillatorType | 'noise',
    f: number,
    to: number,
    time: number,
    dur: number,
    level: number,
    bus = this.fx,
    attack = 0.005,
  ) {
    const c = this.ctx!,
      gain = c.createGain()
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(level, time + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)
    gain.connect(bus)
    if (type === 'noise') {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter()
      source.buffer = this.noise
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(f, time)
      filter.frequency.exponentialRampToValueAtTime(to, time + dur)
      source.connect(filter)
      filter.connect(gain)
      source.start(time)
      source.stop(time + dur)
    } else {
      const osc = c.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(f, time)
      osc.frequency.exponentialRampToValueAtTime(to, time + dur)
      osc.connect(gain)
      osc.start(time)
      osc.stop(time + dur)
    }
  }
  play(sound: Sound) {
    if (!this.ctx || prefs.muted) return
    const t = this.ctx.currentTime
    const note = (
      type: OscillatorType | 'noise',
      f: number,
      to: number,
      dur: number,
      level: number,
      delay = 0,
    ) => this.tone(type, f, to, t + delay, dur, level)
    switch (sound) {
      case 'shot':
        note('sawtooth', 988, 71, 0.139, 0.14)
        note('sine', 236, 52, 0.21, 0.49)
        note('noise', 5800, 680, 0.142, 0.25)
        break
      case 'enemy':
        note('square', 420, 92, 0.247, 0.057)
        break
      case 'dash':
        note('noise', 816, 7400, 0.328, 0.57)
        note('triangle', 800, 45, 0.39, 0.26)
        break
      case 'jump':
        note('triangle', 154, 826, 0.252, 0.23)
        break
      case 'hit':
        note('sine', 1320, 1060, 0.128, 0.189)
        break
      case 'crit':
        note('sine', 1760, 1810, 0.179, 0.21)
        note('sine', 2637, 2637, 0.16, 0.09, 0.024)
        break
      case 'ko':
        note('noise', 2516, 140, 0.549, 0.49)
        note('triangle', 170, 38, 0.47, 0.61)
        note('sine', 1320, 1320, 0.26, 0.18, 0.044)
        break
      case 'hurt':
        note('sawtooth', 156, 47, 0.339, 0.191)
        note('noise', 370, 145, 0.489, 0.59)
        break
      case 'arc':
        note('noise', 7650, 65, 0.67, 0.87)
        note('sawtooth', 86, 700, 0.33, 0.26)
        break
      case 'select':
        note('sine', 784, 784, 0.129, 0.15)
        note('sine', 1174, 1174, 0.193, 0.19, 0.063)
        break
      case 'power':
      case 'wave':
      case 'end':
        ;(sound === 'end' ? [440, 330, 220] : [440, 554, 659, 880, 1318]).forEach((f, i) =>
          note('triangle', f, f, 0.46, 0.31, i * 0.078),
        )
        if (sound === 'power') note('noise', 3800, 122, 0.92, 0.72)
    }
  }
  private schedule() {
    if (!this.ctx || !this.playing) return
    const now = this.ctx.currentTime
    if (this.next < now) this.next = now
    const tick = 60 / 144 / 4
    while (this.next < now + 0.18) {
      const t = this.next,
        i = this.step % 16,
        bar = (this.step >> 4) % 8
      const synth = (
        wave: OscillatorType | 'noise',
        f: number,
        end: number,
        len: number,
        amp: number,
        attack?: number,
      ) => this.tone(wave, f, end, t, len, amp, this.song, attack)
      const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12)
      const root = [38, 41, 36, 43, 38, 41, 45, 43][bar]
      if (i % 4 === 0) synth('sine', 153, 37, 0.29, 0.88)
      if (i % 8 === 4) {
        synth('noise', 3800, 780, 0.276, 0.406)
        synth('triangle', 206, 116, 0.25, 0.257)
      }
      if (i % 2 === 0 || i === 15) synth('noise', 10500, 7200, i % 4 === 2 ? 0.126 : 0.06, 0.145)
      if ([0, 3, 6, 8, 11, 14].includes(i)) {
        const f = hz(root - (i === 6 ? 0 : 12))
        synth('triangle', f * 2, f * 2, 0.38, 0.53)
        synth('sawtooth', f * 4, f * 4, 0.157, 0.073)
      }
      if (i === 1 || i === 6 || i === 10) {
        for (const n of [12, root === 38 || root === 45 ? 15 : 16, 19, 26]) {
          const f = hz(root + n)
          synth('sawtooth', f, f, 0.55, 0.043, 0.046)
          synth('triangle', f * 1.004, f * 1.004, 0.61, 0.073, 0.055)
        }
      }
      const melody = [74, 77, 81, 84, 86, 81, 79, 77, 74, 72, 69, 72, 74, 79, 77, 72]
      if ([0, 3, 6, 10].includes(i) || (bar % 2 === 1 && i === 14)) {
        const f = hz(melody[(bar * 4 + Math.floor(i / 3)) % 16])
        synth('sine', f * 1.005, f, 0.505, 0.147)
        synth('triangle', f * 2, f * 2, 0.207, 0.076)
        this.tone('sine', f, f, t + tick * 3, 0.45, 0.045, this.song)
      }
      this.step++
      this.next += tick
    }
  }
}
export const sound = new Synth()
