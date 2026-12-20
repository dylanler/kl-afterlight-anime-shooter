import './style.css'
import { sound, prefs } from './audio'
import type { Game } from './game'
import { icon } from './icons'
import { StudioController, type EggId } from './studio'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
document
  .querySelectorAll<HTMLElement>('[data-icon]')
  .forEach((node) => (node.innerHTML = icon(node.dataset.icon!)))
for (let n = 0; n < 33; n++) {
  const ember = document.createElement('i')
  ember.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 80 + 25}%;--w:${Math.random() * 9 + 2}px;--d:-${Math.random() * 9}s;--t:${Math.random() * 6 + 4}s`
  el('embers').append(ember)
}

const panel = el<HTMLDialogElement>('panel')
let game: Game | undefined
let starting = false
let mode: 'menu' | 'play' | 'pause' | 'end' = 'menu'
let view = ''
let chantBuffer = ''
const gameModule = import('./game')
const studio = new StudioController(
  {
    onMood(mood) {
      sound.setMood(mood)
      game?.applyTuning(studio.tuning)
    },
    onTuning(tuning) {
      prefs.sfx = tuning.volume
      sound.sync()
      game?.applyTuning(tuning)
    },
    onPhotoMode() {
      // Handled via body.photo-mode CSS class
    },
    onEggDiscovered(id: EggId) {
      sound.easterEggChime(id)
      game?.celebrateRelic(id)
    },
    onUiClick() {
      sound.init()
      sound.play('select')
    },
  },
  prefs.sfx,
)

async function ensureGame() {
  if (game) return game
  const { Game, ready } = await gameModule
  await ready
  await new Promise((resolve) => setTimeout(resolve, 0))
  const hooks = {
    onEgg: (id: EggId) => studio.discoverEgg(id),
    onPerf: (perf: import('./studio').StudioPerf) => studio.updatePerfDisplay(perf),
    getEggsCount: () => studio.found.size,
  }
  try {
    game = new Game(pause, finish, graphicsChanged, hooks)
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 450))
    game = new Game(pause, finish, graphicsChanged, hooks)
  }
  game.applyTuning(studio.tuning)
  return game
}

// Auto-boot live 3D Bukit Bintang rooftop hero showcase on title screen!
void ensureGame()
  .then((g) => {
    if (mode === 'menu' && g.available) {
      g.startShowcase()
      document.body.classList.add('live-3d')
    }
  })
  .catch(() => {
    // Static key-art fallback remains active if WebGL fails
  })
function setMode(state: typeof mode) {
  mode = state
  document.body.dataset.mode = state === 'end' ? 'pause' : state
  el('hud').hidden = state === 'menu' || state === 'end'
  el('full').hidden = state !== 'menu'
  el('pause').hidden = state !== 'play'
  el('title').inert = state !== 'menu'
}
function display(name: string, title: string, content: string, close = true) {
  view = name
  panel.dataset.view = name
  panel.innerHTML = `<h2>${title}</h2>${close ? `<button aria-label="Back" class="close">${icon('close')}</button>` : ''}${content}`
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  if (close) panel.querySelector<HTMLButtonElement>('.close')!.onclick = back
}
function back() {
  if (view === 'end' || view === 'graphics') return
  if (view === 'pause') {
    resume()
    return
  }
  if (mode === 'pause') pausePanel()
  else panel.close()
}
panel.oncancel = (e) => {
  e.preventDefault()
  back()
}
panel.addEventListener('click', (e) => {
  const r = panel.getBoundingClientRect()
  if (
    e.target === panel &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    back()
})
function buttons(rows: [string, string, string, () => void][]) {
  const choices = document.createElement('div')
  choices.className = 'choices'
  for (const [name, label, id, fn] of rows) {
    const b = document.createElement('button')
    b.className = 'action' + (!choices.children.length ? ' main' : '')
    b.innerHTML = icon(name) + label
    b.id = id
    b.onclick = fn
    choices.append(b)
  }
  panel.append(choices)
  choices.querySelector('button')?.focus({ preventScroll: true })
}
function controls() {
  const touch = matchMedia('(pointer:coarse)').matches
  const rows = touch
    ? [
        ['Move', 'Left stick'],
        ['Aim', 'Swipe'],
        ['Fire', 'Hold crosshair'],
        ['Blink dash', 'Chevrons'],
        ['Jump twice · Hold to hover', 'Up arrows'],
        ['Teh Tarik Overdrive', 'Cup'],
        ['Keris Plasma Arc', 'Bolt'],
      ]
    : [
        ['Move', 'W A S D'],
        ['Aim', 'Mouse'],
        ['Fire plasma', 'Hold left click'],
        ['Blink dash', 'Shift'],
        ['Jump twice · Hold to hover', 'Space'],
        ['Teh Tarik Overdrive', 'Q'],
        ['Keris Plasma Arc', 'E'],
        ['Mute · Fullscreen', 'M  /  F'],
        ['Pause', 'Esc  /  P'],
      ]
  display(
    'controls',
    'Controls',
    `<p>Clear five rooftop waves. Aim for the glowing cores and dodge red plasma.</p>
    ${rows.map(([a, b]) => `<div class="row">${a}<span>${b}</span></div>`).join('')}
    <p>Balas · The arrow points toward incoming plasma. Blink as the ring turns cyan to reflect, refund the Blink and cut 3 seconds off Overdrive’s cooldown.</p>
    <p>Overdrive slows enemies for 4.8 seconds. Keris Arc clears nearby shots and damages every hostile in reach.</p>
    <p>Harimau Zero · Jump the Kipas fan. Keep moving through three Cakar strikes, then hit the lime core for triple damage.</p>`,
  )
}
function settings() {
  const rows = [
    ['music', 'Music'],
    ['sfx', 'Sound effects'],
    ['voice', 'Dialogue'],
    ['sensitivity', 'Aim sensitivity'],
  ] as const
  display(
    'settings',
    'Settings',
    rows
      .map(
        ([id, name]) =>
          `<label class="row">${name}<input id="${id}" type="range" min="0" max="100" value="${prefs[id]}"><output>${prefs[id]}</output></label>`,
      )
      .join('') +
      `<label class="row">Screen shake<input id="shake" type="checkbox" ${prefs.shake ? 'checked' : ''}></label>
   <label class="row">Mute all<input id="muted" type="checkbox" ${prefs.muted ? 'checked' : ''}></label>`,
  )
  for (const [id] of rows) {
    const input = el<HTMLInputElement>(id)
    input.oninput = () => {
      prefs[id] = Number(input.value)
      input.nextElementSibling!.textContent = input.value
      sound.sync()
    }
    if (id === 'sfx') input.onchange = () => sound.play('select')
  }
  for (const id of ['shake', 'muted'] as const) {
    const box = el<HTMLInputElement>(id)
    box.onchange = () => {
      prefs[id] = box.checked
      sound.sync()
      soundIcon()
    }
  }
  buttons([['fast', 'Done', 'done', back]])
}
function home() {
  panel.close()
  setMode('menu')
  game?.startShowcase()
  el('start').focus({ preventScroll: true })
}
function pausePanel() {
  display('pause', 'Paused', '')
  buttons([
    ['play', 'Resume', 'resume', resume],
    ['pad', 'Controls', 'keys', controls],
    ['gear', 'Settings', 'options', settings],
    ['retry', 'Restart', 'restart', start],
    ['home', 'Main Menu', 'home', home],
  ])
}
function pause() {
  if (mode !== 'play') return
  setMode('pause')
  game?.stop()
  pausePanel()
}
function graphicsChanged() {
  if (mode === 'menu' || mode === 'end') return
  setMode('pause')
  if (game?.available) {
    pausePanel()
    return
  }
  display('graphics', 'Restoring skyline', '<p>Combat is paused while your graphics recover. Resume when the rooftop returns, or reload to restart.</p>', false)
  buttons([['retry', 'Reload game', 'reload', () => location.reload()]])
}
function resume() {
  if (!game?.available) {
    graphicsChanged()
    return
  }
  panel.close()
  setMode('play')
  game.resume()
}
function finish(won: boolean, stats: number[]) {
  setMode('end')
  let best = stats[0]
  try {
    best = Math.max(Number(localStorage.getItem('kl-best') || 0), best)
    localStorage.setItem('kl-best', String(best))
  } catch {}
  panel.classList.toggle('won',won)
  display(
    'end',
    won ? 'Skyline saved' : 'Signal lost',
    `<div class="result-art" aria-hidden="true"></div>
    <small class="report-place">ARYA-07 &nbsp; // &nbsp; BUKIT BINTANG</small>
    <div class="result-score"><span>Score</span><b>${String(stats[0]).padStart(6,'0')}</b>
      <small>High score &nbsp; ${String(best).padStart(6,'0')}</small>
    </div>
    <div class="result-stats">${['Wave', 'Kills', 'Best combo', 'Balas']
      .map((label,i)=>`<div>${label}<b>${stats[i+1]}${i===0?' / 5':''}</b></div>`).join('')}</div>`,
    false,
  )
  buttons([
    ['retry', won ? 'Play again' : 'Retry', 'retry', start],
    ['home', 'Main menu', 'home', home],
  ])
}
async function start() {
  if (starting) return
  starting = true
  panel.close()
  const launch = el<HTMLButtonElement>('start')
  launch.disabled = true
  el('launch').textContent = 'Loading KL…'
  el('title').inert = true
  try {
    sound.init()
    const g = await ensureGame()
    g.prepareRound()
    if (!g.available || document.hidden) {
      setMode('pause')
      graphicsChanged()
    } else resume()
  } catch (err) {
    console.error(err)
    game?.stop()
    setMode('menu')
    display(
      'error',
      'Launch failed',
      '<p>Unable to start the arena. Check that WebGL 2 and hardware acceleration are available, then try again.</p>',
    )
  } finally {
    launch.disabled = false
    el('launch').textContent = 'Start Game'
    starting = false
  }
}
function soundIcon() {
  const btn = el('sound')
  btn.innerHTML = icon(prefs.muted ? 'mute' : 'sound')
  btn.title = prefs.muted ? 'Unmute (M)' : 'Mute (M)'
  btn.setAttribute('aria-label', prefs.muted ? 'Unmute audio' : 'Mute audio')
}
function mute() {
  prefs.muted = !prefs.muted
  sound.sync()
  soundIcon()
  if (view === 'settings' && panel.open) el<HTMLInputElement>('muted').checked = prefs.muted
}
async function full() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
}
document.addEventListener('fullscreenchange', () => {
  const isFull = document.fullscreenElement
  el('full').innerHTML = icon(isFull ? 'exit' : 'full')
  el('full').title = isFull ? 'Exit fullscreen (F)' : 'Fullscreen (F)'
})
if (!document.fullscreenEnabled) el('full').style.display = 'none'
el('full').onclick = full
el('start').onclick = start
el('controls').onclick = controls
el('settings').onclick = settings
el('pause').onclick = pause
el('sound').onclick = mute
soundIcon()
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('button')) {
    sound.init()
    sound.play('select')
    return
  }
  if ((mode === 'menu' || studio.tuning.photoMode) && game && !(e.target as HTMLElement).closest('#studio-hud, dialog')) {
    const relic = game.pickRelic(e.clientX, e.clientY)
    if (relic) studio.discoverEgg(relic)
  }
})
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  if (e.code === 'F2') {
    e.preventDefault()
    studio.toggle()
    return
  }
  const inInput =
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement ||
    e.target instanceof HTMLSelectElement
  if (inInput) {
    if (e.code === 'Escape') {
      studio.setOpen(false)
      ;(e.target as HTMLElement).blur()
    }
    return
  }
  if (e.code === 'KeyP' && !panel.open) {
    e.preventDefault()
    studio.setPhotoMode(!studio.tuning.photoMode)
    return
  }
  if (e.code === 'Escape') {
    if (studio.tuning.photoMode) {
      studio.setPhotoMode(false)
      e.preventDefault()
      return
    }
    if (studio.open) {
      studio.setOpen(false)
      e.preventDefault()
      return
    }
  }
  if (e.code === 'KeyM') mute()
  if (e.code === 'KeyF') void full()
  if (e.key.length === 1 && /[a-z]/i.test(e.key)) {
    chantBuffer = (chantBuffer + e.key.toUpperCase()).slice(-10)
    if (chantBuffer.endsWith('OREN')) {
      studio.discoverEgg('jalan-alor-cat')
      chantBuffer = ''
    } else if (chantBuffer.endsWith('WAU')) {
      studio.discoverEgg('saloma-wau')
      chantBuffer = ''
    } else if (chantBuffer.endsWith('TEHTARIK')) {
      studio.discoverEgg('teh-tarik-kurang-manis')
      chantBuffer = ''
    } else if (chantBuffer.endsWith('BALAS')) {
      studio.discoverEgg('balas-master')
      chantBuffer = ''
    } else if (chantBuffer.endsWith('HARIMAU')) {
      studio.discoverEgg('harimau-salute')
      chantBuffer = ''
    }
  }
  if (e.code === 'KeyP' && mode === 'pause' && view === 'pause') {
    e.stopPropagation()
    resume()
  }
  if (e.code === 'Enter' && mode === 'menu' && !panel.open && document.activeElement === document.body)
    void start()
})
