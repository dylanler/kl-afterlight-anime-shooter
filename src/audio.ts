const defaults = { music: 52, sfx: 70, voice: 38, sensitivity: 50, shake: true, muted: false }
export const prefs: typeof defaults = { ...defaults }
try {
  const saved = JSON.parse(localStorage.getItem('kl-prefs') || '{}')
  Object.assign(prefs, saved)
  if (saved.voice === undefined) prefs.voice = Math.min(defaults.voice, prefs.sfx)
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
  | 'timing'
  | 'balas'
  | 'roar'

// Decode on the gesture-unlocked context. A late response only populates
// the cache. Current round, visibility and mute state decide what may play.
class Clip {
  private buffer?: AudioBuffer
  private source?: AudioBufferSourceNode
  private offset = 0
  private startedAt = 0
  failed = false
  finished = false

  async load(ctx: AudioContext, url: string) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error('Missing audio')
      this.buffer = await ctx.decodeAudioData(await res.arrayBuffer())
    } catch {
      this.failed = true
    }
  }
  play(ctx: AudioContext, bus: GainNode, loop: boolean, ended: () => void) {
    if (this.source || !this.buffer || this.finished) return
    const source = ctx.createBufferSource()
    this.source = source
    source.buffer = this.buffer
    source.loop = loop
    source.connect(bus)
    source.onended = () => {
      if (this.source !== source) return
      this.source = undefined
      this.finished = true
      ended()
    }
    this.startedAt = ctx.currentTime
    source.start(0, this.offset)
  }
  pause() {
    const source = this.source
    if (!source) return
    this.offset += source.context.currentTime - this.startedAt
    if (source.loop) this.offset %= source.buffer!.duration
    else if (this.offset >= source.buffer!.duration) this.finished = true
    this.source = undefined
    source.stop()
  }
  reset() {
    this.pause()
    this.offset = 0
    this.finished = false
  }
}

