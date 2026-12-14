import R from '@dimforge/rapier3d-compat'
import { dt, clamp, approach, gears, maxSteer } from '../../config/physics'
import { spec } from '../../config/vehicles'
import type { Road } from '../tracks/Road'

export function input() {
  return { gas: 0, brake: 0, steer: 0, hand: false, boost: false }
}
export type Input = ReturnType<typeof input>
export class Driver {
  v = 0
  vx = 0
  yaw = 0
  steer = 0
  slip = 0
  slide = 0
  boost = 0
  tank = 1
  empty = false
  rpm = 900
  gear = 1
  shift = 0
  brake = false
  spin = 0
  accel = 0
  body: R.RigidBody
  tune
  next = 1
  laps: number[] = []
  sectors: number[] = []
  finish = 0
  lapStart = 0
  lane = 0
  goal = 0
  think = 0
  wasBehind = false
  dist = 0
  lights = true
  constructor(
    world: R.World,
    public n: number,
    public id: number,
    public name: string,
    public s: number,
    public x: number,
    mods: number[] = [],
  ) {
    this.tune = spec(id, mods)
    this.lane = x
    this.goal = x
    this.body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, 0, s)
        .lockRotations()
        .enabledTranslations(true, false, true)
        .setCanSleep(false)
        .setCcdEnabled(true),
    )
    world.createCollider(
      R.ColliderDesc.cuboid(0.98, 0.6, 2.16)
        .setMass(this.tune.weight)
        .setFriction(0.06)
        .setRestitution(0.21),
      this.body,
    )
  }
  reset() {
    this.x = this.v = this.vx = this.slide = this.yaw = this.steer = this.boost = 0
    this.body.setTranslation({ x: 0, y: 0, z: this.s }, true)
  }
}
export function drive(d: Driver, c: Input, road: Road, wet: boolean, aid: number) {
  const t = d.tune,
    k = road.curve(d.s),
    speed = Math.abs(d.v),
    sign = Math.sign(d.v) || 1
  const dirt = d.x > road.width - 1.85 || d.x < -road.width + 1.85 - road.spur(d.s)
  const grip = t.grip * (wet ? 0.83 : 1) * (dirt ? 0.65 : 1)
  d.shift -= dt
  d.brake = !!c.brake || c.hand
  d.steer = approach(d.steer, clamp(c.steer, -1, 1), c.steer ? 7 : 11)
  const skidding = c.hand && speed > 9
  d.slide = approach(d.slide, skidding ? 1 : 0, skidding ? 4 : 3)
  if (d.tank <= 0) d.empty = true
  if (!c.boost || d.tank > 0.18) d.empty = false
  const active = c.boost && !d.empty && d.tank > 0 && d.v > 4 && !c.hand
  d.boost = approach(d.boost, active ? 1 : 0, active ? 6 : 9)
  d.tank = clamp(
    d.tank + dt * (active ? -1 / t.tank : Math.abs(d.slip) > 0.17 ? 0.095 : speed > 48 ? 0.016 : 0),
    0,
    1,
  )
  const max = t.top / 3.6,
    pct = speed / max
  let gear = Math.max(1, d.gear)
  if (pct > gears[gear] * 0.97 && gear < 6) gear++
  if (gear > 1 && pct < gears[gear - 1] * 0.88) gear--
  if (d.v < -0.4) gear = -1
  if (gear !== d.gear) {
    d.shift = 0.13
    d.gear = gear
  }
  d.rpm = approach(
    d.rpm,
    clamp(910 + (7200 * pct) / (gear > 0 ? gears[gear] : 0.19) + c.gas * 320, 850, 8500),
    14,
  )
  const torque = 0.94 + 0.16 * Math.sin(((d.rpm - 2000) / 6500) * Math.PI)
  const power =
    c.gas * (d.v < -0.4 ? t.brake : t.acc * torque * (1 - 0.46 * pct) * (d.shift > 0 ? 0.42 : 1))
  const stop = c.brake * (d.v > 0.15 ? t.brake : speed < 12 ? 5.4 : 0)
  const force = (power - stop) * Math.min(grip, 1.08) + d.boost * 6.7
  const resistance =
    (0.48 +
      t.acc * 0.47 * pct * pct +
      Math.max(0, pct - 1) * 24 +
      (c.hand ? 7 : 0) +
      (dirt ? Math.min(5.65, speed * 0.187) : 0)) *
    sign
  const old = d.v
  d.v = clamp(d.v + dt * force, -12, Math.max(d.v, Math.min(100, max * (1 + 0.18 * d.boost))))
  if (Math.sign(d.v) === sign) d.v = sign * Math.max(0, Math.abs(d.v) - dt * Math.abs(resistance))
  d.accel = approach(d.accel, (d.v - old) / dt, 6)
  // Integrate heading relative to the spline tangent. Steering assistance supplies
  // some of the required centripetal acceleration, bounded by available tyre grip.
  const steer =
    (0.98 * d.steer * t.turn * grip * (1 + 0.64 * d.slide * t.drift) * Math.min(1, speed / 10)) /
    (1 + speed * 0.012)
  const bend = (k * d.v) / Math.max(0.62, 1 - k * d.x)
  const assist = clamp(bend * aid, (-19 * grip) / Math.max(1, speed), (19 * grip) / Math.max(1, speed))
  d.yaw = clamp(
    d.yaw + (steer * sign + assist - bend - d.yaw * (2.95 - 1.45 * d.slide)) * dt,
    -maxSteer - 0.24 * d.slide,
    maxSteer + 0.24 * d.slide,
  )
  const target = d.v * Math.sin(d.yaw * (1 - 0.67 * d.slide))
  d.vx = approach(d.vx, target, (9 - 6.3 * d.slide) * grip)
  d.slip = d.yaw - Math.atan2(d.vx * sign, Math.max(speed, 1))
  d.spin += (d.v * dt) / 0.37
  const along = (d.v * Math.cos(d.yaw * 0.72)) / Math.max(0.65, 1 - k * d.x)
  d.body.setLinvel({ x: d.vx, y: 0, z: along }, true)
  return along
}
