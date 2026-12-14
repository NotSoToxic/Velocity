import { test } from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Race, sample } from '../src/game/engine/Race'
import { input } from '../src/game/physics/drive'
import { ai } from '../src/game/engine/ai'
import { dt } from '../src/config/physics'
await R.init()
const config = {
  mode: 1,
  car: 0,
  track: 0,
  mods: [],
  weather: 'Sunset',
  level: 0,
  name: 'Driver',
  assist: 0.84,
  event: 0,
}
test('Fixed step matches at 30 and 60 Hz', () => {
  const a = new Race(config),
    b = new Race(config)
  for (const r of [a, b]) {
    const rate = r === a ? 30 : 60
    for (let i = 0; i < rate * 16; i++) r.advance(1 / rate, { ...input(), gas: 1, boost: i / rate > 8 })
  }
  assert.ok(Math.abs(a.player.s - b.player.s) < 2)
  assert.ok(a.player.tank < 1)
  a.dispose()
  b.dispose()
})
for (const mode of [1, 3, 5])
  test('Finish and replay mode ' + mode, () => {
    const r = new Race({ ...config, mode })
    for (let i = 0; i < 240 / dt && !r.done; i++) r.tick(ai(r.player, r.all, r.road, 1, false))
    assert.equal(r.player.laps.length, mode === 1 ? 1 : mode === 3 ? 2 : 3)
    assert.equal(r.player.sectors.length, 3 * r.laps)
    const mid = sample(r.bestTape, 10)
    assert.ok(mid && mid[0] > 120)
    assert.ok(sample(r.replay, r.time - 1))
    r.dispose()
  })
test('No lap farming while reversing and crossing the start line twice', () => {
  const r = new Race(config)
  for (let i = 0; i < 18 / dt; i++)
    r.tick({ ...input(), gas: i > 11 / dt ? 1 : 0, brake: i <= 11 / dt ? 1 : 0 })
  assert.ok(r.player.s > 0)
  assert.equal(r.player.laps.length, 0)
  r.dispose()
})
test('Independent mobile pointers, simultaneous nitro, release and steering', async () => {
  Object.defineProperty(globalThis, 'matchMedia', { value: () => ({ matches: true }) })
  const { touch, controls } = await import('../src/game/controls')
  touch.set(1, 'KeyD')
  touch.set(2, 'KeyW')
  touch.set(3, 'ShiftLeft')
  assert.deepEqual(controls(), { gas: 1, brake: 0, hand: false, steer: 1, boost: true })
  touch.delete(2)
  touch.set(3, 'Space')
  assert.deepEqual(controls(), { gas: 0, brake: 0, hand: true, steer: 1, boost: false })
  touch.clear()
  assert.deepEqual(controls(), input())
})
test('Traffic grows with distance, Free Roam has no finish', () => {
  for (const mode of [2, 4]) {
    const r = new Race({ ...config, mode })
    for (let i = 0; i < 28 / dt && !r.done; i++) r.tick({ ...input(), gas: 1 })
    if (mode === 2) {
      assert.equal(r.done, false)
      assert.ok(r.road.spur(300) > 0)
    } else assert.ok(r.done || r.all.length > 18)
    r.dispose()
  }
})
