import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'

// Exercise the actual playback queues with a controllable Web Audio clock.
async function setup(name, failScore = false) {
  const plays = []
  let tick, ctx
  const gain = { setTargetAtTime() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} }
  class Context {
    currentTime = 0
    state = 'running'
    sampleRate = 44100
    constructor() { ctx = this }
    resume() { this.state = 'running' }
    suspend() { this.state = 'suspended' }
    createDynamicsCompressor() { return { connect() {} } }
    createGain() {
      return {
        gain: { ...gain, setTargetAtTime(value) { this.value = value } },
        connect(bus) { this.bus = bus },
      }
    }
    createBuffer() { return { getChannelData: () => [] } }
    decodeAudioData(url) { return { url, duration: 10 } }
    createBiquadFilter() { return { frequency: gain, connect() {} } }
    createOscillator() { return { ...this.createBufferSource(), frequency: gain } }
    createBufferSource() {
      return {
        context: this,
        connect(bus) { this.bus = bus },
        start(time, offset) {
          this.offset = offset
          plays.push(this)
        },
        stop(time) {
          if (time === undefined) this.stopped = true
        },
      }
    }
  }
  globalThis.window = { AudioContext: Context, setInterval(fn) { tick = fn } }
  globalThis.AudioContext = Context
  globalThis.document = new EventTarget()
  globalThis.fetch = async url => {
    await setImmediate()
    return { ok: !failScore || url !== '/score.mp3', arrayBuffer: () => url }
  }
  const { sound, prefs } = await import('../src/audio.ts?' + name)
  sound.init()
  sound.round()
  sound.combat(true)
  return { sound, prefs, plays, ctx, tick }
}

test('the score loops, voices serialize once per round, and pause preserves offsets', async () => {
  const { sound, ctx, plays, tick } = await setup('lifecycle')
  await setImmediate()
  tick()
  const score = plays.find(p => p.loop)
  const intro = plays.find(p => !p.loop)
  assert.equal(plays.length, 2)
  assert.equal(score.buffer.url, '/score.mp3')
  assert.equal(intro.buffer.url, '/intro.mp3')
  sound.payoff()
  sound.payoff()
  assert.equal(plays.length, 2)
  ctx.currentTime = 0.72
  sound.combat(false)
  assert.ok(plays.every(p => p.stopped))
  ctx.currentTime = 20
  sound.combat(true)
  assert.deepEqual(plays.slice(2).map(p => p.offset), [0.72, 0.72])
  intro.onended() // old source cannot consume the new voice
  assert.equal(plays.length, 4)
  plays.findLast(p => !p.loop).onended()
  assert.equal(plays[4].buffer.url, '/payoff.mp3')
  plays[4].onended()
  sound.payoff()
  assert.equal(plays.length, 5)
  sound.combat(false)
  sound.round()
  sound.combat(true)
  assert.equal(plays.length, 7)
  assert.ok(plays.slice(5).every(p => p.offset === 0))
})

test('hidden tab, pause and mute prevent late loads from starting voices', async () => {
  const { sound, prefs, plays } = await setup('quiet')
  document.hidden = true
  document.dispatchEvent(new Event('visibilitychange'))
  sound.combat(false)
  await setImmediate()
  assert.equal(plays.length, 0)
  prefs.muted = true
  document.hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  sound.combat(true)
  sound.payoff()
  assert.equal(plays.length, 0)
  prefs.muted = false
  sound.sync()
  assert.equal(plays.length, 1)
  assert.ok(plays[0].loop)
  prefs.muted = true
  sound.sync()
  assert.ok(plays[0].stopped)
})

test('dialogue defaults below the previous gain on a separate bus from gunfire', async () => {
  const { sound, prefs, plays } = await setup('dialogue')
  await setImmediate()
  const intro = plays.find(p => !p.loop)
  assert.equal(intro.bus.gain.value, 0.38)
  sound.play('shot')
  const gunfire = plays.find(p => p.frequency).bus.bus
  assert.notEqual(intro.bus, gunfire)
  prefs.sfx = 0
  sound.sync()
  assert.equal(gunfire.gain.value, 0)
  assert.equal(intro.bus.gain.value, 0.38)
  intro.onended()
  sound.payoff()
  const cheer = plays.at(-1)
  assert.equal(cheer.buffer.url, '/payoff.mp3')
  assert.equal(cheer.bus, intro.bus)
  prefs.voice = 0
  sound.sync()
  assert.ok(cheer.stopped)
  assert.equal(cheer.bus.gain.value, 0)
})

test('procedural score waits for a failed load', async () => {
  const { plays, tick } = await setup('fallback', true)
  tick()
  assert.equal(plays.length, 0)
  await setImmediate()
  tick()
  assert.ok(plays.some(p => p.frequency))
  assert.ok(plays.every(p => !p.loop))
})
