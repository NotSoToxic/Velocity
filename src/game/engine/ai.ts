import { clamp, dt, approach } from '../../config/physics'
import { Driver } from '../physics/drive'
import type { Road } from '../tracks/Road'
export function ai(d: Driver, all: Driver[], road: Road, level: number, traffic: boolean) {
  const v = d.v,
    s = d.s,
    skill = [0.61, 0.74, 0.86, 0.99][level],
    personality = 0.93 + 0.023 * (d.n % 6)
  let target = traffic ? 15 + 3 * (d.n % 6) : (d.tune.top / 3.6) * skill * personality
  let curve = 0
  for (let i = 0; i <= Math.max(38, v * 2.4); i += 7) {
    const k = road.curve(s + i)
    if (Math.abs(k) > Math.abs(curve)) curve = k
    const cap = Math.sqrt(
      ((11 + level * 3.8) * d.tune.grip * personality) / (Math.abs(k) + 0.0001) + 2 * i * 11,
    )
    target = Math.min(target, cap)
  }
  d.think -= dt
  if (d.think <= 0) {
    d.think = 0.26 - level * 0.052 + (d.n % 3) * 0.016
    const safe = road.width - 2.5
    const racing = clamp(curve * 150, -3, 3) + Math.sin(s / 110 + d.n * 2) * 1.8
    d.goal = traffic ? clamp(d.lane, -safe, safe) : racing
    for (const other of all) {
      if (other === d || other.finish) continue
      const gap = road.delta(other.s, s)
      if (gap > 0 && gap < 28 && Math.abs(other.x - d.x) < 2.7 && !traffic) {
        const step = other.x > 0 ? -3.3 : 3.3
        d.goal = clamp(other.x + step, -safe, safe)
      }
      if (gap < 0 && gap > -17 && gap < -6 && !traffic && level > 1)
        d.goal = clamp((d.goal + other.x) * 0.5, -safe, safe)
      if (Math.abs(gap) < 6 && Math.abs(other.x - d.x) < 2.9)
        d.goal = clamp(other.x + (d.x > other.x ? 3 : -3), -safe, safe)
    }
  }
  for (const other of all) {
    if (other === d || other.finish) continue
    const gap = road.delta(other.s, s)
    if (gap > 0 && gap < 10 && Math.abs(other.x - d.x) < 2.15)
      target = Math.min(target, Math.max(6, other.v + gap - 7))
  }
  const steer = clamp(
    (d.goal - d.x) * 0.18 - d.yaw * 2.5 - d.vx * 0.049 + road.curve(s + 9) * v * 0.34,
    -1,
    1,
  )
  return {
    gas: clamp((target - v) * 0.6 + 0.25, 0, 1),
    brake: clamp((v - target - 1) * 0.3, 0, 1),
    steer,
    boost: !traffic && s > 80 && v > 30 && target > v + 6 && Math.abs(curve) < 0.0045 && level > 0,
    hand: false,
  }
}
