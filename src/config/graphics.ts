import { useSyncExternalStore } from 'react'
export const presets = ['Low', 'Medium', 'High', 'Ultra']
export const ratios = [0.78, 1, 1.35, 1.8]
const phone = () =>
  matchMedia('(any-pointer: coarse), (max-width: 600px), (max-height: 500px) and (max-width: 1060px)')
export const handheld = () => navigator.maxTouchPoints > 0 || phone().matches
export const recommended = () => (navigator.hardwareConcurrency < 5 ? 0 : handheld() ? 1 : 2)
function listen(update: () => void) {
  const media = phone()
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}
export function useTouch(mode: number) {
  const auto = useSyncExternalStore(listen, handheld)
  return mode === 0 ? auto : mode === 1
}
