import { cars, stock } from '../config/vehicles'
import { recommended } from '../config/graphics'
import type { Tape } from '../game/engine/Race'
export type RecordRow = {
  car: number
  track: number
  mode: number
  time: number
  place: number
  score: number
  lap: number
  earned: number
  date: number
  trap: number
}
function initial() {
  return {
    name: 'Driver',
    car: 0,
    owned: [0, 1, 2],
    styles: cars.map((_, i) => stock(i)),
    credits: 25000,
    xp: 0,
    career: 0,
    history: [] as RecordRow[],
    best: {} as Record<string, number>,
    badges: [] as string[],
    daily: '',
    settings: {
      quality: recommended(),
      auto: true,
      volumes: [0.64, 0.22, 0.62, 0.7, 0.45, 0.86],
      assist: 0.84,
      touchMode: 0,
      map: true,
      tilt: false,
      kick: true,
      vibration: true,
    },
  }
}
export type Profile = ReturnType<typeof initial>
const key = 'velocity.profile.1'
export const storage = {
  read(): Profile {
    const base = initial()
    try {
      const saved = JSON.parse(localStorage.getItem(key)!)
      if (!saved) return base
      const volumes = base.settings.volumes.map((v, i) => saved.settings?.volumes?.[i] ?? v)
      return { ...base, ...saved, settings: { ...base.settings, ...saved.settings, volumes } }
    } catch {
      return base
    }
  },
  save(p: Profile) {
    try {
      localStorage.setItem(key, JSON.stringify(p))
      return true
    } catch {
      return false
    }
  },
  async ghost(track: number, tape?: Tape): Promise<Tape> {
    return new Promise<Tape>((resolve, reject) => {
      const req = indexedDB.open('velocity.ghosts', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('laps')
      req.onerror = () => reject(req.error)
      req.onsuccess = () => {
        const db = req.result,
          tx = db.transaction('laps', tape ? 'readwrite' : 'readonly'),
          s = tx.objectStore('laps')
        const op = tape ? s.put(tape, track) : s.get(track)
        tx.oncomplete = () => {
          db.close()
          resolve(tape || op.result || [])
        }
        tx.onabort = () => {
          db.close()
          reject(tx.error)
        }
      }
    }).catch(() => [])
  },
}
export function daily() {
  const date = new Date(),
    key = date.toLocaleDateString('en-CA'),
    track = date.getDate() % 3
  return { key, track, speed: 135 + (date.getDate() % 6) * 10 }
}
