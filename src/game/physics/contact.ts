import { clamp, dt } from '../../config/physics'
import type { Driver } from './drive'
import type { Road } from '../tracks/Road'
export type Impact = {
  time: number
  kind: 'rail' | 'body'
  // Unit normal toward the point of contact in road space.
  side: number
  front: number
  s: number
  x: number
  speed: number
  intensity: number
  closing: number
  tunnel: boolean
}
export class Contacts {
  last: Impact | null = null
  history: Impact[] = []
  scrape = 0
  side = 0
  private rubUntil = 0
  private lastBody = -1
  private lastRail = -1
  emit: (hit: Impact) => void = () => {}
  clear() {
    this.last = null
    this.scrape = this.side = this.rubUntil = 0
    this.lastRail = this.lastBody = -1
  }
  update(
    time: number,
    p: Driver,
    road: Road,
    wall: number,
    normalSpeed: number,
    dx: number,
    dz: number,
    initialSpeed: number,
  ) {
    const v = Math.abs(initialSpeed),
      impulse = Math.hypot(dx, dz)
    const same = wall === this.side && time < this.rubUntil + 0.13
    if (wall) {
      this.side = wall
      this.rubUntil = time + 0.16
    }
    const limit = road.width - 1.09 + (this.side < 0 ? road.spur(p.s) : 0)
    const near = this.side !== 0 && p.x * this.side > limit - 0.24
    const touching = near && (time < this.rubUntil || p.steer * this.side > 0.22)
    const drive = touching ? clamp((v - 2) / 46, 0, 1) * (0.62 + 0.38 * Math.abs(p.steer)) : 0
    this.scrape += (drive - this.scrape) * (1 - Math.exp(-dt * (touching ? 35 : 17)))
    if (!touching && this.scrape < 0.003) this.scrape = 0
    const car = impulse > 0.58 && impulse > normalSpeed * 0.72
    if (!car && !wall) return
    // Use the measured velocity change for car contacts. For a glancing hit
    // only the normal component excites the crash. Tangential speed drives rub.
    const closing = car ? impulse * 1.62 : normalSpeed
    if (car ? time - this.lastBody < 0.18 : time - this.lastRail < 0.28 || (same && normalSpeed < 5.5))
      return
    if (closing < 0.68) return
    const side = car ? clamp(-dx / impulse, -1, 1) : wall
    const front = car ? clamp(-dz / impulse, -1, 1) : Math.sign(initialSpeed) * 0.6
    const intensity = clamp(1 - Math.exp(-closing * Math.sqrt(p.tune.weight / 1400) * 0.112), 0.08, 1)
    const s = p.s + front * 2.13
    const x = car ? p.x + side * 0.99 : wall * (road.width - 0.18 + (wall < 0 ? road.spur(s) : 0))
    const hit: Impact = {
      kind: car ? 'body' : 'rail',
      time,
      s,
      x,
      side,
      front,
      closing,
      speed: initialSpeed,
      intensity,
      tunnel: road.inTunnel(s),
    }
    if (car) this.lastBody = time
    else this.lastRail = time
    this.last = hit
    this.history.push(hit)
    if (this.history.length > 1200) this.history.shift()
    this.emit(hit)
    return hit
  }
}
