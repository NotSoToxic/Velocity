import { Contacts } from '../physics/contact'
import R from '@dimforge/rapier3d-compat'
import { Driver, drive, input, type Input } from '../physics/drive'
import { Road } from '../tracks/Road'
import { dt, clamp, gates, wrap } from '../../config/physics'
import { ai } from './ai'
export type Options = {
  mode: number
  track: number
  weather: string
  level: number
  car: number
  mods: number[]
  name: string
  assist: number
  event: number
}
export type Frame = [number, number, number, number, number]
export type Tape = { time: number; cars: Frame[] }[]
export function sample(tape: Tape, time: number, i = 0) {
  if (!tape.length || time > tape[tape.length - 1].time) return
  let l = 0,
    h = tape.length - 1
  while (h - l > 1) {
    const m = (h + l) >> 1
    if (tape[m].time < time) l = m
    else h = m
  }
  const a = tape[l],
    b = tape[h],
    f = clamp((time - a.time) / (b.time - a.time || 1), 0, 1)
  return a.cars[i]?.map((n, j) => n + ((b.cars[i]?.[j] ?? n) - n) * f) as Frame | undefined
}
export class Race {
  contacts = new Contacts()
  road
  world
  all: Driver[] = []
  player
  time = 0
  countdown = 3
  done = false
  laps
  traffic
  elapsed = 0
  score = 0
  combo = 1
  comboTime = 0
  drift = 0
  bestChain = 0
  overtakes = 0
  misses = 0
  trap = 0
  clean = 0
  damage = 0
  message = ''
  until = 0
  replay: Tape = []
  ghost: Tape = []
  recording: Tape = []
  bestTape: Tape = []
  liveRank = 6
  accumulator = 0
  event: (type: string, value?: number) => void = () => {}
  prevCount = 4
  split = 0
  splitUntil = 0
  peak = 0
  hidden = false
  constructor(public config: Options) {
    const { track, mode, car, name, mods } = config
    this.road = new Road(track, mode === 2, mode === 4)
    this.world = new R.World({ x: 0, y: 0, z: 0 })
    this.world.timestep = dt
    this.traffic = mode === 2 || mode === 4
    this.laps = mode === 0 || mode === 5 ? 3 : mode === 3 ? 2 : mode === 1 ? 1 : Infinity
    if (this.traffic) this.countdown = 0
    this.player = new Driver(this.world, 0, car, name, 0, this.laps === 3 ? -2 : 0, mods)
    this.all.push(this.player)
    if (this.laps === 3) {
      for (let j = 1; j <= 5; j++)
        this.all.push(
          new Driver(
            this.world,
            j,
            (car + j) % 6,
            ['M. Cruz', 'R. Sato', 'A. Vale', 'K. Park', 'J. Novak'][j - 1],
            j * 4.6,
            j % 2 ? 2 : -2,
          ),
        )
    }
    if (this.traffic) for (let n = 0; n < (mode === 4 ? 17 : 10); n++) this.addTraffic()
    for (const d of this.all) d.lights = ['Night', 'Rain', 'Fog', 'Sunset'].includes(config.weather)
  }
  addTraffic() {
    const i = this.all.length,
      w = this.road.width
    const pos = i <= 17 ? i * 92 : this.player.s + 260 + i * 13
    const d = new Driver(this.world, i, i % 6, 'Traffic', pos, ((((i * 7) % 5) - 2) * (w - 2.5)) / 2)
    d.v = 17 + (i % 5)
    this.all.push(d)
  }
  get order() {
    return [...this.all].sort((a, b) =>
      a.finish && b.finish ? a.finish - b.finish : a.finish ? -1 : b.finish ? 1 : b.s - a.s,
    )
  }
  get light() {
    return this.config.weather === 'Sunset'
      ? Math.min(1, this.time / 225)
      : this.config.weather === 'Night'
        ? 1
        : 0
  }
  notify(msg: string, t = 1.6) {
    this.message = msg
    this.until = this.time + t
  }
  recover() {
    const d = this.player
    let lane = 0
    for (const x of [0, -3, 3, 5.9, -5.9])
      if (
        !this.all.slice(1).some((o) => Math.abs(this.road.delta(o.s, d.s)) < 6 && Math.abs(o.x - x) < 2.2)
      ) {
        lane = x
        break
      }
    d.reset()
    this.contacts.clear()
    d.x = lane
    this.combo = 1
    this.comboTime = 0
    this.notify('Back on track')
  }
  advance(delta: number, control: Input) {
    this.accumulator += Math.min(delta, 0.25)
    while (this.accumulator >= dt && !this.done) {
      this.tick(control)
      this.accumulator -= dt
    }
  }
  tick(c: Input) {
    if (this.done) return
    if (this.countdown > 0) {
      const n = Math.ceil(this.countdown)
      if (n < this.prevCount) {
        this.event('beep', n)
        this.prevCount = n
      }
      this.countdown -= dt
      if (this.countdown <= 0) {
        this.event('beep', 0)
        this.notify('GO!', 0.82)
      }
      return
    }
    this.time += dt
    const { road, player: p, config: cfg } = this,
      L = road.length
    const wet = cfg.weather === 'Rain' || cfg.track === 1
    const prev = p.s
    if (cfg.mode === 4 && this.all.length < Math.min(40, 18 + Math.floor(this.peak / 500)))
      this.addTraffic()
    // Simulate on the unrolled surface, re-basing around the player for lap seams.
    const speeds: number[] = []
    for (const d of this.all) {
      if (d.finish) {
        if (d.body.isEnabled()) d.body.setEnabled(false)
        continue
      }
      const ctrl = d.n === 0 ? c : ai(d, this.all, road, cfg.level, this.traffic)
      const localS = road.delta(d.s, prev)
      d.body.setTranslation({ x: d.x, y: 0, z: localS }, true)
      speeds[d.n] = drive(d, ctrl, road, wet, d.n ? 0.93 : cfg.assist)
    }
    this.world.step()
    for (const d of this.all) {
      if (d.finish) continue
      const body = d.body,
        vel = body.linvel(),
        position = body.translation()
      const dx = vel.x - d.vx,
        dz = vel.z - speeds[d.n],
        initialSpeed = d.v
      d.s += position.z - road.delta(d.s, prev)
      d.x = position.x
      d.vx = vel.x
      d.v = clamp(d.v + vel.z - speeds[d.n], -12, 100)
      const limit = road.width - 1.09,
        left = -limit - road.spur(d.s)
      const wall = d.x > limit ? 1 : d.x < left ? -1 : 0
      let strike = 0
      if (wall) {
        strike = Math.max(0, wall * d.vx) * 0.78 + Math.max(0, wall * d.yaw * d.v) * 0.49
        d.x = clamp(d.x, left, limit)
        d.v *= Math.max(0.64, 1 - 0.027 * strike)
        d.vx = -wall * Math.min(4, Math.abs(d.vx) * 0.32)
        d.yaw = -wall * 0.062 * Math.sign(d.v)
        d.slide = 0
      }
      if (!d.n) {
        const hit = this.contacts.update(this.time, d, road, wall, strike, dx, dz, initialSpeed)
        if (hit) {
          this.damage++
          this.clean = -1.25
          if (hit.closing > 3) {
            this.comboTime = 0
            this.combo = 1
            this.drift = 0
          }
          if (cfg.mode === 4 && hit.kind === 'body' && hit.closing > 6.5) {
            this.done = true
            this.notify('Traffic collision')
          }
        }
      }
      if (!this.traffic && d.s >= (L * d.next) / gates) {
        if (!d.n) {
          d.tank = Math.min(1, d.tank + 0.055)
          if (d.next % 4 === 0) {
            const last = d.sectors.at(-1) ?? 0
            this.split = this.time - last
            this.splitUntil = this.time + 3
            d.sectors.push(this.time)
            this.notify(
              'Sector ' +
                (1 + Math.floor(((d.next - 1) % gates) / 4)) +
                '  ·  ' +
                this.split.toFixed(2) +
                ' s',
            )
          } else this.notify('Checkpoint ' + (((d.next - 1) % gates) + 1) + ' / ' + gates, 1)
          this.event('gate')
        }
        if (d.next % gates === 0) {
          const lap = this.time - d.lapStart
          if (!d.n) {
            this.recording.push({ time: lap, cars: [[L, d.x, d.yaw, d.v, d.steer]] })
            if (lap < Math.min(...d.laps)) this.bestTape = this.recording
            this.recording = []
          }
          d.laps.push(lap)
          d.lapStart = this.time
          if (d.laps.length >= this.laps) {
            d.finish = this.time
            if (!d.n) this.done = true
          } else if (!d.n) this.notify('Lap ' + (d.laps.length + 1) + ' / ' + this.laps)
        }
        d.next++
      }
      if (d.n) {
        const diff = road.delta(p.s, d.s)
        if (d.wasBehind && diff >= 0 && diff < 2 && p.v > 15 && this.clean > 0) {
          const close = Math.abs(p.x - d.x) < 3.35
          if (close) this.misses++
          this.overtakes++
          p.tank = Math.min(1, p.tank + (close ? 0.19 : 0.09))
          this.notify(close ? 'Near miss  +250' : 'Clean pass  +100', 1.15)
        }
        d.wasBehind = diff < 0
      }
    }
    this.peak = Math.max(this.peak, p.s)
    this.clean += dt
    if (Math.floor((prev - L * 0.26) / L) < Math.floor((p.s - L * 0.26) / L)) {
      this.trap = Math.max(this.trap, p.v * 3.6)
      this.notify('Speed trap  ·  ' + Math.round(p.v * 3.6) + ' KM/H')
    }
    if (!this.hidden && p.x < -road.width - 3) {
      this.hidden = true
      this.notify('Hidden route  ·  Cliff overlook', 3)
    }
    this.comboTime -= dt
    if (Math.abs(p.slip) > 0.145 && p.v > 10 && p.slide > 0.1 && this.clean > 0) {
      this.comboTime = 1.35
      this.combo = Math.min(5, this.combo + dt * 0.47)
      const gain = Math.abs(p.slip) * p.v * dt * 15 * this.combo
      this.score += gain
      this.drift += gain
      this.bestChain = Math.max(this.bestChain, this.drift)
    } else if (this.comboTime <= 0) {
      this.combo = 1
      this.drift = 0
    }
    if (cfg.mode === 4) this.score = this.peak + this.overtakes * 100 + this.misses * 150
    if (this.done || this.time - this.elapsed >= 0.065) {
      this.elapsed = this.time
      const cars = this.all.map((d) => [d.s, d.x, d.yaw, d.v, d.steer] as Frame)
      this.replay.push({ time: this.time, cars })
      if (this.replay.length > 6500) this.replay.shift()
      if (!this.traffic && !this.done)
        this.recording.push({
          time: this.time - p.lapStart,
          cars: [[p.s - p.laps.length * L, p.x, p.yaw, p.v, p.steer]],
        })
      this.liveRank = this.traffic ? 1 : this.order.indexOf(p) + 1
    }
  }
  dispose() {
    this.world.free()
  }
}
