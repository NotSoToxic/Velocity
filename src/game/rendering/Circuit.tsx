import { collisionFX } from './collisions'
import type { Impact } from '../physics/contact'
import * as T from 'three'
import { useMemo, useRef, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ChromaticAberration } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { vehicle, type Model } from '../vehicles/model'
import { stock } from '../../config/vehicles'
import { get, useGame, finish, set } from '../../stores/game'
import { controls, vibrate } from '../controls'
import { audio } from '../audio/mixer'
import { world } from './world'
import { effects } from './effects'
import { dispose, V } from './geometry'
import { Race, sample, type Frame } from '../engine/Race'
import { clamp } from '../../config/physics'
export const photo = { angle: -0.72, zoom: 1, height: 0, save: false }
export const playback = { time: 0, playing: true, speed: 1 }
const basis = new T.Matrix4()
function pose(m: Model, r: Race, data: Frame, spin: number) {
  const [s, x, yaw, v, steer] = data
  const { pos, dir, side, up } = r.road.at(s)
  m.group.position.copy(pos.addScaledVector(side, x).addScaledVector(up, 0.038))
  m.group.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, dir.negate()))
  m.group.rotateY(-yaw)
  m.wheels[0].rotation.y = m.wheels[2].rotation.y = -steer * 0.29
  for (const t of m.tires) t.rotation.x = -spin
}
function rig(r: Race, q: number) {
  const { group, sky, buildings } = world(r, q)
  const pool: Model[] = [],
    rain = r.config.weather === 'Rain',
    fx = effects(q, rain)
  const collision = collisionFX(q, r.road)
  group.add(fx.group, collision.group)
  let recoil: Impact | null = null,
    age = 1,
    lastPlayback = 0
  function strike(c: Impact, live = true) {
    recoil = c
    age = 0
    collision.burst(c)
    audio.hit(c)
    if (live) vibrate(c.intensity)
  }
  const create = () => {
    const d = r.all[pool.length]
    const m = vehicle(
      d.id,
      d.n ? stock(d.id) : get().profile.styles[d.id],
      d.n ? (q >= 2 && !r.traffic ? 1 : 0) : q < 2 ? 1 : 2,
    )
    pool.push(m)
    group.add(m.group)
  }
  while (pool.length < r.all.length) create()
  const ghost = r.config.mode === 1 ? vehicle(r.player.id, stock(r.player.id), 0) : null
  if (ghost) {
    ghost.group.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        o.material.transparent = true
        o.material.opacity = 0.19
        o.material.depthWrite = false
      }
    })
    group.add(ghost.group)
  }
  const hemi = new T.HemisphereLight('#fff2e8', '#e4ad9a', 1.36)
  const sun = new T.DirectionalLight('#ffc696', 3.2)
  sun.castShadow = q > 0
  sun.shadow.mapSize.setScalar(q > 2 ? 2048 : q === 1 ? 512 : 1024)
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 138 })
  sun.shadow.normalBias = 0.044
  sun.shadow.bias = -0.00024
  const beam = new T.SpotLight('#fff0d5', 138, 66, 0.54, 0.59, 1.42)
  beam.color.set(get().profile.styles[r.player.id].lights)
  const boost = new T.PointLight('#00aeff', 0, 5)
  group.add(sun, sun.target, hemi, beam, beam.target, boost)
  const fog = new T.FogExp2('#ffc68a', 0.003),
    blue = new T.Color('#223359')
  const daytime = new T.Color(r.config.weather === 'Sunset' ? '#ffbf90' : rain ? '#8b9da3' : '#c4d7df')
  const camTarget = new V(),
    camLoc = new V(),
    previousPos = new V()
  let prevCam = -1,
    prevPage = '',
    elapsed = 0
  const aberration = new T.Vector2()
  function frame(camera: T.PerspectiveCamera, gl: T.WebGLRenderer, delta: number) {
    if (get().race !== r) return
    const game = get(),
      page = game.page
    const replay = page === 'replay',
      still = page === 'photo'
    const dt = Math.min(delta, 0.065)
    if (page === 'drive') {
      const c = controls()
      r.advance(delta, c)
      if (r.done) finish(r)
    } else if (page === 'pause') controls()
    if (replay && playback.playing) {
      playback.time += delta * playback.speed
      if (playback.time > r.time) playback.time = r.replay[0]?.time || 0
    }
    if (replay && playback.playing && playback.time - lastPlayback < 0.28) {
      for (const c of r.contacts.history)
        if (c.time > lastPlayback && c.time <= playback.time) strike(c, false)
    }
    lastPlayback = replay ? playback.time : 0
    const p = r.player,
      recorded = replay ? sample(r.replay, playback.time) : undefined
    const [s, x, yaw, speed] = recorded || [p.s, p.x, p.yaw, p.v]
    const night = r.light,
      cam = game.rear ? 5 : game.cam,
      road = r.road
    const active = page === 'drive' || replay
    const inside = road.inTunnel(s)
    elapsed += active ? dt : 0
    sky.uniforms.clock.value = elapsed
    sky.uniforms.night.value = night
    sky.sky.position.copy(camera.position)
    if (page === 'drive') r.config.assist = game.profile.settings.assist
    for (const mat of buildings) mat.emissiveIntensity = 0.28 + night * 1.96
    fog.color.copy(daytime).lerp(blue, night)
    fog.density = (r.config.weather === 'Fog' ? 0.0098 : rain ? 0.0073 : 0.00252) + night * 0.00122
    const { pos, dir, up, side } = road.at(s)
    pos.addScaledVector(side, x)
    sun.position.copy(pos).add(new V(-28, 43, -47))
    sun.target.position.copy(pos)
    sun.intensity = (inside ? 0.38 : rain ? 0.81 : 2.62) * (1 - night * 0.91)
    hemi.intensity = inside ? 0.59 : 1.43 - night * 0.91
    hemi.color.set('#fff1f4').lerp(new T.Color('#8eafff'), night)
    gl.toneMappingExposure = 0.88 + night * 0.27
    beam.visible = p.lights
    beam.position.copy(pos).addScaledVector(dir, 1.95).addScaledVector(up, 0.72)
    beam.target.position.copy(road.point(s + 23, x + yaw * 12, 0.11))
    boost.position.copy(pos).addScaledVector(dir, -2.69).addScaledVector(up, 0.34)
    boost.intensity = p.boost * 11
    aberration.set(0.00098 * p.boost, 0.00041 * p.boost)
    while (pool.length < r.all.length) create()
    for (let i = 0; i < pool.length; i++) {
      const m = pool[i],
        d = r.all[i],
        f = replay ? sample(r.replay, playback.time, i) : undefined
      const dist = road.delta(f?.[0] ?? d.s, s)
      if (i && ((!replay && d.finish) || (replay && !f) || Math.abs(dist) > [125, 196, 262, 340][q])) {
        m.group.visible = false
        continue
      }
      m.group.visible = !!i || still || cam !== 4
      m.cabin.visible = !!i || still || cam !== 3
      m.inside.visible = !i && cam === 3 && !still
      pose(m, r, f ?? [d.s, d.x, d.yaw, d.v, d.steer], f ? f[0] / 0.37 : d.spin)
      m.body.rotation.z = -d.steer * Math.min(0.044, Math.abs(d.v) * 0.001)
      m.body.rotation.x = d.accel * 0.002
      m.body.position.y = Math.sin(d.s * 0.87) * Math.min(0.014, Math.abs(d.v) * 0.0002)
      m.tail.emissiveIntensity = d.brake ? 5.3 : 1.3
      m.reverse.emissiveIntensity = d.v < -0.3 ? 3 : 0
      m.led.emissiveIntensity = d.lights ? 3 : 0
      m.led.color.set(d.lights ? m.led.emissive : '#24282c')
      for (const l of m.flares) l.visible = d.lights
      for (const l of m.flames) {
        l.visible = d.boost > 0.09
        l.scale.y = d.boost * (0.74 + Math.random() * 0.67)
      }
    }
    if (ghost) {
      const f = sample(r.ghost, r.time)
      ghost.group.visible = !!f
      if (f) pose(ghost, r, f, f[0] / 0.37)
    }
    const velocity = Math.abs(speed),
      close = cam === 1,
      behind = cam === 5
    const portrait = clamp((1 - camera.aspect) * 1.8, 0, 1)
    const dist = (close ? 5.61 : 7.68) + portrait * 1.42 + Math.min(1.43, velocity / 58) + p.boost * 0.51
    const h = (close ? 1.99 : 3.05) + portrait * 0.68 + velocity * 0.002
    const lateral = clamp(
      x - yaw * dist * 0.48,
      -road.width - road.spur(s - dist) + 0.75,
      road.width - 0.75,
    )
    let location = road.point(s - dist, lateral, h),
      look = road.point(s + 10.5, x + yaw * 7, 0.59)
    if (behind) {
      location = road.point(s + 7.1, x, 2.48)
      look = road.point(s - 8, x, 0.745)
    }
    if (cam >= 2 && cam < 5) {
      const cockpit = cam === 3
      location = pos
        .clone()
        .addScaledVector(dir, cockpit ? 0.115 : cam === 2 ? 1.08 : 2.49)
        .addScaledVector(up, cockpit ? 1.165 : cam === 2 ? 1.17 : 0.46)
        .addScaledVector(side, cockpit ? -0.37 : 0)
      look = road.point(s + 19, x + yaw * 12, cockpit ? 0.42 : 0.15)
    }
    if (still) {
      location = pos
        .clone()
        .addScaledVector(up, clamp(1.53 + photo.height, 0.35, 6.7))
        .addScaledVector(dir, Math.cos(photo.angle) * 6.41 * photo.zoom)
        .addScaledVector(side, Math.sin(photo.angle) * 6.41 * photo.zoom)
      look = pos.clone().addScaledVector(up, 0.77)
    }
    const shake = active && !still ? velocity * 0.00016 + p.boost * 0.014 : 0
    location.y += shake * (Math.random() - 0.5)
    const cut =
      prevCam === -1 ||
      still ||
      prevCam !== cam ||
      prevPage === 'photo' ||
      cam >= 2 ||
      camLoc.distanceTo(location) > 12
    const ease = cut ? 1 : 1 - Math.exp(-dt * 12)
    // Advance the camera by the car's displacement before smoothing its relative pose.
    if (!cut && active) {
      camLoc.add(pos).sub(previousPos)
      camTarget.add(pos).sub(previousPos)
    }
    previousPos.copy(pos)
    camLoc.lerp(location, ease)
    camTarget.lerp(look, ease)
    camera.position.copy(camLoc)
    camera.up.set(0, 1, 0).lerp(up, 0.48)
    camera.lookAt(camTarget)
    if (!still && cam < 2) camera.rotateZ(-p.steer * 0.012)
    if (active) {
      if (recoil && age < 0.51 && game.profile.settings.kick !== false) {
        const strength = recoil.intensity * Math.exp(-age * 8) * (cam >= 2 ? 0.46 : 1)
        const spring = Math.cos(age * 36) * strength
        camera.translateX(-recoil.side * 0.115 * spring)
        camera.translateY(Math.sin(age * 61 + 0.6) * strength * 0.067)
        camera.translateZ(-recoil.front * 0.19 * spring)
        camera.rotateZ(-recoil.side * 0.034 * spring)
        camera.rotateX(-0.021 * spring)
        age += dt
      }
      if (!replay && game.profile.settings.kick !== false)
        camera.rotateZ(Math.sin(r.time * 68) * r.contacts.scrape * 0.005)
    }
    collision.update(p, r.contacts, active ? dt : 0, replay)
    const fov = still
      ? 41 + portrait * 41
      : (cam === 3 ? 74 : cam === 1 ? 60 : 56) + velocity * 0.135 + p.boost * 7 + portrait * 12
    camera.fov = T.MathUtils.lerp(camera.fov, fov, prevCam === -1 ? 1 : 1 - Math.exp(-dt * 7))
    camera.near = 0.055
    camera.far = 1800
    camera.clearViewOffset()
    if (portrait > 0 && cam < 2 && !still) {
      const w = gl.domElement.clientWidth,
        h = gl.domElement.clientHeight
      camera.setViewOffset(w, h, 0, h * 0.074 * portrait, w, h)
    }
    camera.updateProjectionMatrix()
    prevCam = cam
    prevPage = page
    fx.update(p, road, active ? dt : 0, camera.position)
    if (photo.save) {
      photo.save = false
      requestAnimationFrame(() => {
        const a = document.createElement('a')
        a.download = 'Velocity-' + Date.now() + '.png'
        a.href = gl.domElement.toDataURL()
        a.click()
      })
    }
  }
  return {
    group,
    frame,
    strike,
    fog,
    aberration,
    dispose() {
      sun.shadow.dispose()
      dispose(group)
    },
  }
}
export function Circuit({ race }: { race: Race }) {
  const q = useGame((s) => s.profile.settings.quality)
  const scene = useThree((s) => s.scene)
  const render = useMemo(() => rig(race, q), [race, q])
  useEffect(() => {
    race.event = audio.cue
    race.contacts.emit = render.strike
    scene.fog = render.fog
    return () => {
      scene.fog = null
      race.contacts.emit = () => {}
      render.dispose()
    }
  }, [render])
  useFrame(({ camera, gl }, dt) => render.frame(camera as T.PerspectiveCamera, gl, dt))
  return (
    <>
      <primitive object={render.group} />
      {q >= 2 && (
        <EffectComposer multisampling={q === 3 ? 4 : 2}>
          <Bloom mipmapBlur luminanceThreshold={1.32} intensity={0.24} levels={5} />
          <ChromaticAberration
            offset={render.aberration}
            radialModulation
            modulationOffset={0.12}
            blendFunction={BlendFunction.NORMAL}
          />
        </EffectComposer>
      )}
    </>
  )
}
