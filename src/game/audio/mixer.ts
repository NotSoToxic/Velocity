import { collisionAudio } from './impacts'
import type { Impact } from '../physics/contact'
import { get } from '../../stores/game'
import { clamp } from '../../config/physics'
function make() {
  const ctx = new AudioContext(),
    master = ctx.createGain(),
    limit = ctx.createDynamicsCompressor()
  master.connect(limit)
  limit.connect(ctx.destination)
  function bus() {
    const g = ctx.createGain()
    g.connect(master)
    return g
  }
  const music = bus(),
    engine = bus(),
    sfx = bus(),
    ambient = bus()
  const impactBus = ctx.createGain()
  impactBus.connect(sfx)
  const collisions = collisionAudio(ctx, impactBus)
  const delay = ctx.createDelay(0.45),
    feedback = ctx.createGain()
  feedback.gain.value = 0
  delay.delayTime.value = 0.141
  engine.connect(delay)
  delay.connect(feedback)
  feedback.connect(engine)
  function voice(dest: AudioNode, wave: OscillatorType = 'sine') {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    gain.gain.value = 0
    osc.type = wave
    osc.connect(gain)
    gain.connect(dest)
    osc.start()
    return (freq: number, v: number) => {
      osc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.028)
      gain.gain.setTargetAtTime(v, ctx.currentTime, 0.05)
    }
  }
  function tone(
    dest: AudioNode,
    freq: number,
    vol: number,
    duration: number,
    end = freq,
    wave: OscillatorType = 'sine',
  ) {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime
    o.frequency.value = freq
    o.type = wave
    o.frequency.exponentialRampToValueAtTime(end, t + duration)
    g.gain.value = 0.0001
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.connect(g)
    g.connect(dest)
    o.start()
    o.stop(t + duration + 0.02)
  }
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  function noise(dest: AudioNode, hz: number) {
    const src = ctx.createBufferSource(),
      g = ctx.createGain(),
      f = ctx.createBiquadFilter()
    src.buffer = buffer
    src.loop = true
    g.gain.value = 0
    f.type = 'bandpass'
    f.frequency.value = hz
    src.connect(f)
    f.connect(g)
    g.connect(dest)
    src.start()
    return (v: number) => g.gain.setTargetAtTime(v, ctx.currentTime, 0.065)
  }
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.connect(engine)
  const low = voice(filter, 'sawtooth'),
    mid = voice(filter, 'triangle'),
    harm = voice(filter, 'sawtooth'),
    turbo = voice(engine),
    wind = noise(ambient, 440),
    boost = noise(sfx, 2100),
    tyre = noise(sfx, 1050),
    squeal = voice(sfx),
    city = noise(ambient, 179)
  const pan = ctx.createStereoPanner()
  pan.connect(engine)
  const rival = voice(pan, 'triangle')
  let gear = 1,
    beat = 0,
    next = 0,
    lastBoost = false
  function update() {
    const { page, race: r, profile: p } = get(),
      d = r?.player,
      live = page === 'drive' && !!d
    const now = ctx.currentTime
    const duck = collisions.update(live ? r.contacts.scrape : 0, live ? r.contacts.side : 0, live ? d.v : 0)
    ;[master, music, engine, sfx, ambient, impactBus].forEach((g, i) =>
      g.gain.setTargetAtTime(p.settings.volumes[i] * (i === 1 || i === 2 ? 1 - 0.56 * duck : 1), now, 0.03),
    )
    if (now > next) {
      next = now + 0.25
      const root = [55, 41.2, 48.99, 36.71][Math.floor(beat / 16) % 4]
      if (beat % 2 === 0) tone(music, root, 0.27, 0.69, root, 'triangle')
      if (beat % 4 === 0) tone(music, 150, 0.36, 0.29, 40)
      if (beat % 4 === 2) tone(music, 252, 0.045, 0.103, 80, 'sawtooth')
      const note = root * [4, 6, 8, 6, 5, 6, 8, 12][beat % 8]
      tone(music, note, 0.062, 0.72, note, 'triangle')
      beat++
    }
    city(0.041)
    wind(live ? Math.abs(d.v) * 0.003 : 0)
    const rpm = live ? d.rpm : 0,
      f = rpm / 60,
      vol = live ? (d.shift > 0 ? 0.07 : 0.185) : 0,
      slip = live ? Math.abs(d.slip) : 0
    filter.frequency.setTargetAtTime(320 + f * 8, now, 0.045)
    low(f * 0.9, vol)
    mid(f * 2.02, vol * 0.7)
    harm(f * 3.05, vol * 0.21)
    turbo(650 + f * 9, vol * f * 0.0005)
    const nitro = live ? d.boost : 0
    boost(nitro * 0.39)
    tyre(slip * 0.91)
    squeal(895 + slip * 311, slip * 0.077)
    if (nitro > 0.5 && !lastBoost) tone(sfx, 155, 0.18, 0.485, 1301, 'triangle')
    lastBoost = nitro > 0.5
    if (live && gear !== d.gear) {
      tone(engine, 97, 0.42, 0.113, 36, 'triangle')
      gear = d.gear
    }
    const near = live
      ? r.all
          .slice(1)
          .filter((o) => !o.finish)
          .sort((a, b) => Math.abs(a.s - d.s) - Math.abs(b.s - d.s))[0]
      : null
    if (near && d && r) {
      const distance = Math.abs(r.road.delta(near.s, d.s))
      pan.pan.setTargetAtTime(clamp((near.x - d.x) * 0.21, -1, 1), now, 0.08)
      rival(near.rpm / 33, 0.132 * clamp(1 - distance / 46, 0, 1))
    } else rival(0, 0)
    feedback.gain.setTargetAtTime(live && r.road.inTunnel(d.s) ? 0.42 : 0, now, 0.18)
  }
  update()
  function cue(type: string, value = 0) {
    if (type === 'beep') tone(sfx, value ? 532 : 1064, 0.32, 0.32)
    if (type === 'gate') tone(sfx, 810, 0.08, 0.23, 1210)
    if (type === 'button') tone(sfx, 620, 0.105, 0.105, 285, 'triangle')
  }
  return { ctx, update, cue, collisions }
}
let audioState: ReturnType<typeof make> | undefined
export const audio = {
  preview(kind: Impact['kind']) {
    audioState?.collisions.hit({
      kind,
      intensity: 0.65,
      side: kind === 'rail' ? 0.68 : 0,
      speed: 33,
      closing: 9,
      front: 1,
      s: 0,
      x: 0,
      time: 0,
      tunnel: false,
    })
  },
  hit(c: Impact) {
    audioState?.collisions.hit(c)
  },
  start() {
    try {
      audioState ??= make()
      if (audioState.ctx.state === 'suspended') void audioState.ctx.resume()
    } catch {}
  },
  update() {
    audioState?.update()
  },
  cue(type: string, n = 0) {
    audioState?.cue(type, n)
  },
}
