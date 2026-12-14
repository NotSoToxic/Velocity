import { createRoot } from 'react-dom/client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useMemo, useEffect, useRef } from 'react'
import { useTexture, useProgress } from '@react-three/drei'
import { Studio, environment } from './game/rendering/Studio'
import { useGame, set } from './stores/game'
import R from '@dimforge/rapier3d-compat'
import { Menus, Logo } from './components/Menus'
import { bind } from './game/controls'
import { audio } from './game/audio/mixer'
import { ratios, handheld } from './config/graphics'
import './ui.css'
const physics = R.init()
function Scene() {
  const tex = useTexture((window as Window & { velocityCoast?: string }).velocityCoast || './coast.png')
  const hdr = useMemo(() => environment(tex.image as HTMLImageElement), [tex])
  const race = useGame((s) => s.race),
    prefs = useGame((s) => s.profile.settings)
  const setDpr = useThree((s) => s.setDpr)
  const perf = useRef({ elapsed: 0, n: 0, dpr: 1 })
  useEffect(() => {
    physics.then(() => set({ ready: true }))
    return () => hdr.dispose()
  }, [hdr])
  useEffect(() => {
    perf.current.dpr = Math.min(devicePixelRatio, ratios[prefs.quality])
    setDpr(perf.current.dpr)
  }, [prefs.quality, prefs.auto, race])
  useFrame((_, dt) => {
    audio.update()
    if (!prefs.auto || !race) return
    const p = perf.current
    p.elapsed += dt
    p.n++
    if (p.elapsed > 3) {
      const fps = p.n / p.elapsed,
        ratio = Math.max(
          0.65,
          Math.min(
            devicePixelRatio,
            ratios[prefs.quality],
            p.dpr + (fps < 37 ? -0.14 : fps > 57 ? 0.065 : 0),
          ),
        )
      if (p.dpr !== ratio) {
        setDpr(ratio)
        p.dpr = ratio
      }
      p.elapsed = p.n = 0
    }
  })
  return (
    <>
      <primitive attach="environment" object={hdr} />
      {race ? <Circuit race={race} /> : <Studio />}
    </>
  )
}
import { Circuit } from './game/rendering/Circuit'
function Loading() {
  const { progress } = useProgress()
  return (
    <div className="loading">
      <Logo />
      <p>Sunset Coast · {handheld() ? 'Hold Gas to accelerate' : 'W to accelerate, Shift for nitro'}</p>
      <progress value={progress} max={100} />
      <b>{Math.round(progress)}%</b>
    </div>
  )
}
function App() {
  const ready = useGame((s) => s.ready)
  const mobile = useMemo(handheld, [])
  useEffect(bind, [])
  return (
    <>
      <Canvas
        shadows
        gl={{
          antialias: !mobile,
          alpha: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
        }}
        dpr={mobile ? 1 : [1, 1.5]}
        fallback={<p>VELOCITY requires a WebGL 2 browser.</p>}
      >
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </Canvas>
      <Menus />
      {!ready && <Loading />}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && !('velocityCoast' in window) && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(console.warn)
