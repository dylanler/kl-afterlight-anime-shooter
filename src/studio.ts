export type MoodId = 'afterlight' | 'monsoon' | 'saloma' | 'kopitiam'

export interface MoodPreset {
  id: MoodId
  label: string
  exposure: number
  bloom: number
  sunColor: number
  sunIntensity: number
  fillColor: number
  fillIntensity: number
  skyTint: [number, number, number]
  gradeTint: [number, number, number]
  wetBoost: number
  rainMode: number
}

export const MOODS: Record<MoodId, MoodPreset> = {
  afterlight: {
    id: 'afterlight',
    label: 'Afterlight Senja',
    exposure: 1.08,
    bloom: 0.34,
    sunColor: 0xffae89,
    sunIntensity: 2.42,
    fillColor: 0x87baff,
    fillIntensity: 0.96,
    skyTint: [1.04, 0.99, 1.05],
    gradeTint: [1.02, 1.0, 1.03],
    wetBoost: 1.0,
    rainMode: 0,
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon Bintang',
    exposure: 1.02,
    bloom: 0.38,
    sunColor: 0x7ec4ff,
    sunIntensity: 1.85,
    fillColor: 0x43f0ff,
    fillIntensity: 1.28,
    skyTint: [0.68, 0.88, 1.24],
    gradeTint: [0.9, 1.02, 1.14],
    wetBoost: 1.55,
    rainMode: 1,
  },
  saloma: {
    id: 'saloma',
    label: 'Saloma Midnight',
    exposure: 1.04,
    bloom: 0.46,
    sunColor: 0xff5a9d,
    sunIntensity: 2.05,
    fillColor: 0x52d4ff,
    fillIntensity: 1.15,
    skyTint: [0.66, 0.62, 1.18],
    gradeTint: [1.06, 0.94, 1.12],
    wetBoost: 1.32,
    rainMode: 0,
  },
  kopitiam: {
    id: 'kopitiam',
    label: 'Golden Kopitiam',
    exposure: 1.12,
    bloom: 0.36,
    sunColor: 0xffc66e,
    sunIntensity: 2.6,
    fillColor: 0x9fa8ff,
    fillIntensity: 0.84,
    skyTint: [1.18, 1.02, 0.88],
    gradeTint: [1.08, 1.02, 0.92],
    wetBoost: 0.85,
    rainMode: 0,
  },
}

export type EggId = 'jalan-alor-cat' | 'saloma-wau' | 'teh-tarik-kurang-manis' | 'balas-master' | 'harimau-salute'

export interface EggMeta {
  id: EggId
  title: string
  lore: string
  hint: string
}

export const EASTER_EGGS: EggMeta[] = [
  {
    id: 'jalan-alor-cat',
    title: 'Kucing Oren Jalan Alor',
    lore: 'A fearless orange kampung cat naps beside the sizzling Char Kuey Teow stall.',
    hint: 'Walk near the northern Jalan Alor stall, click Oren, or type OREN.',
  },
  {
    id: 'saloma-wau',
    title: 'Cyber Wau Bulan',
    lore: 'A holographic Kelantanese moon kite circles Menara KL above Bukit Bintang.',
    hint: 'Reach A-Rank combo (11+ hits), click the neon kite, or type WAU.',
  },
  {
    id: 'teh-tarik-kurang-manis',
    title: 'Teh Tarik Kurang Manis',
    lore: '“Bossku, satu Teh Tarik kurang manis siap!” — peak KL Mamak overdrive.',
    hint: 'Trigger Overdrive (Q) near the Teh Tarik stall, or type TEHTARIK.',
  },
  {
    id: 'balas-master',
    title: 'Saloma Balas Reflex',
    lore: 'Cyan-lime plasma steel deflects Bukit Bintang fire with zero hesitation.',
    hint: 'Land 2 Balas reflections in a run, or type BALAS.',
  },
  {
    id: 'harimau-salute',
    title: 'Harimau Malaya Protocol',
    lore: 'The guardian mecha of Sector 07 roars across the Kuala Lumpur skyline.',
    hint: 'Face Harimau Zero on Wave 5, or type HARIMAU.',
  },
]

