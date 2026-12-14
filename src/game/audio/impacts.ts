import type { Impact } from '../physics/contact'
import { clamp } from '../../config/physics'

// A bank of damped resonators excited by short noise bursts. Each material
// has a different spectrum, duration and sequence of secondary contacts.
export type Sound = 'rail' | 'body' | 'scrape'
const TAU = Math.PI * 2
export function synthesize(kind: Sound, hard: boolean, sampleRate: number, seed: number) {
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
  const rub = kind === 'scrape',
    metal = kind === 'rail'
  const length = Math.floor(sampleRate * (rub ? 2.4 : hard ? 1.08 : 0.55))
  const pcm = new Float32Array(length)
  function ring(f: number, width: number) {
    const decay = Math.exp((-Math.PI * width) / sampleRate),
      pole = 2 * decay * Math.cos((TAU * f) / sampleRate)
    let a = 0,
      b = 0
    return (n: number) => {
      const q = n * (1 - decay) + pole * a - decay * decay * b
      b = a
      a = q
      return a - b
    }
  }
  const low = ring(metal ? 185 : 132, 124),
    mid = ring(metal ? 687 : 351, 315),
    high = ring(metal ? 3500 : 1740, 1300)
  const squeak = ring(metal ? 1832 : 1087, 83)
  const modes = (metal ? [358, 781, 1197, 2311, 3506] : [104, 224, 389, 526, 1029]).map((hz) => [
    TAU * hz * (0.944 + rand() * 0.12),
    rand() * TAU,
  ])
  const bursts = Array.from({ length: hard ? 27 : 9 }, (_, i) => ({
    start: i === 0 ? 0 : 0.006 + rand() ** 2 * (hard ? 0.42 : 0.17),
    dur: 0.004 + rand() * 0.024,
    amp: 0.17 + rand() * 0.83,
    phase: rand() * TAU,
    freq: TAU * (650 + rand() * 4750),
  }))
  let phase = 0,
    texture = 0,
    pressure = 0,
    peak = 0
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate,
      n = rand() * 2 - 1,
      l = low(n),
      m = mid(n),
      h = high(n),
      q = squeak(n)
    let value = 0
    if (rub) {
      if (i % Math.floor(sampleRate * 0.007) === 0) texture = rand() ** 1.8
      pressure += 0.009 * (texture - pressure)
      const rasp = 0.35 + 0.18 * Math.sin(TAU * t * 9.17) + 0.16 * Math.sin(TAU * t * 17.08) + pressure
      const fade = clamp(Math.min(i, length - 1 - i) / 125, 0, 1)
      value =
        fade *
        rasp *
        (l * 4.5 + m * 2 + h * 0.64 + q * 1.88 + Math.sin(4850 * t + Math.sin(18 * t) * 19) * 0.046)
    } else {
      // Very short attack, heavy sub transient and rattling, detuned metal.
      const age = t * (hard ? 1 : 1.75)
      phase += (TAU * ((hard ? 46 : 78) + (metal ? 95 : 144) * Math.exp(-age * 59))) / sampleRate
      const thud = Math.sin(phase) * Math.exp(-age * 14) * (hard ? 0.93 : 0.56)
      const crunch = (l * 8 + m * 3) * Math.exp(-age * 12) + (h * 1.19 + n * 0.27) * Math.exp(-age * 50)
      let resonance = 0
      for (let j = 0; j < modes.length; j++) {
        const [hz, off] = modes[j]
        resonance +=
          Math.sin(hz * t + off) *
          Math.exp(-age * ((metal ? 4.96 : 9.65) + j * 2.25)) *
          (metal ? 0.145 : 0.139)
      }
      let debris = 0
      for (const b of bursts) {
        const a = t - b.start
        if (a >= 0 && a < b.dur * 5)
          debris +=
            b.amp * Math.exp(-a / b.dur) * (h * 1.21 + n * 0.1 + 0.113 * Math.sin(a * b.freq + b.phase))
      }
      value = (thud + crunch + resonance + debris * (hard ? 0.89 : 0.49)) * Math.min(1, 1500 * t)
    }
    pcm[i] = Math.tanh(value * 1.39)
    peak = Math.max(peak, Math.abs(pcm[i]))
  }
  for (let i = 0; i < length; i++) pcm[i] *= 0.94 / Math.max(0.01, peak)
  return pcm
}
export function collisionAudio(ctx: AudioContext, out: AudioNode) {
  const samples = new Map<string, AudioBuffer>()
  function bank(kind: Sound, hard = false) {
    const id = kind + hard
    if (!samples.has(id)) {
      const raw = synthesize(kind, hard, ctx.sampleRate, Math.random() * 2 ** 32)
      const buffer = ctx.createBuffer(1, raw.length, ctx.sampleRate)
      buffer.getChannelData(0).set(raw)
      samples.set(id, buffer)
    }
    return samples.get(id)!
  }
  const rub = ctx.createBufferSource(),
    level = ctx.createGain(),
    pan = ctx.createStereoPanner(),
    filter = ctx.createBiquadFilter()
  rub.buffer = bank('scrape')
  rub.loop = true
  level.gain.value = 0
  rub.connect(filter)
  filter.connect(level)
  level.connect(pan)
  pan.connect(out)
  rub.start()
  const echo = ctx.createDelay(0.32),
    feedback = ctx.createGain(),
    wall = ctx.createBiquadFilter()
  echo.delayTime.value = 0.094
  feedback.gain.value = 0.33
  wall.frequency.value = 3110
  echo.connect(wall)
  wall.connect(feedback)
  feedback.connect(out)
  feedback.connect(echo)
  let until = 0,
    depth = 0
  const prepare = () => {
    for (const kind of ['body', 'rail'] as const) for (const heavy of [false, true]) bank(kind, heavy)
  }
  if (typeof window.requestIdleCallback === 'function')
    window.requestIdleCallback(prepare, { timeout: 800 })
  else setTimeout(prepare, 0)
  function hit(c: Impact) {
    const now = ctx.currentTime,
      k = c.intensity
    const src = ctx.createBufferSource(),
      gain = ctx.createGain(),
      spatial = ctx.createStereoPanner(),
      f = ctx.createBiquadFilter()
    src.buffer = bank(c.kind, k > 0.42)
    src.playbackRate.value = 1.15 - 0.26 * k + (Math.random() - 0.5) * 0.162
    spatial.pan.value = c.side * 0.73
    f.frequency.value = 2600 + 8700 * k
    gain.gain.value = 0.12 + k * 1.18
    src.connect(f)
    f.connect(gain)
    gain.connect(spatial)
    spatial.connect(out)
    if (c.tunnel) spatial.connect(echo)
    src.start(now)
    src.onended = () => {
      src.disconnect()
      gain.disconnect()
      spatial.disconnect()
      f.disconnect()
    }
    depth = k
    until = now + 0.14 + k * 0.23
  }
  function update(gain: number, side: number, v: number) {
    const now = ctx.currentTime
    level.gain.setTargetAtTime(0.46 * gain, now, gain ? 0.025 : 0.047)
    filter.frequency.setTargetAtTime(1000 + Math.abs(v) * 88, now, 0.038)
    rub.playbackRate.setTargetAtTime(0.6 + Math.abs(v) * 0.012, now, 0.07)
    pan.pan.setTargetAtTime(side * 0.82, now, 0.032)
    return clamp((until - now) * 4, 0, 1) * depth
  }
  return { hit, update }
}