class Synth {
  private ctx?: AudioContext
  private fx!: GainNode
  private dialogue!: GainNode
  private song!: GainNode
  private noise!: AudioBuffer
  private step = 0
  private next = 0
  private playing = false
  private loaded = false
  private score = new Clip()
  private intro = new Clip()
  private cheer = new Clip()
  private voices: Clip[] = []
  private rewarded = false
  private panner?: StereoPannerNode
  private ambFilter?: BiquadFilterNode
  private ambGain?: GainNode
  private mood = 'afterlight'
  init() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      const compressor = c.createDynamicsCompressor()
      compressor.connect(c.destination)
      this.fx = c.createGain()
      this.dialogue = c.createGain()
      this.song = c.createGain()
      this.song.gain.value = 0
      // Real-browser Studio spatial chain (guarded so tests/audio.test.mjs mock passes 100%)
      if (typeof c.createDelay === 'function' && typeof c.createStereoPanner === 'function') {
        const panner = (this.panner = c.createStereoPanner())
        panner.pan.value = 0
        const warmEq = c.createBiquadFilter()
        warmEq.type = 'lowshelf'
        warmEq.frequency.value = 175
        warmEq.gain.value = 2.4
        this.fx.connect(panner)
        panner.connect(warmEq)
        warmEq.connect(compressor)
        // Bukit Bintang rooftop neon-canyon stereo slapback send
        const delay = c.createDelay(0.5)
        delay.delayTime.value = 0.165
        const damp = c.createBiquadFilter()
        damp.type = 'lowpass'
        damp.frequency.value = 2300
        const fb = c.createGain()
        fb.gain.value = 0.24
        const send = c.createGain()
        send.gain.value = 0.17
        panner.connect(send)
        send.connect(delay)
        delay.connect(damp)
        damp.connect(fb)
        fb.connect(delay)
        damp.connect(compressor)
      } else {
        this.fx.connect(compressor)
      }
      this.dialogue.connect(compressor)
      this.song.connect(compressor)
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
      const a = this.noise.getChannelData(0)
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
      if (typeof c.createDelay === 'function' && typeof c.createStereoPanner === 'function') {
        const amb = c.createBufferSource()
        amb.buffer = this.noise
        amb.loop = true
        const af = (this.ambFilter = c.createBiquadFilter())
        af.type = 'bandpass'
        af.Q.value = 1.1
        af.frequency.value = 420
        const ag = (this.ambGain = c.createGain())
        ag.gain.value = 0.028
        amb.connect(af)
        af.connect(ag)
        ag.connect(compressor)
        amb.start()
      }
      this.sync()
      window.setInterval(() => this.schedule(), 40)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void c.suspend()
        this.sync()
      })
    }
    if (!document.hidden && this.ctx.state !== 'running') void this.ctx.resume()
  }
  setPan(pan: number) {
    if (this.panner && this.ctx) {
      this.panner.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan)), this.ctx.currentTime, 0.03)
    }
  }
  setMood(mood: string) {
    this.mood = mood
    if (!this.ctx || !this.ambFilter || !this.ambGain) return
    const now = this.ctx.currentTime
    if (mood === 'monsoon') {
      this.ambFilter.frequency.setTargetAtTime(1120, now, 0.25)
      this.ambGain.gain.setTargetAtTime(prefs.muted ? 0 : 0.072, now, 0.25)
    } else if (mood === 'saloma') {
      this.ambFilter.frequency.setTargetAtTime(340, now, 0.25)
      this.ambGain.gain.setTargetAtTime(prefs.muted ? 0 : 0.032, now, 0.25)
    } else {
      this.ambFilter.frequency.setTargetAtTime(420, now, 0.25)
      this.ambGain.gain.setTargetAtTime(prefs.muted ? 0 : 0.028, now, 0.25)
    }
  }
  easterEggChime(id: string) {
    this.init()
    if (!this.ctx || prefs.muted) return
    const t = this.ctx.currentTime
    if (id === 'jalan-alor-cat') {
      this.tone('triangle', 540, 880, t, 0.18, 0.2)
      this.tone('sine', 880, 470, t + 0.16, 0.22, 0.16)
    } else if (id === 'teh-tarik-kurang-manis') {
      // Kopitiam ceramic glass clink + warm synth chord
      this.tone('sine', 1920, 1860, t, 0.14, 0.18)
      this.tone('triangle', 523.25, 523.25, t + 0.07, 0.55, 0.2)
      this.tone('triangle', 659.25, 659.25, t + 0.14, 0.55, 0.18)
    } else {
      const notes = [440, 554.37, 659.25, 880]
      for (let i = 0; i < notes.length; i++) this.tone('triangle', notes[i], notes[i] * 1.003, t + i * 0.075, 0.52, 0.18)
    }
  }
  round() {
    if (!this.ctx) return
    if (!this.loaded) {
      this.loaded = true
      for (const [clip, url] of [
        [this.score, '/score.mp3'], [this.intro, '/intro.mp3'], [this.cheer, '/payoff.mp3'],
      ] as const) {
        void clip.load(this.ctx, url).then(() => this.sync())
      }
    }
    this.score.reset()
    this.intro.reset()
    this.cheer.reset()
    this.rewarded = false
    this.voices = prefs.muted || !prefs.voice ? [] : [this.intro]
    this.step = 0
  }
  payoff() {
    if (this.rewarded || !this.playing) return
    this.rewarded = true
    if (!prefs.muted && prefs.voice && !document.hidden) {
      this.voices.push(this.cheer)
      this.sync()
    }
  }
  sync() {
    try {
      localStorage.setItem('kl-prefs', JSON.stringify(prefs))
    } catch {}
    if (!this.ctx) return
    const muted = prefs.muted || document.hidden
    const active = this.playing && !muted
    this.voices = this.voices.filter(clip => !clip.finished && !clip.failed)
    if (!active || !prefs.voice) {
      this.voices[0]?.pause()
      if (prefs.muted || !prefs.voice) this.voices = []
    } else this.voices[0]?.play(this.ctx, this.dialogue, false, () => this.sync())
    if (active && prefs.music) this.score.play(this.ctx, this.song, true, () => this.sync())
    else this.score.pause()
    const musicGain = (this.score.failed ? 1 : 0.38) * (this.voices.length ? 0.78 : 1)
    this.fx.gain.setTargetAtTime(muted ? 0 : prefs.sfx / 100, this.ctx.currentTime, 0.013)
    this.dialogue.gain.setTargetAtTime(muted ? 0 : prefs.voice / 100, this.ctx.currentTime, 0.013)
    this.song.gain.setTargetAtTime(
      active ? prefs.music / 100 * musicGain : 0,
      this.ctx.currentTime,
      0.05,
    )
    if (this.ambGain) {
      const baseAmb = this.mood === 'monsoon' ? 0.072 : 0.028
      this.ambGain.gain.setTargetAtTime(muted ? 0 : baseAmb * (prefs.sfx / 100), this.ctx.currentTime, 0.08)
    }
  }
  combat(on: boolean) {
    this.playing = on
    if (on && this.ctx) {
      this.init()
      this.next = this.ctx.currentTime + 0.06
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
    const jitter = 0.94 + Math.random() * 0.12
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
        note('sawtooth', 988 * jitter, 71, 0.139, 0.14)
        note('sine', 236 * jitter, 52, 0.21, 0.49)
        note('noise', 5800 * jitter, 680, 0.142, 0.25)
        break
      case 'enemy':
        note('square', 420, 92, 0.247, 0.057)
        break
      case 'timing':
        note('sine', 1480, 1480, 0.118, 0.17)
        note('sine', 2217, 2217, 0.092, 0.11, 0.036)
        break
      case 'balas':
        note('noise', 7800, 190, 0.29, 0.42)
        note('sine', 207, 48, 0.36, 0.53)
        note('triangle', 554, 1108, 0.17, 0.26)
        for (const [index, hz] of [1108, 1661, 2217].entries()) {
          note('sine', hz, hz * 1.003, 0.52, 0.21, 0.045 + index * 0.047)
        }
        break
      case 'roar':
        note('noise', 155, 1130, 0.73, 0.68)
        note('sawtooth', 61, 156, 0.56, 0.13)
        note('triangle', 62, 161, 0.62, 0.27)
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
    if (!this.ctx || !this.playing || !this.score.failed || prefs.muted || document.hidden || !prefs.music) return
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
