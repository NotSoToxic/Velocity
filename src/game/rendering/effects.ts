import * as T from 'three'
import { halo, V } from './geometry'
import type { Driver } from '../physics/drive'
import type { Road } from '../tracks/Road'
export function effects(q: number, rain: boolean) {
  const group = new T.Group()
  const pool = Array.from({ length: [28, 52, 90, 145][q] }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: halo(), depthWrite: false, transparent: true }))
    s.visible = false
    group.add(s)
    return { s, v: new V(), life: 0 }
  })
  const drops = new Float32Array(6 * (q + 1) * 208),
    g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(drops, 3))
  const shower = new T.LineSegments(
    g,
    new T.LineBasicMaterial({ color: '#bbc8e2', transparent: true, opacity: 0.35, depthWrite: false }),
  )
  shower.frustumCulled = false
  shower.visible = rain
  group.add(shower)
  let ptr = 0
  function update(p: Driver, road: Road, dt: number, cam: T.Vector3) {
    if (dt <= 0) return
    const dirt = Math.abs(p.x) > road.width - 1.75
    if (Math.abs(p.v) > 6 && (rain || dirt || p.slide > 0.22)) {
      for (let j = 0; j < 2; j++) {
        const o = pool[ptr++ % pool.length],
          s = o.s,
          side = j % 2 ? 1 : -1
        s.visible = true
        s.position.copy(road.point(p.s - 1.42, p.x + 0.9 * side, 0.25))
        s.material.color.set(rain ? '#abbcd4' : dirt ? '#c5ae93' : '#e5e3e2')
        s.material.blending = T.NormalBlending
        o.life = 1
        const a = 1.92
        o.v.set((Math.random() - 0.5) * a, Math.random() * a, (Math.random() - 0.5) * a)
      }
    }
    for (const o of pool)
      if (o.life > 0) {
        o.life -= dt * 1.6
        o.s.visible = o.life > 0
        o.s.position.addScaledVector(o.v, dt)

        o.s.scale.setScalar(0.5 + (1 - o.life) * 2.7)
        o.s.material.opacity = Math.max(0, o.life) * (dirt ? 0.19 : 0.39)
      }
    if (rain) {
      for (let i = 0; i < drops.length; i += 6) {
        if (
          (drops[i + 1] -= dt * 21) < cam.y - 5 ||
          Math.abs(drops[i + 2] - cam.z) > 24 ||
          Math.abs(drops[i] - cam.x) > 24
        ) {
          drops[i] = cam.x + Math.random() * 44 - 22
          drops[i + 1] = cam.y + Math.random() * 18 - 2
          drops[i + 2] = cam.z + Math.random() * 44 - 22
        }
        drops[i + 3] = drops[i] - 0.055
        drops[i + 4] = drops[i + 1] + 0.58
        drops[i + 5] = drops[i + 2] + 0.055
      }
      g.attributes.position.needsUpdate = true
      shower.visible = !road.inTunnel(p.s)
    }
  }
  return { group, update }
}
