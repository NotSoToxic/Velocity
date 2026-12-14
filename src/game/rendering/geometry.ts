import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const V = T.Vector3
export function surface(u: number, v: number, fn: (a: number, b: number) => T.Vector3) {
  const positions = [],
    uv = [],
    ix = []
  for (let j = 0; j <= v; j++)
    for (let i = 0; i <= u; i++) {
      const a = i / u,
        b = j / v,
        p = fn(a, b)
      positions.push(p.x, p.y, p.z)
      uv.push(a, b)
      if (i < u && j < v) {
        const n = j * (u + 1) + i
        ix.push(n, n + 1, n + u + 1, n + 1, n + u + 2, n + u + 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}
export function canvasMap(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
let soft: T.Texture
export function halo() {
  return (soft ??= canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [i, v] of [1, 0.88, 0.58, 0.32, 0.15, 0.066, 0.025, 0.009, 0].entries())
      g.addColorStop(i / 8, 'rgba(255,255,255,' + v + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  }))
}
export function glow(color: string, w: number, h: number, opacity = 0.65) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: halo(),
      color,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity,
      toneMapped: false,
    }),
  )
  s.scale.set(w, h, 1)
  return s
}
export function mergeGroup(parent: T.Group) {
  const sets = new Map<T.Material, T.Mesh[]>()
  for (const m of parent.children) {
    if (!(m instanceof T.Mesh) || m.children.length || m.userData.live) continue
    if (!sets.has(m.material)) sets.set(m.material, [])
    sets.get(m.material)!.push(m)
  }
  for (const [mat, set] of sets) {
    if (set.length < 2) continue
    const geo = set.map((m) => {
      m.updateMatrix()
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
      if (g !== m.geometry) m.geometry.dispose()
      g.deleteAttribute('tangent')
      g.applyMatrix4(m.matrix)
      parent.remove(m)
      return g
    })
    const merged = new T.Mesh(mergeGeometries(geo), mat)
    merged.castShadow = merged.receiveShadow = true
    parent.add(merged)
    for (const g of geo) g.dispose()
  }
}
export function dispose(root: T.Object3D) {
  const mats = new Set<T.Material>(),
    geos = new Set<T.BufferGeometry>()
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line || o instanceof T.Sprite) {
      if (!(o instanceof T.Sprite)) geos.add(o.geometry)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m)
      if (o instanceof T.InstancedMesh) o.dispose()
    }
  })
  geos.forEach((g) => g.dispose())
  mats.forEach((m) => {
    for (const t of Object.values(m)) if (t instanceof T.Texture && t !== soft) t.dispose()
    m.dispose()
  })
}
export function seeded(seed = 1234) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