export interface StudioPerf {
  fps: number
  frameMs: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  dpr: number
  qualityTier: 'ULTRA' | 'HIGH' | 'BALANCED'
  easterEggsFound: number
  mood: MoodId
}

export interface StudioTuning {
  mood: MoodId
  exposure: number
  bloom: number
  wet: number
  punch: number
  volume: number
  photoMode: boolean
}

declare global {
  interface Window {
    __STUDIO_PERF__?: StudioPerf
  }
}

const STORAGE_KEY = 'kl-afterlight-eggs-v1'

export class StudioController {
  open = false
  tuning: StudioTuning = {
    mood: 'afterlight',
    exposure: MOODS.afterlight.exposure,
    bloom: MOODS.afterlight.bloom,
    wet: 1.0,
    punch: 1.0,
    volume: 70,
    photoMode: false,
  }
  found = new Set<EggId>()
  private toastTimer = 0
  private hud = document.getElementById('studio-hud')!
  private btn = document.getElementById('studio-btn') as HTMLButtonElement
  private toast = document.getElementById('egg-toast')!
  private photoExit = document.getElementById('photo-exit')!
  private eggCountEl = document.getElementById('egg-count')!
  private eggListEl = document.getElementById('egg-list')!
  private moodBtns = new Map<MoodId, HTMLButtonElement>()
  private slExposure = document.getElementById('sl-exposure') as HTMLInputElement
  private slBloom = document.getElementById('sl-bloom') as HTMLInputElement
  private slWet = document.getElementById('sl-wet') as HTMLInputElement
  private slPunch = document.getElementById('sl-punch') as HTMLInputElement
  private slVol = document.getElementById('sl-vol') as HTMLInputElement
  private outExposure = document.getElementById('out-exposure') as HTMLOutputElement
  private outBloom = document.getElementById('out-bloom') as HTMLOutputElement
  private outWet = document.getElementById('out-wet') as HTMLOutputElement
  private outPunch = document.getElementById('out-punch') as HTMLOutputElement
  private outVol = document.getElementById('out-vol') as HTMLOutputElement
  private pfFps = document.getElementById('pf-fps')!
  private pfMs = document.getElementById('pf-ms')!
  private pfDraws = document.getElementById('pf-draws')!
  private pfTris = document.getElementById('pf-tris')!
  private pfDpr = document.getElementById('pf-dpr')!
  private pfTier = document.getElementById('pf-tier')!

  constructor(
    private callbacks: {
      onMood: (mood: MoodId) => void
      onTuning: (tuning: StudioTuning) => void
      onPhotoMode: (active: boolean) => void
      onEggDiscovered: (id: EggId) => void
      onUiClick: () => void
    },
    initialVolume = 70,
  ) {
    this.tuning.volume = initialVolume
    this.loadEggs()
    this.buildMoods()
    this.renderEggList()
    this.bind()
  }

