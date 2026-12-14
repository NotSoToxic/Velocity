import { get, set, go, settings } from '../../stores/game'
import { clamp } from '../../config/physics'
import { audio } from '../audio/mixer'
export const keys = new Set<string>(),
  touch = new Map<number, string>()
let tilt = 0,
  previous: number[] = []
export function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else if (document.documentElement.requestFullscreen)
    document.documentElement.requestFullscreen().catch(() => {})
}
export function back() {
  const { page, origin, mode } = get()
  if (page === 'drive') go('pause')
  else if (page === 'pause') go('drive')
  else if (page === 'replay') go('results')
  else if (page === 'photo') go('pause')
  else if (page === 'help' || page === 'settings') go(origin)
  else if (page === 'setup' && mode === 5) go('career')
  else if (page !== 'home') go('home')
}
export function action(code: string) {
  const { race, page, cam, map } = get()
  if (code === 'Escape') back()
  if (code === 'KeyF') fullscreen()
  if (page === 'drive' || page === 'replay') {
    if (code === 'KeyC') set({ cam: (cam + 1) % 6 })
    if (code === 'KeyB') set({ rear: true })
    if (page !== 'drive' || !race) return
    if (code === 'KeyH') race.player.lights = !race.player.lights
    if (code === 'KeyR') race.recover()
    if (code === 'KeyM') {
      set({ map: !map })
      settings({ map: !map })
    }
  }
}
export function bind() {
  function down(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    audio.start()
    if (
      get().page === 'drive' &&
      ['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)
    )
      e.preventDefault()
    keys.add(e.code)
    if (!e.repeat) action(e.code)
  }
  function up(e: KeyboardEvent) {
    keys.delete(e.code)
    if (e.code === 'KeyB') set({ rear: false })
  }
  function blur() {
    keys.clear()
    touch.clear()
    if (get().page === 'drive') go('pause')
  }
  function start(e: PointerEvent) {
    audio.start()
    if ((e.target as Element)?.closest('button:not(.pedal)')) audio.cue('button')
  }
  function unlock() {
    audio.start()
  }
  function hidden() {
    if (document.hidden) blur()
  }
  function clearTouch() {
    touch.clear()
    tilt = 0
  }
  window.addEventListener('touchend', unlock, { passive: true })
  document.addEventListener('visibilitychange', hidden)
  window.addEventListener('orientationchange', clearTouch)
  function orientation(e: DeviceOrientationEvent) {
    if (!get().profile.settings.tilt) return
    const angle = screen.orientation?.angle ?? window.orientation ?? 0
    const degrees = angle === 90 ? e.beta : angle === 270 || angle === -90 ? -(e.beta ?? 0) : e.gamma
    const value = clamp((degrees ?? 0) / 28, -1, 1)
    tilt += ((Math.abs(value) > 0.085 ? value : 0) - tilt) * 0.28
  }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  window.addEventListener('pointerdown', start)
  window.addEventListener('deviceorientation', orientation)
  return () => {
    window.removeEventListener('touchend', unlock)
    document.removeEventListener('visibilitychange', hidden)
    window.removeEventListener('orientationchange', clearTouch)
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', blur)
    window.removeEventListener('pointerdown', start)
    window.removeEventListener('deviceorientation', orientation)
  }
}
export function controls() {
  const pressed = (...c: string[]) => Number(c.some((k) => keys.has(k) || [...touch.values()].includes(k)))
  const pad = navigator.getGamepads?.()?.[0],
    btn = (n: number) => pad?.buttons[n]?.value || 0
  for (const [i, key] of [
    [3, 'KeyC'],
    [9, 'Escape'],
    [2, 'KeyR'],
    [4, 'KeyB'],
  ] as const) {
    if (btn(i) > 0.5 && !previous[i]) action(key)
    if (i === 4 && previous[i] && !btn(i)) set({ rear: false })
    previous[i] = Number(btn(i) > 0.5)
  }
  const analog = pad?.axes[0] || 0
  return {
    gas: Math.max(btn(7), pressed('KeyW', 'ArrowUp'), Number([...touch.values()].includes('ShiftLeft'))),
    brake: Math.max(btn(6), pressed('KeyS', 'ArrowDown')),
    steer:
      pressed('KeyD', 'ArrowRight') -
      pressed('KeyA', 'ArrowLeft') +
      (Math.abs(analog) > 0.12 ? analog : 0) +
      (get().profile.settings.tilt ? tilt : 0),
    hand: !!(pressed('Space') || btn(0)),
    boost: !!(pressed('ShiftLeft', 'ShiftRight') || btn(1)),
  }
}
export function vibrate(strength: number) {
  if (!get().profile.settings.vibration) return
  if (touch.size && typeof navigator.vibrate === 'function')
    navigator.vibrate(Math.round(12 + strength * 54))
  navigator
    .getGamepads?.()?.[0]
    ?.vibrationActuator?.playEffect?.('dual-rumble', {
      duration: 66 + strength * 188,
      strongMagnitude: strength,
      weakMagnitude: Math.sqrt(strength),
    })
    .catch(() => {})
}
