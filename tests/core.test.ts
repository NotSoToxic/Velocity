import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Race } from '../src/game/engine/Race'
import { input } from '../src/game/physics/drive'
import { ai } from '../src/game/engine/ai'
import { gates } from '../src/config/physics'
await R.init()
const opts = {
  mode: 0,
  car: 0,
  track: 0,
  mods: [],
  weather: 'Sunset',
  level: 1,
  name: 'Me',
  assist: 0.92,
  event: 0,
}
for (let track = 0; track < 3; track++) {
  test('Three lap race on ' + track, () => {
    const r = new Race({ ...opts, track }),
      p = r.player
    for (let i = 0; i < 120 * 360 && !r.done; i++) {
      r.tick(ai(p, r.all, r.road, 1, false))
      assert.ok(Math.abs(p.x) < r.road.width)
    }
    assert.equal(p.next, 3 * gates + 1)
    assert.equal(p.laps.length, 3)
    assert.ok(r.done)
    assert.ok(r.all.every((d) => d.next > gates * 2))
    assert.ok(r.bestTape.length > 200)
    r.dispose()
  })
}
test('Hands on drive, drift, brake, reverse, wall constraint and recovery', () => {
  const r = new Race({ ...opts, mode: 1 }),
    p = r.player
  function go(time: number, controls: Partial<ReturnType<typeof input>>) {
    for (let i = 0; i < time * 120; i++) r.tick({ ...input(), ...controls })
  }
  go(6, { gas: 1 })
  assert.ok(p.v > 20)
  go(0.7, { gas: 1, steer: 1, hand: true })
  assert.ok(r.score > 0)
  go(4, { gas: 1, steer: 1 })
  assert.ok(r.damage > 0)
  assert.ok(p.x < r.road.width)
  go(8, { brake: 1 })
  assert.ok(p.v < 0)
  r.recover()
  assert.equal(p.v, 0)
  assert.equal(p.x, 0)
  r.dispose()
})
