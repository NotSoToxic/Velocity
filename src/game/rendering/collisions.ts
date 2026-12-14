import * as T from 'three'
import { V, glow } from './geometry'
import { clamp } from '../../config/physics'
import type { Road } from '../tracks/Road'
import type { Impact, Contacts } from '../physics/contact'
import type { Driver } from '../physics/drive'

// Sparks are pooled and drawn in a single instanced pass. Gravity and bounce
// are computed in the road frame so debris follows the banking on a bend.
export function collisionFX(q: number, road: Road) {
  const group = new T.Group()
  const count = [60, 100, 172, 224][q]
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
    count,
  )
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  sparks.frustumCulled = false
  const pieces = new T.InstancedMesh(
    new T.TetrahedronGeometry(1),
    new T.MeshStandardMaterial({ color: '#444755', metalness: 0.72, roughness: 0.27 }),
    24,
  )
  pieces.frustumCulled = false
  const light = new T.PointLight('#ff7923', 0, 4),
    flare = glow('#ffbf68', 2, 1)
  group.add(sparks, pieces, flare, light)
  const pool = Array.from({ length: count + 24 }, (_, i) => ({
    chunk: i >= count,
    life: 0,
    max: 0,
    x: 0,
    y: 0,
    s: 0,
    vx: 0,
    vy: 0,
    vs: 0,
    size: 0,
    spin: 0,
  }))
  const z = new V(0, 0, 1),
    dir = new V(),
    dummy = new T.Object3D(),
    color = new T.Color()
  let index = 0,
    chunkIndex = 0,
    emission = 0,
    flash = 0
  function eject(s: number, x: number, v: number, side: number, energy: number, chunk = false) {
    const b = pool[chunk ? count + (chunkIndex++ % 24) : index++ % count]
    b.s = s + (Math.random() - 0.5) * 0.33
    b.x = x
    b.y = 0.33 + Math.random() * 0.39
    b.max = b.life = (chunk ? 0.55 : 0.25) + Math.random() * (chunk ? 0.58 : 0.45) * energy
    b.vx = (Math.random() - 0.5) * 6 - side * (1 + Math.random() * 6) * energy
    b.vy = (Math.random() - 0.21) * (2.4 + energy * 8)
    b.vs = v * (0.3 + Math.random() * 0.52) - 3 - Math.random() * 7
    b.size = (chunk ? 0.037 : 0.016) * (1 + Math.random() * 0.85) * (0.65 + energy * 0.68)
    b.spin = Math.random() * 35 + 5
  }
  function burst(hit: Impact) {
    const { s, x, intensity: k, speed: v, side } = hit
    const n = Math.ceil((hit.kind === 'rail' ? 1 : 0.54) * (5 + count * 0.65 * k))
    if (Math.abs(v) > 6 || hit.closing > 4) for (let i = 0; i < n; i++) eject(s, x, v, side, k)
    if (k > 0.42) for (let i = 0; i < k * 13; i++) eject(s, x, v, side, k, true)
    light.position.copy(road.point(s, x - 0.18 * side, 0.72))
    flash = k
  }
  function update(p: Driver, c: Contacts, dt: number, replay: boolean) {
    const sliding = replay ? 0 : c.scrape
    if (sliding > 0.025) {
      emission += dt * sliding * (q + 2) * 72
      const s = p.s + (Math.random() - 0.84) * 2.75
      const x = c.side * (road.width - 0.19 + (c.side < 0 ? road.spur(s) : 0))
      for (let i = 0; i < Math.floor(emission); i++) eject(s, x, p.v, c.side, 0.18 + sliding * 0.54)
      emission %= 1
      light.position.copy(road.point(s, x - 0.19 * c.side, 0.49))
    }
    flash *= Math.exp(-dt * 12)
    const heat = flash + sliding * (0.25 + Math.random() * 0.16)
    light.intensity = heat * 12
    flare.position.copy(light.position)
    flare.material.opacity = heat * 1.47
    flare.visible = heat > 0.012
    let n = 0,
      j = 0
    for (const b of pool) {
      if (b.life <= 0) continue
      b.life -= dt
      if (b.life <= 0) continue
      b.x += b.vx * dt
      b.s += b.vs * dt
      b.y += b.vy * dt
      b.vy -= dt * 17
      if (b.y < 0.048) {
        b.y = 0.048
        b.vy = Math.abs(b.vy) * 0.41
        b.vs *= 0.68
        b.vx *= 0.71
      }
      const life = b.life / b.max
      const { pos, side, up, dir: fwd } = road.at(b.s)
      dummy.position.copy(pos).addScaledVector(side, b.x).addScaledVector(up, b.y)
      if (b.chunk) {
        dummy.rotation.set(b.spin * b.life, 3 * b.life, b.spin * b.y)
        dummy.scale.set(b.size, b.size * 0.41, b.size * 0.89).multiplyScalar(Math.min(1, life * 5))
        dummy.updateMatrix()
        pieces.setMatrixAt(j++, dummy.matrix)
      } else {
        dir
          .copy(side)
          .multiplyScalar(b.vx)
          .addScaledVector(up, b.vy)
          .addScaledVector(fwd, b.vs - p.v)
        const length = clamp(dir.length() * 0.019, 0.091, 0.85)
        dummy.quaternion.setFromUnitVectors(z, dir.normalize())
        dummy.scale.set(b.size, b.size, length * life + 0.018)
        dummy.updateMatrix()
        sparks.setMatrixAt(n, dummy.matrix)
        color.setRGB(4.1 * life, 1.43 * life ** 1.4 + 0.28 * life, 0.63 * life ** 3)
        sparks.setColorAt(n++, color)
      }
    }
    sparks.count = n
    pieces.count = j
    if (n) {
      sparks.instanceMatrix.needsUpdate = true
      sparks.instanceColor!.needsUpdate = true
    }
    if (j) pieces.instanceMatrix.needsUpdate = true
  }
  return { group, update, burst }
}
