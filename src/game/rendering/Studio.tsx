import * as T from 'three'
import { useMemo, useEffect, useRef } from 'react'
import { useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { vehicle } from '../vehicles/model'
import { dispose, V } from './geometry'
import { useGame } from '../../stores/game'
export const orbit = { angle: 0, height: 0, zoom: 1 }
export function environment(img: HTMLImageElement) {
  const w = 1024,
    h = 512,
    c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  for (let i = 0; i < 3; i++) ctx.drawImage(img, (i * w) / 3, 114, w / 3, 276)
  const source = ctx.getImageData(0, 0, w, h).data
  const data = new Uint16Array(w * h * 4)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const y = (j - h / 2) / h,
        x = i / w,
        idx = (j * w + i) * 4
      for (let k = 0; k < 3; k++) {
        const sky = [0.72, 0.86, 1.25][k]
        let a = source[idx + k] / 255
        let f =
          y < -0.27
            ? sky * 0.94
            : y < -0.15
              ? sky * 0.78 + a * a
              : y < 0.018
                ? 0.08 + 3.05 * a * a
                : 0.055 + 0.57 * a * a
        if (y > -0.43 && y < -0.38) f += sky * 0.65
        if (y < -0.041 && y > -0.092 && x > 0.34 && x < 0.54) f += 2.4
        if (y < -0.047 && y > -0.104 && x > 0.63 && x < 0.84) f += 1.8
        if (y < -0.014 && y > -0.18 && x > 0.059 && x < 0.076) f += 3.4
        if (y < -0.018 && y > -0.245 && x > 0.88 && x < 0.894) f += 3.4
        if (y > 0.018 && y < 0.025) f += 0.15
        data[idx + k] = T.DataUtils.toHalfFloat(f)
      }
      data[idx + 3] = T.DataUtils.toHalfFloat(1)
    }
  const tex = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType)
  tex.mapping = T.EquirectangularReflectionMapping
  tex.flipY = true
  tex.needsUpdate = true
  return tex
}
export function Studio() {
  const id = useGame((s) => s.preview),
    style = useGame((s) => s.profile.styles[id]),
    page = useGame((s) => s.page)
  const quality = useGame((s) => s.profile.settings.quality)
  const model = useMemo(() => vehicle(id, style, quality === 0 ? 1 : 2), [id, style, quality])
  const { camera, gl } = useThree(),
    t = useRef(0),
    smooth = useRef({ ...orbit })
  useEffect(() => () => dispose(model.group), [model])
  useEffect(() => {
    orbit.angle = 0
    orbit.zoom = 1
    orbit.height = 0
  }, [page])
  useFrame((_, delta) => {
    const cam = camera as T.PerspectiveCamera
    const w = gl.domElement.clientWidth,
      h = gl.domElement.clientHeight,
      aspect = w / h,
      tall = aspect < 0.89,
      garage = page === 'garage',
      setup = page === 'setup'
    t.current += Math.min(0.06, delta)
    const ease = 1 - Math.exp(-delta * 9)
    const current = smooth.current
    current.angle += (orbit.angle - current.angle) * ease
    current.height += (orbit.height - current.height) * ease
    current.zoom += (orbit.zoom - current.zoom) * ease
    const a = -0.815 + 0.065 * Math.sin(t.current * 0.24) + current.angle
    const radius = 8.95 * current.zoom
    const size = tall
      ? Math.min(0.86, 0.78 / aspect)
      : garage || setup
        ? Math.min(0.53, 1.12 / aspect)
        : Math.min(0.63, 1.13 / aspect)
    cam.fov = (2 * Math.atan(2.38 / (8.95 * size * aspect)) * 180) / Math.PI
    cam.position.set(
      Math.sin(a) * radius,
      (1.688 + 0.09 * Math.sin(0.38 * t.current) + current.height) * current.zoom,
      -Math.cos(a) * radius,
    )
    cam.lookAt(0, 0.663, 0)
    cam.near = 0.05
    cam.far = 1500
    cam.setViewOffset(
      w,
      h,
      -w * (tall ? 0 : garage || setup ? 0.176 : 0.163),
      -h * (tall ? (garage || setup ? -0.216 : -0.081) : 0.086),
      w,
      h,
    )
    cam.updateProjectionMatrix()
    model.group.visible = true
    gl.toneMappingExposure = 0.88
  })
  return (
    <>
      <hemisphereLight args={['#ffe7e6', '#837e98', 0.72]} />
      <directionalLight color="#ffdcca" intensity={1.67} position={[-6, 4, -7]} />
      <directionalLight color="#ffc179" intensity={4.5} position={[4, 2, 3]} />
      <primitive object={model.group} />
    </>
  )
}
