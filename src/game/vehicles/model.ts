import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { V, surface, mergeGroup, glow, canvasMap, halo } from '../rendering/geometry'
import { type Style } from '../../config/vehicles'
import { clamp } from '../../config/physics'
type Mat = T.Material
const mix = T.MathUtils.lerp
const gauss = (v: number, w: number) => Math.exp(-((v / w) ** 2))
const smooth = (x: number) => x * x * (3 - 2 * x)
export function vehicle(id: number, style: Style, detail = 2) {
  const group = new T.Group(),
    body = new T.Group(),
    inside = new T.Group(),
    cabin = new T.Group()
  group.add(body)
  body.add(cabin, inside)
  const wheels: T.Group[] = [],
    tires: T.Group[] = [],
    flares: T.Sprite[] = [],
    flames: T.Sprite[] = []
  const hi = detail === 2,
    mid = detail > 0,
    fast = id > 2,
    muscle = id === 2
  const paint = new T.MeshPhysicalMaterial({
    color: style.paint,
    metalness: style.matte ? 0.18 : 0.53,
    roughness: style.matte ? 0.62 : 0.235,
    clearcoat: style.matte ? 0 : 0.8,
    clearcoatRoughness: 0.125,
    side: T.DoubleSide,
    envMapIntensity: 1.03,
  })
  const mat = (color: string, metalness = 0.25, roughness = 0.4) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide })
  const black = mat('#0a0b10', 0.24, 0.34),
    rubber = mat('#101115', 0.02, 0.62),
    chrome = mat('#b2b8c3', 0.91, 0.22),
    dark = mat('#21232b', 0.7, 0.29)
  const glass = new T.MeshPhysicalMaterial({
    color: ['#263949', '#101926', '#070812'][style.tint],
    metalness: 0.43,
    roughness: 0.08,
    clearcoat: 1,
    side: T.DoubleSide,
    envMapIntensity: [1, 0.7, 0.45][style.tint],
  })
  const rim = mat(style.rimColor, 0.78, 0.182),
    disc = mat('#383c45', 0.7, 0.5),
    red = mat('#e53112'),
    white = mat('#f1eee9', 0.28, 0.28)
  const light = (color: string, intensity = 1) =>
    new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, side: T.DoubleSide })
  const led = light(style.lights, 4),
    tail = light('#ff0312', 2),
    reverse = light('#eeeefa', 0)
  const add = (g: T.BufferGeometry, m: Mat, x = 0, y = 0, z = 0, parent = body) => {
    const o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    parent.add(o)
    return o
  }
  const panel = (m: Mat, u: number, v: number, fn: (a: number, b: number) => T.Vector3, parent = body) =>
    add(surface(mid ? u : Math.min(u, 18), mid ? v : Math.min(v, 5), fn), m, 0, 0, 0, parent)
  const box = (
    m: Mat,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    r = 0,
    parent = body,
  ) =>
    add(
      r && mid ? new RoundedBoxGeometry(w, h, l, hi ? 2 : 1, r) : new T.BoxGeometry(w, h, l),
      m,
      x,
      y,
      z,
      parent,
    )
  const line = (m: Mat, r: number, pts: T.Vector3[], parent = body, linear = false) => {
    const path = linear ? new T.CurvePath<T.Vector3>() : new T.CatmullRomCurve3(pts)
    if (path instanceof T.CurvePath)
      for (let i = 1; i < pts.length; i++) path.add(new T.LineCurve3(pts[i - 1], pts[i]))
    return add(
      new T.TubeGeometry(path, Math.max(pts.length * 2, 8), r, hi ? 8 : 5, false),
      m,
      0,
      0,
      0,
      parent,
    )
  }
  const seq = (n: number, fn: (t: number) => T.Vector3) =>
    Array.from({ length: n + 1 }, (_, i) => fn(i / n))
  const cyl = (
    m: Mat,
    r: number,
    len: number,
    x: number,
    y: number,
    z: number,
    parent = body,
    n = hi ? 48 : 24,
  ) => {
    const o = add(new T.CylinderGeometry(r, r, len, n), m, x, y, z, parent)
    o.rotation.z = Math.PI / 2
    return o
  }
  const wing = style.spoiler,
    wheelZ = muscle ? 1.45 : 1.39,
    R = fast ? 0.382 : 0.37
  const front = [-2.36, -2.26, -2.48, -2.4, -2.315, -2.455][id],
    end = [2.32, 2.22, 2.42, 2.265, 2.39, 2.34][id]
  const width = (z: number) =>
    [0.956, 0.947, 1.004, 1.011, 0.989, 1.036][id] +
    0.087 * gauss(z - wheelZ, 0.71) +
    0.058 * gauss(z + wheelZ, 0.55) -
    0.041 * gauss(z - front, 0.38)
  const height = (z: number) =>
    [0.795, 0.843, 0.928, 0.714, 0.736, 0.692][id] +
    0.08 * (z / 2.4) -
    (muscle ? 0.048 : 0.172) * gauss(z - front, 0.6) +
    0.055 * gauss(z + 0.9, 0.65) +
    0.051 * gauss(z - 1.65, 0.72)
  const arch = (z: number) =>
    0.119 + (fast ? 0.105 : 0.045) + 0.14 * gauss(z + wheelZ, 0.56) + 0.06 * gauss(z - wheelZ, 0.65)
  const top = (z: number, t: number) =>
    height(z) + arch(z) * (0.51 * gauss(t - 0.79, 0.235) + 0.155 * t) - 0.032 * t ** 8
  const nose = (x: number) => front + [0.268, 0.157, 0.084, 0.313, 0.27, 0.309][id] * Math.abs(x) ** 3
  const back = (x: number) => end - [0.15, 0.11, 0.08, 0.196, 0.23, 0.132][id] * Math.abs(x) ** 4
  const hood = (u: number, v: number, sg: number) => {
    const z = mix(nose(u), back(u), v)
    return new V(sg * u * width(z), top(z, u), z)
  }
  const edgeY = (z: number) => top(z, 1)
  const bottom = (z: number) => {
    const q = Math.abs(Math.abs(z) - wheelZ) / (R + 0.052)
    return q < 1 ? R + (R + 0.048) * Math.sqrt(1 - q * q) : 0.165
  }
  function flank(z: number, t: number, sg: number) {
    const y = mix(edgeY(z), bottom(z), t)
    return new V(
      sg *
        (width(z) +
          0.014 * Math.sin(2 * Math.PI * t) -
          0.026 * t +
          0.021 * gauss(t - 0.83, 0.1) -
          0.062 * gauss(z - 0.65, 0.48) * gauss(t - 0.55, 0.31)),
      y,
      z,
    )
  }
  for (const s of [-1, 1]) {
    panel(paint, hi ? 36 : 18, hi ? 90 : 52, (u, v) => hood(u, v, s))
    // Body panels stop at the wheel well, leaving a visible return lip.
    const points = [
      nose(1),
      -wheelZ - R - 0.052,
      -wheelZ + R + 0.052,
      wheelZ - R - 0.052,
      wheelZ + R + 0.052,
      back(1),
    ]
    for (let i = 0; i < 5; i++) {
      const isArch = i % 2 === 1
      const zOf = (u: number) =>
        mix(points[i], points[i + 1], isArch ? 0.5 - 0.4999999 * Math.cos(u * Math.PI) : u)
      panel(paint, hi ? 42 : 20, hi ? 14 : 6, (u, v) => flank(zOf(u), v, s))
      if (isArch && mid) {
        const edge = seq(32, (u) => flank(zOf(u), 1, s))
        line(paint, 0.016, edge)
        panel(black, 32, 1, (u, v) => flank(zOf(u), 1, s).add(new V(-s * v * 0.37, -0.012, 0)))
        for (const z of [zOf(0), zOf(1)]) {
          const p = flank(z, 1, s)
          line(paint, 0.02, [p, new V(p.x, 0.16, z)])
        }
      }
    }
    if (style.stripes) panel(black, 4, 65, (u, v) => hood(0.018 + u * 0.132, v, s).add(new V(0, 0.006, 0)))
    if (mid) {
      line(
        dark,
        0.003,
        seq(16, (t) => hood(0.45 + 0.105 * t, t * 0.332, s).add(new V(0, 0.002, 0))),
      )
      line(
        paint,
        0.005,
        seq(16, (t) => hood(0.49 + 0.13 * t, t * 0.322, s)),
      )
      line(
        black,
        0.003,
        seq(28, (t) => flank(-0.91 + t * 1.73, 0.025, s)),
      )
      line(
        black,
        0.003,
        seq(16, (t) => flank(-0.845 + t * 0.1, t * 0.84, s)),
      )
      line(
        black,
        0.003,
        seq(16, (t) => flank(0.705 - 0.16 * t, t * 0.82, s)),
      )
      line(
        black,
        0.003,
        seq(16, (t) => flank(-0.75 + t * 1.31, 0.839, s)),
      )
      box(dark, s * (width(0.5) + 0.009), 0.762, 0.5, 0.028, 0.028, 0.15, 0.012)
      // Side intake, sill blade and front fender vent.
      panel(dark, 12, 8, (u, v) =>
        flank(0.68 + 0.228 * u + 0.171 * v - 0.16 * u * v, 0.31 + 0.46 * v - 0.13 * u, s).add(
          new V(0.012 * s, 0, 0),
        ),
      )
      for (let i = 0; i < 3; i++)
        line(
          dark,
          0.011,
          seq(8, (t) =>
            flank(-0.91 + 0.215 * t, 0.18 + i * 0.052 - t * 0.038, s).add(new V(s * 0.015, 0, 0)),
          ),
        )
    }
    box(black, 0.935 * s, 0.138, 0, 0.155, 0.093, 1.985, 0.033)
    line(paint, 0.026, [
      new V(s * 0.984, 0.163, -0.98),
      new V(s * 1.002, 0.185, 0.58),
      new V(s * 1.03, 0.267, 0.95),
    ])
  }
  for (const z of [-wheelZ, wheelZ]) box(black, 0, 0.468, z, 1.52, 0.565, 0.84, 0.192)
  box(black, 0, 0.24, 0, 1.53, 0.22, 4.29, 0.09)
  // The bumper skins follow the plan-view curvature of the hood.
  function face(x: number, t: number, rear = false, offset = 0) {
    const z = rear ? back(x) : nose(x),
      h = top(z, Math.abs(x))
    return new V(
      x *
        (width(z) -
          0.026 * (1 - t) +
          0.014 * Math.sin(2 * Math.PI * (1 - t)) +
          0.021 * gauss(1 - t - 0.83, 0.1)),
      0.159 + t * (h - 0.159),
      z + (rear ? 1 : -1) * (offset + 0.045 * Math.sin(t * Math.PI) * (1 - x ** 12)),
    )
  }
  for (const rear of [false, true]) {
    panel(paint, hi ? 64 : 28, 12, (u, v) => face(u * 2 - 1, v, rear))
    panel(black, 48, 4, (u, v) => face(u * 2 - 1, v * 0.124 - 0.06, rear, 0.026))
    panel(dark, 44, 3, (u, v) => face(u * 2 - 1, -0.068, rear, 0.03 + v * 0.069))
  }
  if (id !== 4)
    panel(black, 36, 5, (u, v) =>
      face(
        (u * 2 - 1) * (0.54 - v * (muscle ? -0.12 : 0.115)),
        0.077 + v * (muscle ? 0.798 : 0.537),
        false,
        0.015,
      ),
    )
  else panel(black, 36, 4, (u, v) => face((u * 2 - 1) * 0.92, 0.084 + 0.24 * v, false, 0.02))
  panel(black, 36, 6, (u, v) => face((u * 2 - 1) * 0.97, 0.56 + v * 0.33, true, 0.009))
  panel(black, 36, 5, (u, v) => face((u * 2 - 1) * (0.96 - v * 0.1), 0.02 + v * 0.33, true, 0.015))
  if (mid) {
    if (id !== 4)
      for (let i = 0; i < 5; i++)
        line(
          dark,
          0.008,
          seq(20, (t) => face((t * 2 - 1) * (0.51 - i * 0.023), 0.14 + i * 0.094, false, 0.018)),
        )
    if (id !== 4)
      for (let i = -12; i <= 12; i++)
        line(black, 0.008, [face(i * 0.04, 0.12, false, 0.02), face(i * 0.034, 0.6, false, 0.02)])
    for (let i = -3; i <= 3; i++) box(dark, i * 0.166, 0.165, end - 0.128, 0.024, 0.175, 0.385, 0.008)
    const plate = mat('#ffffff', 0, 0.4)
    plate.map = canvasMap(256, 68, (c) => {
      c.fillStyle = '#101019'
      c.fillRect(0, 0, 256, 68)
      c.strokeStyle = '#999'
      c.strokeRect(3, 3, 250, 62)
      c.font = 'italic 900 38px Arial'
      c.textAlign = 'center'
      c.fillStyle = '#f8f7ef'
      c.fillText('VELOCITY', 128, 49)
    })
    add(new T.PlaneGeometry(0.48, 0.125), plate, 0, 0.508, end + 0.052)
    for (const s of [-1, 1])
      line(chrome, 0.009, [face(s * 0.047, 0.854, false, 0.02), face(0, 0.757, false, 0.022)])
  }
  for (const s of [-1, 1]) {
    const lens = (u: number, v: number, bias = 0) =>
      face(
        s * (0.455 + 0.509 * u + 0.05 * v * (1 - u)),
        (muscle ? 0.662 : 0.706) + 0.061 * u + v * (0.167 + 0.044 * u),
        false,
        0.023 + bias,
      )
    panel(black, 19, 4, (u, v) => lens(u, v))
    line(
      led,
      0.016,
      seq(20, (t) => lens(0.055 + t * 0.91, 0.26 + 0.55 * t ** 4, 0.012)),
    )
    line(
      led,
      0.012,
      seq(18, (t) => lens(0.16 + t * 0.76, 0.65 + 0.22 * t ** 4, 0.013)),
    )
    if (mid)
      for (let j = 0; j < 3; j++)
        line(chrome, 0.012, [lens(0.38 + j * 0.115, 0.41, 0.011), lens(0.439 + j * 0.115, 0.84, 0.011)])
    const flare = glow(style.lights, 1.25, 0.27, 0.6)
    flare.position.copy(lens(0.52, 0.44, 0.045))
    body.add(flare)
    flares.push(flare)
    panel(black, 16, 4, (u, v) =>
      face(s * (0.58 + 0.366 * u - 0.062 * v), 0.118 + v * (0.525 - 0.044 * u), false, 0.012),
    )
    if (mid)
      for (let j = 0; j < 3; j++)
        line(
          dark,
          0.015,
          seq(10, (t) => face(s * (0.587 + t * 0.32 - 0.02 * j), 0.201 + j * 0.115, false, 0.025)),
        )
    if (id === 1 || id === 3) {
      for (let j = 0; j < 2; j++) {
        const pos = face(s * (0.54 + j * 0.245), 0.726, true, 0.036)
        const ring = add(
          new T.TorusGeometry(id === 1 ? 0.078 : 0.064, 0.023, 7, 30),
          tail,
          pos.x,
          pos.y,
          pos.z,
        )
        ring.rotation.y = s * 0.22
      }
    } else if (muscle) {
      for (let j = 0; j < 3; j++)
        line(tail, 0.041, [
          face(s * (0.41 + j * 0.19), 0.616, true, 0.031),
          face(s * (0.475 + j * 0.19), 0.824, true, 0.031),
        ])
    } else if (id === 4)
      line(
        tail,
        0.029,
        seq(28, (t) => face(s * t * 0.961, 0.765 - t * 0.09, true, 0.036)),
      )
    else if (id === 5) {
      line(
        tail,
        0.022,
        seq(21, (t) => face(s * (0.29 + t * 0.652), 0.651 + 0.181 * t, true, 0.035)),
      )
      line(
        tail,
        0.015,
        seq(20, (t) => face(s * (0.29 + t * 0.65), 0.65 - 0.035 * t, true, 0.036)),
      )
    } else
      for (let j = 0; j < 2; j++)
        line(
          tail,
          0.019,
          seq(23, (t) => face(s * (0.24 + t * 0.7), 0.674 + 0.115 * j + t * 0.045, true, 0.031)),
        )
    line(reverse, 0.017, [face(s * 0.49, 0.4, true, 0.01), face(s * 0.65, 0.4, true, 0.01)])
    for (const q of [-1, 1]) {
      const x = s * (0.728 + q * 0.083)
      for (const [r, dz, m] of [
        [0.08, 0, chrome],
        [0.065, 0.006, black],
      ] as const) {
        const pipe = cyl(m, r, 0.232, x, 0.265, end - 0.1 + dz)
        pipe.rotation.set(Math.PI / 2, 0, 0)
      }
    }
    const flame = glow('#00beff', 0.68, 1.15, 1)
    flame.position.set(0.73 * s, 0.25, end + 0.23)
    body.add(flame)
    flames.push(flame)
    flame.visible = false
  }
  // Greenhouse with compound-curved windshield, tapered roof and framed quarter windows.
  const roofY = [1.334, 1.388, 1.408, 1.194, 1.26, 1.157][id]
  const knots = [
    [-1.016 + (muscle ? 0.25 : 0), 0.856 - (fast ? 0.07 : 0), 0.825],
    [-0.224 + (muscle ? 0.3 : fast ? -0.15 : 0), roofY - 0.048, 0.694],
    [0.085, roofY, 0.655],
    [fast ? 0.545 : 0.655, roofY - 0.024, 0.67],
    [fast ? 1.53 : 1.59, height(1.59) + 0.056, 0.861],
  ]
  if (muscle) {
    knots[2][0] = 0.29
    knots[3][0] = 0.885
    knots[4][0] = 1.43
  }
  if (id === 1) {
    knots[0][0] = -0.902
    knots[1][0] = -0.134
    knots[3][0] = 0.737
    knots[4][0] = 1.288
  }
  if (id === 4) {
    knots[0][0] = -1.31
    knots[1][0] = -0.474
    knots[3][0] = 0.405
    knots[4][0] = 1.793
  }
  if (id === 5) {
    knots[0][0] = -1.303
    knots[3][0] = 0.37
  }
  if (fast || muscle) knots[0][1] = height(knots[0][0]) + 0.016
  const curve = new T.CatmullRomCurve3(knots.map(([z, y, x]) => new V(x, y, z)))
  function roof(t: number, u: number) {
    const p = curve.getPoint(t)
    return new V(p.x * u, p.y + 0.038 - 0.072 * u * u, p.z + (0.124 - 0.242 * t) * u * u)
  }
  const sill = (t: number, s: number) => {
    const p = roof(t, s)
    return new V(s * width(p.z) * 0.912, top(p.z, 0.91) - 0.022, p.z)
  }
  const windowAt = (t: number, v: number, s: number) =>
    roof(t, s)
      .lerp(sill(t, s), v)
      .add(new V(0.022 * s * Math.sin(v * Math.PI), 0, 0))
  for (const [start, end, m] of [
    [0, 0.258, glass],
    [0.258, 0.693, fast ? black : paint],
    [0.693, 1, glass],
  ] as const) {
    panel(m, 26, 21, (u, v) => roof(mix(start, end, v), u * 2 - 1), cabin)
    if (style.stripes && start === 0.258)
      for (const s of [-1, 1])
        panel(
          black,
          4,
          14,
          (u, v) => roof(mix(start, end, v), s * (0.025 + u * 0.182)).add(new V(0, 0.005, 0)),
          cabin,
        )
  }
  for (const s of [-1, 1]) {
    panel(glass, 36, 8, (u, v) => windowAt(0.038 + 0.782 * u, v, s), cabin)
    panel(
      paint,
      18,
      8,
      (u, v) => windowAt(0.82 + 0.18 * u - 0.126 * v, v, s).add(new V(s * 0.006, 0, 0)),
      cabin,
    )
    line(
      paint,
      0.033,
      seq(38, (t) => roof(t, s)),
      cabin,
    )
    line(
      black,
      0.022,
      seq(30, (t) => sill(0.03 + t * 0.73, s)),
      cabin,
    )
    line(
      black,
      0.034,
      seq(8, (t) => windowAt(0.628 - 0.043 * t, t, s)),
      cabin,
    )
    line(
      paint,
      0.028,
      seq(14, (t) => windowAt(0.82 - 0.126 * t, t, s)),
      cabin,
    )
    line(black, 0.028, [new V(s * 0.86, 0.916, -0.589), new V(s * 1.094, 1.009, -0.562)])
    box(black, 1.105 * s, 1.004, -0.55, 0.25, 0.108, 0.156, 0.05)
    box(paint, 1.108 * s, 1.038, -0.56, 0.247, 0.062, 0.152, 0.03)
    box(chrome, 1.115 * s, 1.016, -0.473, 0.19, 0.068, 0.014, 0.006)
    if (wing) box(dark, s * 0.622, 1.019, 1.943, 0.044, 0.34, 0.126, 0.015).rotation.x = 0.31
    if (hi) box(black, s * 0.43, 0.871, 0.52, 0.53, 0.59, 0.26, 0.08, inside)
  }
  if (muscle) {
    box(paint, 0, 0.982, -1.475, 0.763, 0.122, 0.854, 0.054)
    box(black, 0, 0.98, -1.905, 0.633, 0.066, 0.017, 0.008)
  }
  if (id === 5)
    for (const side of [-1, 1])
      box(dark, 0.32 * side, 1.021, 1.32, 0.098, 0.116, 1.28, 0.042).rotation.x = 0.2
  if (wing) {
    box(black, 0, 1.184, 2.01, 2.072, 0.062, 0.267, 0.03).rotation.x = 0.13
    for (const s of [-1, 1]) box(paint, s * 1.023, 1.205, 2, 0.027, 0.146, 0.293, 0.011)
  } else
    line(
      paint,
      0.024,
      seq(32, (t) => face((t * 2 - 1) * 0.92, 1, true, 0.015)),
    )
  if (hi) {
    box(black, 0, 0.798, -0.744, 1.74, 0.21, 0.381, 0.08, inside)
    const wheel = add(new T.TorusGeometry(0.166, 0.022, 8, 44), rubber, -0.375, 0.895, -0.429, inside)
    wheel.rotation.x = -0.29
    box(dark, -0.375, 0.87, -0.429, 0.26, 0.085, 0.049, 0.02, inside)
    box(black, 0, 0.91, -0.61, 0.338, 0.17, 0.047, 0.014, inside)
  }
  mergeGroup(body)
  mergeGroup(cabin)
  mergeGroup(inside)
  // Wheels use separate yaw and roll axes. The calipers stay fixed as the disc turns.
  for (const s of [-1, 1])
    for (const z of [-wheelZ, wheelZ]) {
      const pivot = new T.Group(),
        roll = new T.Group()
      pivot.position.set(s * (width(z) - 0.178), R, z)
      group.add(pivot)
      pivot.add(roll)
      wheels.push(pivot)
      tires.push(roll)
      const ring = (m: Mat, r: number, thick: number, x: number) => {
        const o = add(new T.TorusGeometry(r, thick, hi ? 10 : 5, hi ? 56 : 26), m, s * x, 0, 0, roll)
        o.rotation.y = Math.PI / 2
      }
      cyl(rubber, R, 0.27, 0, 0, 0, roll)
      ring(rubber, R - 0.04, 0.04, 0.113)
      cyl(black, R - 0.057, 0.291, 0, 0, 0, roll)
      ring(rim, R - 0.067, 0.014, 0.151)
      cyl(disc, R - 0.114, 0.023, s * 0.147, 0, 0, roll)
      if (hi) {
        ring(dark, R - 0.046, 0.003, 0.151)
        ring(dark, R - 0.031, 0.003, 0.152)
        ring(chrome, R - 0.082, 0.003, 0.162)
        for (let i = 0; i < 26; i++) {
          const a = (i * Math.PI) / 13
          cyl(black, 0.006, 0.004, s * 0.161, 0.227 * Math.cos(a), 0.227 * Math.sin(a), roll, 6)
        }
        box(red, s * 0.162, 0, 0.186, 0.039, 0.233, 0.084, 0.017, pivot)
      }
      const count = [5, 8, 11][style.rim]
      for (let i = 0; i < count; i++) {
        const a = (i * Math.PI * 2) / count
        for (const j of style.rim === 0 ? [-1, 1] : [0]) {
          const spoke = box(
            rim,
            s * 0.179,
            0.169 * Math.cos(a) + j * 0.027 * Math.sin(a),
            0.169 * Math.sin(a) - j * 0.027 * Math.cos(a),
            0.036,
            0.28,
            style.rim === 1 ? 0.051 : 0.029,
            hi ? 0.008 : 0,
            roll,
          )
          spoke.rotation.x = a - j * 0.247
        }
        if (hi) cyl(chrome, 0.009, 0.014, s * 0.209, 0.049 * Math.cos(a), 0.049 * Math.sin(a), roll, 8)
      }
      cyl(rim, 0.077, 0.052, s * 0.175, 0, 0, roll)
      cyl(black, 0.036, 0.02, s * 0.202, 0, 0, roll)
      ring(chrome, 0.025, 0.003, 0.213)
      mergeGroup(roll)
    }
  const shadow = (color: string, w: number, h: number, opacity: number, y: number) => {
    const plane = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: halo(),
        color,
        transparent: true,
        depthWrite: false,
        opacity,
        toneMapped: false,
      }),
    )
    plane.rotation.x = -Math.PI / 2
    plane.position.y = y
    group.add(plane)
    return plane
  }
  shadow('#030105', 7.3, 13.9, 1.8, 0.012)
  shadow('#000000', 4.7, 9, 2, 0.014)
  for (const w of wheels) {
    const a = shadow('#000000', 1.3, 1.83, 1.45, 0.021)
    a.position.x = w.position.x
    a.position.z = w.position.z
  }
  if (style.glow) shadow(style.glow, 5.8, 9.4, 0.88, 0.017)
  return { group, body, inside, cabin, tires, wheels, led, reverse, tail, flares, flames }
}
export type Model = ReturnType<typeof vehicle>
