import * as T from 'three'
import { canvasMap, seeded, surface, V, mergeGroup } from './geometry'
import { makeSky } from './sky'
import type { Race } from '../engine/Race'
import { gates } from '../../config/physics'
function asphalt(wet: boolean, quality: number) {
  const rng = seeded(),
    size = quality > 1 ? 1024 : 512
  const map = canvasMap(size, size, (c) => {
    const im = c.createImageData(size, size)
    for (let i = 0; i < size * size * 4; i += 4) {
      const n = (wet ? 38 : 68) + rng() * 42 - 21 + (rng() > 0.998 ? 40 : 0)
      im.data.set([n, n + 1, n + 5, 255], i)
    }
    c.putImageData(im, 0, 0)
    for (let i = 0; i < 900; i++) {
      const x = rng() * size,
        y = rng() * size
      c.fillStyle = 'rgba(7,6,10,' + rng() * 0.153 + ')'
      c.fillRect(x, y, 1 + rng() * 5, rng() * 55)
    }
    for (let i = 0; i < 8; i++) {
      const x = rng() * size
      c.beginPath()
      c.moveTo(x, 0)
      for (let y = 0; y < size; y += 18) c.lineTo(x + Math.sin(y * 0.02) * 12 + rng() * 12, y)
      c.strokeStyle = 'rgba(0,0,0,.26)'
      c.stroke()
    }
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1]) {
        const x = (0.125 + i * 0.25 + s * 0.044) * size
        const g = c.createLinearGradient(x - 21, 0, x + 21, 0)
        g.addColorStop(0, '#0000')
        g.addColorStop(0.5, '#0a06122e')
        g.addColorStop(1, '#0000')
        c.fillStyle = g
        c.fillRect(x - 21, 0, 42, size)
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.y = 1
  const normal = canvasMap(256, 256, (c) => {
    const d = c.createImageData(256, 256)
    for (let i = 0; i < d.data.length; i += 4) d.data.set([105 + 48 * rng(), 105 + 48 * rng(), 245, 255], i)
    c.putImageData(d, 0, 0)
  })
  normal.colorSpace = T.NoColorSpace
  normal.wrapT = T.RepeatWrapping
  const rough = map.clone()
  rough.colorSpace = T.NoColorSpace
  return new T.MeshStandardMaterial({
    map,
    roughnessMap: rough,
    normalMap: quality > 0 ? normal : null,
    normalScale: new T.Vector2(0.45, 0.45),
    roughness: wet ? 0.54 : 2.8,
    metalness: wet ? 0.4 : 0.03,
    envMapIntensity: wet ? 0.62 : 0.24,
    side: T.DoubleSide,
  })
}
const smooth = (c: string, m = 0.04, r = 0.68) =>
  new T.MeshStandardMaterial({ color: c, metalness: m, roughness: r, side: T.DoubleSide })
const bright = (c: string, k = 1) =>
  new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })
