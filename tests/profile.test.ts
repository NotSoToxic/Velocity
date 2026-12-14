import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { ai } from '../src/game/engine/ai'
import { dt } from '../src/config/physics'
await R.init()
test('Career events update profile, rewards post once, restart resets race state', async () => {
  Object.defineProperty(globalThis, 'matchMedia', { value: () => ({ matches: false }) })
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: (k: string) => data.get(k), setItem: (k: string, v: string) => data.set(k, v) },
  })
  const { get, setup, start, finish, go } = await import('../src/stores/game')
  const { storage } = await import('../src/services/storage')
  setup(5, 0)
  start()
  const race = get().race!,
    startCredits = get().profile.credits
  for (let i = 0; i < 300 / dt && !race.done; i++) race.tick(ai(race.player, race.all, race.road, 2, false))
  assert.equal(race.player.laps.length, 3)
  assert.equal(race.player.next, 37)
  finish(race)
  finish(race)
  const { report, profile } = get()
  assert.ok(report)
  assert.equal(profile.history.length, 1)
  assert.equal(profile.credits, startCredits + report.earned)
  assert.equal(storage.read().credits, profile.credits)
  assert.ok(report.place <= 3)
  assert.equal(profile.career, 1)
  start(true)
  assert.equal(get().race?.player.next, 1)
  assert.equal(get().race?.player.v, 0)
  assert.equal(get().race?.contacts.history.length, 0)
  go('home')
  assert.equal(get().race, null)
})
