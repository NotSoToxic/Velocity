import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Race } from '../src/game/engine/Race'
import { input } from '../src/game/physics/drive'
import { synthesize } from '../src/game/audio/impacts'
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
for (const side of [-1, 1])
  test('Rail contact, sliding and release on side ' + side, () => {
    const r = new Race(config),
      p = r.player
    r.countdown = 0
    p.v = 44
    let first = 0,
      maxRub = 0
    r.contacts.emit = (hit) => {
      if (!first) first = hit.time
      assert.equal(hit.kind, 'rail')
      assert.equal(hit.side, side)
      assert.ok(hit.intensity > 0 && hit.intensity <= 1)
    }
    for (let i = 0; i < 3 / dt; i++) {
      r.tick({ ...input(), gas: 1, steer: side })
      maxRub = Math.max(maxRub, r.contacts.scrape)
    }
    assert.ok(first > 0)
    assert.ok(r.contacts.history.length <= 6)
    assert.ok(maxRub > 0.28)
    assert.ok(Math.abs(p.x) < r.road.width)
    for (let i = 0; i < 0.9 / dt; i++) r.tick({ ...input(), gas: 1, steer: -side })
    assert.ok(r.contacts.scrape < 0.02)
    r.recover()
    assert.equal(r.contacts.last, null)
    r.dispose()
  })
test('Rapier front contact triggers one body impact, stronger at higher closing speed', () => {
  const strength = (v: number) => {
    const r = new Race({ ...config, mode: 0 })
    r.countdown = 0
    const d = r.all[1]
    d.x = r.player.x
    d.s = 4.6
    r.player.v = v
    for (let j = 0; j < 15; j++) r.tick(input())
    const hit = r.contacts.last
    assert.equal(hit?.kind, 'body')
    assert.ok(hit.front > 0.95)
    assert.equal(r.contacts.history.length, 1)
    r.dispose()
    return hit.intensity
  }
  assert.ok(strength(32) > strength(7))
})
test('Impact and friction samples have signal, headroom and finite values', () => {
  for (const kind of ['body', 'rail', 'scrape'] as const)
    for (const heavy of [true, false]) {
      const wave = synthesize(kind, heavy, 44100, 987)
      assert.ok(wave.every((n) => Number.isFinite(n) && Math.abs(n) < 0.96))
      assert.ok(wave.some((n) => Math.abs(n) > 0.45))
      assert.ok(Math.abs(wave.at(-1)!) < 0.02)
    }
})