function sign(text: string, bg: string, fg = '#ffffff') {
  const map = canvasMap(1024, 180, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 1024, 180)
    c.fillStyle = fg
    c.font = 'italic 900 113px Arial'
    c.textAlign = 'center'
    c.fillText(text, 512, 131, 960)
    c.fillRect(0, 0, 1024, 6)
    c.fillRect(0, 174, 1024, 6)
  })
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide })
}
function citySkin(seed: number) {
  const r = seeded(seed),
    map = canvasMap(256, 512, (c) => {
      c.fillStyle = '#121e32'
      c.fillRect(0, 0, 256, 512)
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 32; j++) {
          c.fillStyle =
            r() < 0.23
              ? r() < 0.5
                ? '#ffce7c'
                : '#c3dcff'
              : ['#273444', '#101827', '#425269', '#142941'][Math.floor(r() * 4)]
          c.fillRect(i * 21.4, j * 16, 18, 11)
        }
    })
  return new T.MeshStandardMaterial({
    color: '#8190b1',
    map,
    emissiveMap: map,
    emissive: '#ffeada',
    emissiveIntensity: 0.38,
    roughness: 0.24,
    metalness: 0.61,
  })
}
function tree(palm: boolean) {
  const r = seeded(789),
    map = canvasMap(512, 768, (c) => {
      if (palm) {
        c.strokeStyle = '#392321'
        c.beginPath()
        c.moveTo(242, 770)
        c.quadraticCurveTo(218, 490, 261, 197)
        c.lineWidth = 21
        c.stroke()
        for (let j = 0; j < 92; j++) {
          const y = 211 + j * 6.2
          c.fillStyle = j % 2 ? '#432d23' : '#735744'
          c.fillRect(247 - 18 * Math.sin((y - 211) / 201) - (y - 211) * 0.025, y, 16, 3)
        }
        for (let i = 0; i < 31; i++) {
          const a = r() * 6.28,
            l = 100 + r() * 146,
            h = (r() - 0.46) * 224 + Math.sin(a) * 58
          const pt = (u: number) => [255 + l * u * Math.cos(a), 211 + h * u - 83 * Math.sin(u * 3.1)]
          c.strokeStyle = ['#122a20', '#253817', '#26351d', '#36492a', '#1c2e19'][i % 5]
          c.beginPath()
          for (let j = 0; j < 60; j++) {
            const [x, y] = pt(j / 60),
              [x1, y1] = pt((j + 1) / 60)
            c.moveTo(x, y)
            c.lineTo(x1, y1)
            const n = (0.24 + Math.sin((j / 60) * 3)) * r() * 62
            c.moveTo(x, y)
            c.lineTo(x + Math.cos(a) * n * 0.42, y + n)
            c.moveTo(x, y)
            c.lineTo(x + Math.cos(a) * n * 0.25, y - n * 0.46)
          }
          c.lineWidth = 2.7
          c.stroke()
        }
      } else {
        c.fillStyle = '#342924'
        c.fillRect(244, 124, 20, 644)
        for (let j = 0; j < 560; j++) {
          const y = 10 + r() * 628,
            x = 251 + (r() - 0.5) * y * 0.51,
            w = y * (0.06 + r() * 0.16)
          c.fillStyle = ['#122a28', '#223d2c', '#263a29', '#1a3429'][j % 4]
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + w, y + 127)
          c.lineTo(x - w * 0.71, y + 97)
          c.fill()
        }
      }
    })
  return new T.MeshLambertMaterial({ map, alphaTest: 0.36, side: T.DoubleSide })
}
export function world(r: Race, q: number) {
  const road = r.road,
    L = road.length,
    w = road.width,
    cfg = r.config,
    metro = cfg.track === 1,
    forest = cfg.track === 2
  const rain = cfg.weather === 'Rain',
    rng = seeded(141 + cfg.track)
  const smoothRocks = ['#6a5f69', '#584e5e', '#81717a'].map((c) => smooth(c))
  const group = new T.Group(),
    sky = makeSky(cfg.weather)
  group.add(sky.sky, sky.sea)
  sky.sky.userData.live = sky.sea.userData.live = true
  const entries = new Map<T.Material, { geo: T.BufferGeometry; matrices: T.Matrix4[] }[]>()
  const cube = new T.BoxGeometry(),
    plane = new T.PlaneGeometry(),
    cone = new T.ConeGeometry(0.5, 1, 8),
    rock = new T.IcosahedronGeometry(0.55, 1)
  const mtx = new T.Matrix4(),
    quat = new T.Quaternion(),
    axis = new V(0, 1, 0),
    scale = new V()
  function put(
    mat: T.Material,
    pos: T.Vector3,
    x: number,
    y: number,
    z: number,
    rot = 0,
    geo: T.BufferGeometry = cube,
  ) {
    if (!entries.has(mat)) entries.set(mat, [])
    const arr = entries.get(mat)!
    let set = arr.find((e) => e.geo === geo)
    if (!set) {
      set = { geo, matrices: [] }
      arr.push(set)
    }
    set.matrices.push(mtx.compose(pos, quat.setFromAxisAngle(axis, rot), scale.set(x, y, z)).clone())
  }
  function at(
    s: number,
    x: number,
    y: number,
    mat: T.Material,
    width: number,
    height: number,
    len: number,
    geo: T.BufferGeometry = cube,
    angle = 0,
  ) {
    const { dir } = road.at(s)
    put(mat, road.point(s, x, y), width, height, len, Math.atan2(-dir.x, -dir.z) + angle, geo)
  }
  const metal = smooth('#84818a', 0.57, 0.39),
    dark = smooth('#27242a'),
    stone = smooth('#675c5b'),
    wall = smooth('#514844'),
    mark = smooth('#cfd1cb', 0.24, 0.36),
    yellow = bright('#ffb42d'),
    orange = bright('#ff5700', 1.5),
    light = bright('#ffdfa8', 2.1),
    cyan = bright('#80e9ff', 2),
    red = bright('#fa1b31', 2),
    asph = asphalt(rain || metro, q)
  const white = bright('#f7f3ea'),
    black = bright('#151722'),
    foliage = tree(!forest),
    pine = tree(false)
  const flags = sign('V E L O C I T Y', '#141727'),
    boards = [
      sign('↑   COAST    01   ↗', '#0c625d'),
      sign('↑  DOWNTOWN  02', '#135290'),
      sign('↑   SUMMIT   03', '#075542'),
    ]
  const ads = [
    sign('R I F T   / /   RS', '#ac0048'),
    sign('P U L S E', '#2039a3'),
    sign('A P E X', '#ff5100', '#120f0d'),
  ]
  const chev = canvasMap(128, 128, (c) => {
    c.fillStyle = '#171b26'
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = '#ff9200'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(61, 0)
    c.lineTo(128, 64)
    c.lineTo(61, 128)
    c.lineTo(0, 128)
    c.lineTo(61, 64)
    c.fill()
  })
  const arrow = new T.MeshBasicMaterial({ map: chev, side: T.DoubleSide })
  const ribbon = (
    mat: T.Material,
    start: number,
    end: number,
    fn: (u: number, s: number) => T.Vector3,
    n = 1,
  ) => {
    const steps = Math.ceil((end - start) / 2.2)
    const g = surface(n, steps, (u, v) => fn(u, start + (end - start) * v))
    const uv = g.getAttribute('uv')
    if (mat === asph)
      for (let i = 0; i < uv.count; i++) uv.setY(i, (start + (end - start) * uv.getY(i)) / 19)
    const mesh = new T.Mesh(g, mat)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  const left = (s: number) => -w - road.spur(s)
  for (let block = 0; block < 10; block++) {
    const begin = (L * block) / 10,
      end = (L * (block + 1)) / 10
    ribbon(asph, begin, end, (u, s) => road.point(s, left(s) + u * (w - left(s))), 8)
    ribbon(wall, begin, end, (u, s) => road.point(s, left(s) + u * (w - left(s)), -0.67))
    for (const side of [-1, 1]) {
      const x = (s: number) => (side < 0 ? left(s) : w)
      ribbon(wall, begin, end, (u, s) => road.point(s, x(s), -0.7 + u * 1.14))
      ribbon(metal, begin, end, (u, s) => road.point(s, x(s) - side * 0.12, 0.5 + u * 0.2))
      ribbon(metal, begin, end, (u, s) => road.point(s, x(s) - side * 0.12, 0.844 + u * 0.07))
      ribbon(side === -1 ? yellow : mark, begin, end, (u, s) =>
        road.point(s, x(s) - side * (0.93 + 0.158 * u), 0.026),
      )
      ribbon(mark, begin, end, (u, s) => road.point(s, x(s) - side * (0.55 + 0.061 * u), 0.024))
    }
  }
  const [entry, exit] = road.cfg.tunnel
  ribbon(
    dark,
    L * entry,
    L * exit,
    (u, s) => road.point(s, (w + 0.29) * Math.cos(u * Math.PI), 8.65 * Math.sin(u * Math.PI)),
    28,
  )
  for (let side of [-1, 1])
    for (const h of [1.22, 4.13])
      ribbon(h < 2 ? orange : cyan, L * entry, L * exit, (u, s) =>
        road.point(s, side * w * Math.sqrt(1 - (h / 8.65) ** 2), h + u * 0.124),
      )
  const buildings = Array.from({ length: 4 }, (_, i) => citySkin(45 + i))
  function tower(x: number, z: number, height: number, w: number, base = 0) {
    const color = buildings[Math.floor(rng() * 4)]
    put(color, new V(x, height * 0.5 + base, z), w, height, w)
    put(dark, new V(x, height + base, z), w * 0.91, 1.1, w * 0.91)
    if (rng() < 0.4) put(color, new V(x, height + base + w * 0.31, z), w * 0.73, w * 0.65, w * 0.73)
    else if (height > 77) {
      put(metal, new V(x, height + base + 4.5, z), 0.65, 10, 0.65)
      put(red, new V(x, height + base + 9.5, z), 0.85, 0.8, 0.85)
    }
    if (metro && rng() < 0.7)
      put(
        rng() < 0.5 ? cyan : red,
        new V(x + w * 0.5, base + height * 0.5, z + w * 0.5),
        0.35,
        height,
        0.35,
      )
  }
  for (let i = 0; i < 184; i++) {
    const a = i * 2.4,
      dist = 630 + rng() * 285,
      x = dist * Math.cos(a) + 194,
      z = dist * Math.sin(a)
    put(
      smoothRocks[i % 3],
      new V(x, -83, z),
      150 + rng() * 286,
      forest ? 345 + rng() * 390 : 181 + rng() * 274,
      219,
      a,
      rock,
    )
  }
  if (!forest)
    for (let i = 0; i < (metro ? 171 : 80); i++) {
      const x = -185 + rng() * 927,
        z = rng() < 0.5 ? -421 - rng() * 204 : 386 + rng() * 241
      tower(x, z, 28 + rng() ** 2 * 144, 15 + rng() * 36)
    }
  for (let j = 0; j < Math.floor(L / 5); j++) {
    const s = (j * L) / Math.floor(L / 5),
      tunnel = road.inTunnel(s),
      k = road.curve(s + 4),
      spur = road.spur(s)
    const p = road.at(s)
    if (j % 2 === 1) {
      for (let l = -1; l <= 1; l++) {
        const a = (l * (w - 1)) / 2
        // Align dashed paint with both road grade and camber.
        ribbon(mark, s - 1.75, s + 1.75, (u, t) => road.point(t, a + (u - 0.5) * 0.151, 0.029))
      }
    }
    for (const side of [-1, 1]) {
      const edge = side === 1 ? w : w + spur
      at(s, side * edge, 0.499, metal, 0.139, 0.93, 0.145)
      if (j % 2 === 0) at(s, side * (edge - 0.11), 0.756, side === 1 ? red : yellow, 0.165, 0.102, 0.13)
      if (j % 4 === 0) at(s, side * (edge - 0.63), -5.5, stone, 1.25, 10, 1.8)
      if (j % 9 === 0) at(s, side * (edge - 0.72), -p.pos.y * 0.51, stone, 1.5, p.pos.y, 1.85)
      if (tunnel) {
        if (j % 2 === 0) {
          at(s, side * w * 0.52, 7, light, 1.68, 0.135, 2.6)
          at(s, side * (w - 0.15), 2.41, metal, 0.15, 4.82, 0.35)
        }
        if (j % 4 === 1) at(s, side * (w + 14), -2, stone, 29, 33, 34, rock)
        continue
      }
      if (Math.abs(k) > 0.0065 && side * k < 0 && j % 2 === 0) {
        at(s, side * (edge + 0.13), 1.89, arrow, -side * 1.61, 1.63, 1, plane, side < 0 ? 0.49 : -0.49)
        at(s, side * (edge + 0.18), 1.27, dark, 0.17, 2.14, 0.15)
      }
      if (j % 6 === 0) {
        at(s, side * (edge + 0.32), 4.59, metal, 0.172, 9.4, 0.172)
        at(s, side * (edge - 1.28), 9.12, metal, 3.38, 0.143, 0.192)
        at(s, side * (edge - 2.59), 9.016, light, 1.16, 0.14, 0.54)
      }
      if ((side === 1 || forest) && j % 2 === 1) {
        at(
          s,
          side * (edge + 16),
          -10,
          rng() < 0.52 ? stone : wall,
          27 + rng() * 6,
          forest ? 24 + rng() * 24 : 18 + rng() * 6,
          22,
          rock,
          rng() * 2,
        )
      }
      if (!metro && (j % (q === 0 ? 5 : 3) === 1 || forest)) {
        const h = forest ? 12 + rng() * 12 : 10 + rng() * 10
        const x = side * (edge + 1.86 + rng() * 6)
        at(s, x, h * 0.5 - 2, foliage, h * 0.76, h, 1, plane)
        at(s, x, h * 0.5 - 2, foliage, h * 0.76, h, 1, plane, 1.57)
        if (forest && q > 0) at(s, side * (edge + 17), h * 0.6, pine, h, h * 1.5, 1, plane)
      }
      if (!forest && j % 7 === 1 && (metro || (side === 1 && p.pos.z < -73 && p.dir.z < 0))) {
        const base = road.point(s, side * (edge + 22 + rng() * 5))
        tower(base.x, base.z, base.y + 12 + rng() * 88, 17 + rng() * 12)
      }
      if (metro && j % 9 === 3) {
        at(s, side * (w + 5), 8, ads[(j % 5) % 3], 13, 3.2, 1, plane, -side * 0.86)
        at(s, side * (w + 5), 4, dark, 0.45, 8, 0.45)
      }
    }
  }
  for (let gate = 0; gate < gates; gate++) {
    const s = (L * gate) / gates
    const start = gate === 0
    if (start) {
      for (let i = 0; i < 40; i++)
        for (let f = 0; f < 3; f++) {
          const x = -w + (w / 20) * i
          ribbon((i + f) % 2 === 0 ? black : white, -f * 0.46 - 0.46, -f * 0.46, (u, t) =>
            road.point(t, x + (u * w) / 20, 0.047),
          )
        }
      for (let n = 0; n <= 5; n++) {
        const x = n % 2 ? 2 : -2
        at(n * 4.6 + 2.54, x, 0.041, mark, 2.98, 0.019, 0.16)
        for (const sign of [-1, 1]) at(n * 4.6 + 2.02, x + sign * 1.47, 0.042, mark, 0.094, 0.014, 1.16)
      }
    }
    for (let side of [-1, 1]) {
      const gx = side * (w - 0.23 + (side < 0 ? road.spur(s) : 0))
      at(s, gx, start ? 3.57 : 2.34, dark, 0.42, start ? 7.23 : 4.86, 0.48)
      at(s, gx, 2.34, start ? orange : cyan, 0.25, 4.66, 0.53)
      if (!start) at(s, gx - 0.77 * side, 3.92, orange, 1.51, 0.262, 0.36)
    }
    if (start || (gate % 4 === 2 && !road.inTunnel(s))) {
      const y = start ? 7.4 : 6.42
      at(s, -road.spur(s) / 2, y, dark, w * 2 + road.spur(s), 0.34, 0.38)
      at(s - 0.28, 0, y + 0.1, start ? flags : boards[cfg.track], start ? 14 : 10, 2.23, 1, plane)
      for (const side of [-1, 1])
        at(s, side * (w - 0.23 + (side < 0 ? road.spur(s) : 0)), 5.45, metal, 0.31, 3.91, 0.29)
    }
  }
  const trap = sign('SPEED TRAP', '#110f19', '#ffc436')
  at(L * 0.26, w - 0.37, 2.43, metal, 0.145, 4.86, 0.15)
  at(L * 0.26 - 0.15, w - 1.7, 4.92, trap, 4.6, 0.95, 1, plane)
  if (metro) {
    for (let j = 0; j < 2; j++) {
      const s = L * (0.15 + 0.34 * j)
      at(s, 0, 11.1, wall, 122, 1.82, 12)
      at(s, 0, 12.1, cyan, 122, 0.085, 12.1)
      for (let x of [-16, 16]) at(s, x, 2, stone, 3, 18, 4)
    }
  }
  mergeGroup(group)
  group.children.forEach((o) => (o.castShadow = false))
  for (const [material, sets] of entries)
    for (const { geo, matrices } of sets) {
      const mesh = new T.InstancedMesh(geo, material, matrices.length)
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.receiveShadow = q > 0
      group.add(mesh)
    }
  return { group, sky, buildings }
}
