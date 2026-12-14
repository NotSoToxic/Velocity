import { CatmullRomCurve3, Vector3 } from 'three'
import { tracks } from '../../config/tracks'
import { wrap } from '../../config/physics'
export class Road {
  cfg
  length
  width
  nodes
  N
  circuit
  constructor(
    public id: number,
    public roam = false,
    public highway = false,
  ) {
    this.cfg = tracks[id]
    this.width = highway ? 12 : this.cfg.width
    const curve = new CatmullRomCurve3(
      this.cfg.points.map((p) => new Vector3(...p)),
      true,
    )
    curve.arcLengthDivisions = 3000
    this.circuit = curve
    this.length = curve.getLength()
    this.N = Math.round(this.length / 1.65)
    this.nodes = Array.from({ length: this.N }, (_, i) => {
      const f = i / this.N,
        pos = curve.getPointAt(f),
        dir = curve.getTangentAt(f)
      const a = curve.getTangentAt(wrap(f - 6 / this.length, 1)),
        b = curve.getTangentAt(wrap(f + 6 / this.length, 1))
      const k = (a.x * b.z - a.z * b.x) / 12
      return { pos, dir, k, bank: -Math.atan(k * 6) }
    })
  }
  at(s: number) {
    const u = (wrap(s, this.length) / this.length) * this.N,
      i = Math.floor(u),
      t = u - i
    const a = this.nodes[i],
      b = this.nodes[(i + 1) % this.N]
    const pos = a.pos.clone().lerp(b.pos, t),
      dir = a.dir.clone().lerp(b.dir, t).normalize()
    const side = new Vector3(-dir.z, 0, dir.x)
      .normalize()
      .applyAxisAngle(dir, -(a.bank * (1 - t) + b.bank * t))
    const up = side.clone().cross(dir)
    return { pos, dir, side, up }
  }
  point(s: number, x = 0, y = 0) {
    const p = this.at(s)
    return p.pos.addScaledVector(p.side, x).addScaledVector(p.up, y)
  }
  curve(s: number) {
    return this.nodes[Math.floor((wrap(s, this.length) * this.N) / this.length) % this.N].k
  }
  inTunnel(s: number) {
    const u = wrap(s, this.length) / this.length
    return u > this.cfg.tunnel[0] && u < this.cfg.tunnel[1]
  }
  // An extra road around the outside of the first turn is accessible in free roam.
  spur(s: number) {
    const t = (wrap(s, this.length) / this.length - 0.065) / 0.215
    return this.roam && t > 0 && t < 1 ? 20 * Math.sin(t * Math.PI) ** 2 : 0
  }
  delta(a: number, b: number) {
    return wrap(a - b + this.length / 2, this.length) - this.length / 2
  }
}
