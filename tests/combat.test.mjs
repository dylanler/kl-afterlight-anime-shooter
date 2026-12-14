import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Box3 } from 'three'
import {
  BufferedAction, bearing, counterWindow, impact, coverTime, exposedCore,
  overdriveSpeed, playerTime, tigerAttack, tigerWindup, warning,
} from '../src/combat.ts'

const feet = new Vector3()
const incoming = new Vector3(0, 0, -10)

test('the counter stays at 310ms through Overdrive and handles slowdowns expiring mid-flight', () => {
  assert.equal(playerTime(0.31, 0, 0), counterWindow)
  assert.ok(playerTime(0.31, 4.8, 0) > warning)
  assert.ok(playerTime(0.311 * overdriveSpeed, 4.8, 0) > counterWindow)
  assert.ok(playerTime(0.309 * overdriveSpeed, 4.8, 0) < counterWindow)
  assert.ok(Math.abs(playerTime(0.124, 0.1, 0) - 0.2) < 1e-6)
  assert.ok(Math.abs(playerTime(0.158, 0.1, 0.2) - 0.3) < 1e-6)
})

test('bolt bearings follow the camera and point down for a rear threat', () => {
  const player = new Vector3(1, 0, 3)
  assert.equal(bearing(new Vector3(1, 2, 1), player, 0), 0)
  assert.equal(bearing(new Vector3(3, 2, 3), player, 0), Math.PI / 2)
  assert.equal(bearing(new Vector3(1, 2, 5), player, 0), Math.PI)
  assert.equal(bearing(new Vector3(-1, 1, 3), player, Math.PI / 2), 0)
})

test('a bolt enters warning then Balas then contact at the front edge of the player', () => {
  const bolt = new Vector3(0, 1, 7)
  const time = impact(bolt, incoming, feet)
  assert.ok(time > counterWindow && time <= warning)
  bolt.addScaledVector(incoming, 0.4)
  assert.ok(impact(bolt, incoming, feet) < counterWindow)
  bolt.addScaledVector(incoming, 0.25)
  assert.equal(impact(bolt, incoming, feet), 0)
})

test('misses, retreating bolts and shots under a jump do not trigger Balas', () => {
  for (const bolt of [new Vector3(0.53, 1, 2), new Vector3(0, 1, -2), new Vector3(0, 3, 2)]) {
    assert.equal(impact(bolt, incoming, feet), Infinity)
  }
  assert.equal(impact(new Vector3(0, 1, 2), incoming, new Vector3(0, 2, 0)), Infinity)
})

test('a steep shot can enter the horizontal cylinder before hitting the top', () => {
  const time = impact(new Vector3(0, 3, 0.2), new Vector3(0, -10, 0), feet)
  assert.ok(Math.abs(time - 0.077) < 1e-6)
  assert.equal(impact(new Vector3(0, 8, 1), new Vector3(0, -1, -10), feet), Infinity)
})

test('cover occludes the counter window only in front of the player', () => {
  const boxes = [new Box3(new Vector3(-2, 0, 2), new Vector3(2, 1.55, 3))]
  const p = new Vector3(0, 1, 4)
  assert.ok(coverTime(p, incoming, boxes) < impact(p, incoming, feet))
  p.y = 2
  assert.equal(coverTime(p, incoming, boxes), Infinity)
  p.set(0, 1, 1)
  assert.equal(coverTime(p, incoming, boxes), Infinity)
})

test('a buffered press fires once, expires and clears on pause', () => {
  const input = new BufferedAction()
  assert.equal(input.take(true, false, 0), false)
  assert.equal(input.take(false, true, 0.1), true)
  assert.equal(input.take(false, true, 0.01), false)
  input.take(true, false, 0)
  assert.equal(input.take(false, true, 0.15), false)
  input.take(true, false, 0)
  input.clear()
  assert.equal(input.take(false, true, 0), false)
})

test('Harimau alternates fan and triple strike, then opens a punish window', () => {
  for (const enraged of [false, true]) {
    const cycle = [0, 1, 2, 3, 4].map(beat => tigerAttack(beat, enraged))
    assert.deepEqual(cycle.map(a => a.name), ['KIPAS', 'CAKAR', 'CAKAR', 'CAKAR', 'KIPAS'])
    assert.ok(cycle[3].cooldown > 2)
    assert.equal(exposedCore(0, 1.35), false)
    assert.equal(exposedCore(1, cycle[0].cooldown), false)
    assert.equal(exposedCore(4, cycle[3].cooldown), true)
    assert.equal(exposedCore(4, tigerWindup), false)
    assert.deepEqual(cycle[0], cycle[4])
    assert.ok(cycle[0].wings > cycle[1].wings)
  }
  assert.ok(tigerAttack(1, true).cooldown < tigerAttack(1, false).cooldown)
  assert.ok(tigerAttack(1, true).wings > tigerAttack(1, false).wings)
})
