import { create } from 'zustand'
import { storage, daily, type Profile, type RecordRow } from '../services/storage'
import { Race, type Options } from '../game/engine/Race'
import { tracks, events } from '../config/tracks'
export type Page =
  | 'home'
  | 'play'
  | 'setup'
  | 'garage'
  | 'settings'
  | 'records'
  | 'profile'
  | 'career'
  | 'drive'
  | 'pause'
  | 'results'
  | 'photo'
  | 'replay'
  | 'help'
type State = {
  page: Page
  profile: Profile
  race: Race | null
  preview: number
  mode: number
  track: number
  weather: string
  level: number
  cam: number
  rear: boolean
  map: boolean
  ready: boolean
  saved: boolean
  report: RecordRow | null
  origin: Page
  event: number
}
const profile = storage.read()
export const useGame = create<State>(() => ({
  page: 'home',
  profile,
  race: null,
  preview: profile.car,
  mode: 0,
  track: 0,
  weather: 'Sunset',
  level: 0,
  cam: 0,
  rear: false,
  map: profile.settings.map,
  ready: false,
  saved: true,
  report: null,
  origin: 'home',
  event: 0,
}))
export const get = useGame.getState,
  set = useGame.setState
export function save(patch: Partial<Profile>) {
  const profile = { ...get().profile, ...patch }
  set({ profile, saved: storage.save(profile) })
}
export function settings(patch: Partial<Profile['settings']>) {
  save({ settings: { ...get().profile.settings, ...patch } })
}
export function go(page: Page) {
  if (page === 'home') {
    const race = get().race
    set({ race: null, preview: get().profile.car, origin: 'home' })
    race?.dispose()
  }
  set({ page, rear: false })
}
export function setup(mode: number, event = 0) {
  const track = mode === 5 ? event % 3 : get().track
  set({ mode, track, event, weather: tracks[track].weather, page: 'setup', preview: get().profile.car })
}
export function start(restart = false) {
  const { race: prev, profile: p, mode, track, weather, level, event } = get(),
    car = p.car
  const cfg: Options =
    restart && prev
      ? prev.config
      : {
          mode,
          track,
          weather,
          level: mode === 5 ? Math.floor(event * 0.6) : level,
          car,
          mods: p.styles[car].mods,
          name: p.name,
          assist: p.settings.assist,
          event,
        }
  const race = new Race(cfg)
  if (cfg.mode === 1) storage.ghost(cfg.track).then((t) => (race.ghost = t))
  prev?.dispose()
  set({ race, page: 'drive', rear: false, cam: 0, report: null })
}
export function finish(r: Race) {
  if (get().report || get().race !== r) return
  const { profile: p } = get(),
    { mode, track, car, event } = r.config,
    place = r.liveRank
  const lap = Math.min(...r.player.laps) || 0,
    best = { ...p.best }
  if (isFinite(lap) && lap < (best[track] || Infinity)) best[track] = lap
  if (mode === 1 && lap < (best['tt' + track] || Infinity)) {
    best['tt' + track] = lap
    storage.ghost(track, r.bestTape)
  }
  const badges = new Set(p.badges),
    owned = [...p.owned],
    challenge = daily()
  let career = p.career,
    earned =
      mode === 2
        ? Math.floor(r.peak * 0.2)
        : mode === 4
          ? Math.floor(r.score * 0.32)
          : mode === 3
            ? Math.floor(r.score / 8) + 900
            : 1500 + (7 - place) * 550,
    day = p.daily
  if (mode === 5 && event === career && place <= 3) {
    career++
    earned += 6500
    if (career % 2 === 0 && !owned.includes(2 + career / 2)) owned.push(2 + career / 2)
  }
  if (isFinite(lap)) badges.add('First lap')
  if (r.laps === 3 && place === 1) badges.add('Pole star')
  if (r.bestChain > 1000) badges.add('Sideways')
  if (r.trap >= 200) badges.add('Speed demon')
  if (r.hidden) badges.add('Pathfinder')
  if (career === events.length) badges.add('Champion')
  if (challenge.track === track && r.trap >= challenge.speed && day !== challenge.key) {
    earned += 2500
    day = challenge.key
  }
  const report = {
    car,
    mode,
    track,
    place,
    time: r.time,
    lap: isFinite(lap) ? lap : 0,
    score: Math.round(r.score),
    earned,
    date: Date.now(),
    trap: Math.round(r.trap),
  }
  save({
    credits: p.credits + earned,
    career,
    badges: [...badges],
    owned,
    xp: p.xp + Math.ceil(earned / 20),
    history: [report, ...p.history].slice(0, 100),
    daily: day,
    best,
  })
  set({ page: 'results', report })
}