  private loadEggs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const arr = JSON.parse(raw)
      if (Array.isArray(arr)) {
        for (const id of arr) {
          if (EASTER_EGGS.some((e) => e.id === id)) this.found.add(id as EggId)
        }
      }
    } catch {}
  }

  private saveEggs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.found]))
    } catch {}
  }

  private buildMoods() {
    const root = document.getElementById('studio-moods')!
    root.innerHTML = ''
    for (const preset of Object.values(MOODS)) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'studio-pill' + (preset.id === this.tuning.mood ? ' active' : '')
      b.textContent = preset.label
      b.onclick = () => {
        this.callbacks.onUiClick()
        this.setMood(preset.id)
      }
      root.appendChild(b)
      this.moodBtns.set(preset.id, b)
    }
  }

  private bind() {
    this.btn.onclick = () => {
      this.callbacks.onUiClick()
      this.toggle()
    }
    document.getElementById('studio-close')!.onclick = () => {
      this.callbacks.onUiClick()
      this.setOpen(false)
    }
    document.getElementById('btn-photo')!.onclick = () => {
      this.callbacks.onUiClick()
      this.setPhotoMode(!this.tuning.photoMode)
    }
    document.getElementById('btn-reset-tuning')!.onclick = () => {
      this.callbacks.onUiClick()
      this.setMood('afterlight')
      this.tuning.wet = 1.0
      this.tuning.punch = 1.0
      this.tuning.volume = 70
      this.syncSliders()
      this.callbacks.onTuning(this.tuning)
    }
    const wire = (el: HTMLInputElement, fn: (v: number) => void) => {
      el.addEventListener('input', () => {
        fn(parseFloat(el.value))
        this.syncSliders()
        this.callbacks.onTuning(this.tuning)
      })
    }
    wire(this.slExposure, (v) => (this.tuning.exposure = v))
    wire(this.slBloom, (v) => (this.tuning.bloom = v))
    wire(this.slWet, (v) => (this.tuning.wet = v))
    wire(this.slPunch, (v) => (this.tuning.punch = v))
    wire(this.slVol, (v) => (this.tuning.volume = v))
    this.syncSliders()
  }

  private syncSliders() {
    this.slExposure.value = String(this.tuning.exposure)
    this.outExposure.textContent = this.tuning.exposure.toFixed(2)
    this.slBloom.value = String(this.tuning.bloom)
    this.outBloom.textContent = this.tuning.bloom.toFixed(2)
    this.slWet.value = String(this.tuning.wet)
    this.outWet.textContent = this.tuning.wet.toFixed(2)
    this.slPunch.value = String(this.tuning.punch)
    this.outPunch.textContent = this.tuning.punch.toFixed(2)
    this.slVol.value = String(this.tuning.volume)
    this.outVol.textContent = Math.round(this.tuning.volume) + '%'
  }

  setMood(id: MoodId) {
    const preset = MOODS[id]
    this.tuning.mood = id
    this.tuning.exposure = preset.exposure
    this.tuning.bloom = preset.bloom
    for (const [k, b] of this.moodBtns) b.classList.toggle('active', k === id)
    this.syncSliders()
    this.callbacks.onMood(id)
    this.callbacks.onTuning(this.tuning)
  }

  toggle() {
    this.setOpen(!this.open)
  }

  setOpen(next: boolean) {
    this.open = next
    this.hud.hidden = !next
    this.btn.classList.toggle('active', next)
  }

  setPhotoMode(active: boolean) {
    this.tuning.photoMode = active
    document.body.classList.toggle('photo-mode', active)
    this.photoExit.hidden = !active
    if (active) this.setOpen(false)
    const btn = document.getElementById('btn-photo')
    if (btn) btn.textContent = active ? 'Exit Photo (P)' : 'Photo Mode (P)'
    this.callbacks.onPhotoMode(active)
  }

  discoverEgg(id: EggId) {
    const already = this.found.has(id)
    const meta = EASTER_EGGS.find((e) => e.id === id)
    if (!meta) return
    if (!already) {
      this.found.add(id)
      this.saveEggs()
      this.renderEggList()
    }
    this.callbacks.onEggDiscovered(id)
    this.showToast(
      already ? `${meta.title} · Awakened` : `Jalan Alor Relic (${this.found.size}/${EASTER_EGGS.length})`,
      `${meta.title} — ${meta.lore}`,
    )
  }

  private showToast(kicker: string, body: string) {
    window.clearTimeout(this.toastTimer)
    this.toast.innerHTML = `<span class="egg-kicker">${kicker}</span><strong>${body}</strong>`
    this.toast.classList.add('show')
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('show'), 4500)
  }

  private renderEggList() {
    this.eggCountEl.textContent = `${this.found.size} / ${EASTER_EGGS.length}`
    this.eggListEl.innerHTML = EASTER_EGGS.map((e) => {
      const ok = this.found.has(e.id)
      return `<li class="${ok ? 'found' : ''}"><b>${ok ? '✦ ' + e.title : '✧ Undiscovered Relic'}</b><small>${ok ? e.lore : e.hint}</small></li>`
    }).join('')
  }

  updatePerfDisplay(perf: StudioPerf) {
    if (!this.open) return
    this.pfFps.textContent = String(Math.round(perf.fps))
    this.pfMs.textContent = perf.frameMs.toFixed(1) + 'ms'
    this.pfDraws.textContent = String(perf.drawCalls)
    this.pfTris.textContent = (perf.triangles / 1000).toFixed(1) + 'k'
    this.pfDpr.textContent = perf.dpr.toFixed(2)
    this.pfTier.textContent = perf.qualityTier
  }
}
