import { useTouch } from '../config/graphics'
import { audio } from '../game/audio/mixer'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Trophy,
  Flag,
  Compass,
  CarFront,
  ChartNoAxesColumn,
  Settings,
  Play,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Maximize,
  Gamepad2,
  Lock,
  Check,
  Camera,
  ArrowLeft,
  MapPin,
  Sunset,
  Timer,
  Route,
  TrafficCone,
  RotateCcw,
  Pause,
  Download,
  CircleGauge,
  Medal,
  Volume2,
  SlidersHorizontal,
  ArrowUpRight,
  UserRound,
} from 'lucide-react'
import { useGame, setup, save, settings, go, get, set, start, finish, type Page } from '../stores/game'
import { daily } from '../services/storage'
import { cars, parts, spec, type Style } from '../config/vehicles'
import { presets, recommended } from '../config/graphics'
import { events, tracks, weather, modes, difficulty } from '../config/tracks'
import { wrap, clamp } from '../config/physics'
import { fullscreen, back } from '../game/controls'
import { orbit } from '../game/rendering/Studio'
import { photo, playback } from '../game/rendering/Circuit'
import { Hud, time } from './Hud'
const fmt = (n: number) => n.toLocaleString('en-US')
const two = (n: number) => String(n).padStart(2, '0')
export function Logo() {
  return (
    <div className="logo" aria-label="Velocity">
      <svg viewBox="0 0 87 52">
        <path fill="currentColor" d="M0 3h19l13 32L58 3h23L39 51H21zM26 3h24L33 23z" />
      </svg>
      <span>VELOCITY</span>
    </div>
  )
}
function Helmet() {
  return (
    <svg viewBox="0 0 56 56" className="helmet">
      <defs>
        <linearGradient id="paint" x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="#ffad45" />
          <stop offset=".6" stopColor="#ff5800" />
          <stop offset="1" stopColor="#b42404" />
        </linearGradient>
      </defs>
      <circle cx="28" cy="28" r="27" fill="#171e2c" stroke="#ffffff60" />
      <path d="M10 32C4 8 37 1 45 23L31 26L34 33L46 32L45 41L23 44Z" fill="url(#paint)" />
      <path d="M12 34L23 32L35 42L23 44Z" fill="#fff" />
      <path d="M10 28L22 27 24 30 10 31ZM18 13L32 10 25 15 13 18Z" fill="#192334" />
      <path d="M28 24L45 21 47 30 32 32Z" fill="#7295b8" />
      <path d="M29 24L44 22 45 24 30 27Z" fill="#c2efff" />
      <circle cx="25" cy="25" r="3" fill="#141a27" />
    </svg>
  )
}
function Header() {
  const p = useGame((s) => s.profile)
  return (
    <header className="flex items-center justify-between">
      <Logo />
      <div className="profile flex items-center">
        <div className="cash">
          <b>CR</b>
          {fmt(p.credits)}
        </div>
        <button className="who" aria-label="Driver profile" onClick={() => go('profile')}>
          <Helmet />
          <span>
            {p.name}
            <small>
              LV. {two(1 + Math.floor(p.xp / 1000))}
              <i>
                <u style={{ width: (p.xp % 1000) / 10 + '%' }} />
              </i>
            </small>
          </span>
        </button>
        {document.fullscreenEnabled && (
          <button className="full" aria-label="Fullscreen" onClick={fullscreen}>
            <Maximize size={20} />
          </button>
        )}
      </div>
    </header>
  )
}
const names = ['Play', 'Career', 'Quick Race', 'Free Roam', 'Garage', 'Leaderboards', 'Settings']
const icons = [Play, Trophy, Flag, Compass, CarFront, ChartNoAxesColumn, Settings]
function choose(i: number) {
  if (i === 2 || i === 3) setup(i === 2 ? 0 : 2)
  else go((['play', 'career', '', '', 'garage', 'records', 'settings'] as Page[])[i])
}
function cycle(dir: number, garage = false) {
  const p = get().profile,
    arr = garage ? cars.map((_, i) => i) : p.owned
  const index = arr[wrap(arr.indexOf(get().preview) + dir, arr.length)]
  set({ preview: index })
  if (!garage) save({ car: index })
}
function Switch({ garage = false }: { garage?: boolean }) {
  const i = useGame((s) => s.preview),
    p = useGame((s) => s.profile)
  return (
    <div className="vehicleSelect">
      <button aria-label="Previous vehicle" onClick={() => cycle(-1, garage)}>
        <ChevronLeft />
      </button>
      <div>
        <small>{!p.owned.includes(i) ? 'Locked' : garage ? cars[i].type : 'Current vehicle'}</small>
        <strong>
          {cars[i].name}
          <b>{cars[i].rank}</b>
        </strong>
      </div>
      <button aria-label="Next vehicle" onClick={() => cycle(1, garage)}>
        <ChevronRight />
      </button>
    </div>
  )
}
function Home() {
  const [focus, select] = useState(0)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        e.preventDefault()
        select(wrap(focus + (e.code === 'ArrowDown' ? 1 : -1), names.length))
        ;(document.activeElement as HTMLElement)?.blur()
      }
      if (e.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) choose(focus)
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') cycle(e.code === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [focus])
  return (
    <>
      <nav aria-label="Main menu">
        {names.map((name, i) => {
          const Icon = icons[i]
          return (
            <button
              key={name}
              onMouseEnter={() => select(i)}
              onFocus={() => select(i)}
              className={focus === i ? 'chosen' : ''}
              onClick={() => choose(i)}
            >
              {focus === i && (
                <motion.i layoutId="active" transition={{ type: 'spring', bounce: 0.08, duration: 0.29 }} />
              )}
              <Icon className="navIcon" strokeWidth={2.1} fill={i === 0 ? 'currentColor' : 'none'} />
              <span>{name}</span>
              {i === focus && <ChevronsRight className="next" strokeWidth={2.7} />}
            </button>
          )
        })}
      </nav>
      <section className="current">
        <Switch />
      </section>
      <footer>
        <div className="shortcuts">
          <kbd>↑</kbd>
          <kbd>↓</kbd> Navigate <kbd className="return">Enter</kbd> Select
        </div>
        <button className="help" onClick={() => go('help')}>
          <Gamepad2 />
          Controls
        </button>
        <div className="location">
          <MapPin /> Sunset Coast <span />
          <Sunset /> Sunset
        </div>
      </footer>
    </>
  )
}
function Title({ children }: { children: ReactNode }) {
  return <h1>{children}</h1>
}
function Back() {
  return (
    <button className="back" onClick={back}>
      <ArrowLeft /> Back
    </button>
  )
}
function Primary({
  children,
  onClick,
  disabled = false,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button disabled={disabled} className="primary" onClick={onClick}>
      {children}
      <ChevronsRight />
    </button>
  )
}
function Options({
  label,
  value,
  items,
  change,
}: {
  label: string
  value: number
  items: string[]
  change: (i: number) => void
}) {
  return (
    <div className="option">
      <small>{label}</small>
      <div>
        <button aria-label={'Previous ' + label} onClick={() => change(wrap(value - 1, items.length))}>
          <ChevronLeft />
        </button>
        <button className="selection" onClick={() => change((value + 1) % items.length)}>
          {items[value]}
        </button>
        <button aria-label={'Next ' + label} onClick={() => change((value + 1) % items.length)}>
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}
const descriptions = [
  'Three laps against five rivals',
  'One lap against your best ghost',
  'Explore the circuit and find the hidden route',
  'Chain drifts across two laps',
  'Dodge traffic until a hard collision',
  'Six events. Finish in the top three to advance.',
]
function PlayMenu({ career = false }: { career?: boolean }) {
  const completed = useGame((s) => s.profile.career)
  return (
    <>
      <Title>{career ? 'Career' : 'Play'}</Title>
      <p>{career ? descriptions[5] : 'Choose an event'}</p>
      {(career ? events : modes).map((n, i) => {
        const Icon = career
          ? completed > i
            ? Check
            : completed < i
              ? Lock
              : Flag
          : [Flag, Timer, Compass, Route, TrafficCone, Trophy][i]
        return (
          <button
            className="row"
            key={n}
            disabled={career && i > completed}
            onClick={() => (career ? setup(5, i) : i === 5 ? go('career') : setup(i))}
          >
            <Icon />
            <span>
              {n}
              <small>{career ? tracks[i % 3].name : descriptions[i]}</small>
            </span>
            <ChevronRight />
          </button>
        )
      })}
    </>
  )
}
function Setup() {
  const { mode, track, weather: sky, level, event, profile } = useGame(),
    race = mode === 0 || mode === 5
  const mobile = useTouch(profile.settings.touchMode)
  return (
    <>
      <Title>{modes[mode]}</Title>
      <p>{mode === 5 ? events[event] : descriptions[mode]}</p>
      {mode === 5 ? (
        <div className="stat">
          {tracks[track].name} · {difficulty[Math.floor(event * 0.6)]}
        </div>
      ) : (
        <Options
          label="Track"
          items={tracks.map((t) => t.name)}
          value={track}
          change={(i) => set({ track: i, weather: tracks[i].weather })}
        />
      )}
      <Options
        label="Weather"
        items={weather}
        value={weather.indexOf(sky)}
        change={(i) => set({ weather: weather[i] })}
      />
      {mode === 0 && (
        <Options label="Difficulty" value={level} items={difficulty} change={(i) => set({ level: i })} />
      )}
      <div className="setupCar">
        <Switch />
      </div>
      <Primary onClick={() => start()}>
        {race ? 'Start Race' : mode === 2 ? 'Start Driving' : 'Start Event'}
      </Primary>
      <small className="tip">
        {mobile ? 'Hold Gas to drive · Steer with the arrows' : 'WASD / Arrows to drive · Shift for nitro'}
      </small>
    </>
  )
}
const paints = [
  '#ff5308',
  '#cb0f29',
  '#fafafa',
  '#343944',
  '#18181c',
  '#2bb3ff',
  '#2d47cb',
  '#8d39ef',
  '#d9ef34',
]
function Garage() {
  const { profile: p, preview: i } = useGame(),
    s = p.styles[i],
    car = cars[i],
    owned = p.owned.includes(i)
  const [tab, switchTab] = useState(0),
    [part, choosePart] = useState(0)
  function apply(patch: Partial<Style>) {
    const styles = [...p.styles]
    styles[i] = { ...s, ...patch }
    save({ styles })
  }
  const cost = (s.mods[part] + 1) * 1250,
    max = s.mods[part] >= 3,
    mods = [...s.mods]
  if (!max) mods[part]++
  const stats = (m: number[]) => {
    const t = spec(i, m)
    return [
      t.top + ' km/h',
      t.acc.toFixed(2) + ' m/s²',
      t.grip.toFixed(2),
      t.brake.toFixed(1) + ' m/s²',
      t.turn.toFixed(2),
      t.tank.toFixed(1) + ' s',
    ]
  }
  const a = stats(s.mods),
    b = stats(mods)
  return (
    <>
      <Title>Garage</Title>
      <Switch garage />
      {!owned ? (
        <Primary
          disabled={p.credits < car.price}
          onClick={() => save({ credits: p.credits - car.price, owned: [...p.owned, i], car: i })}
        >
          Buy · {fmt(car.price)} CR
        </Primary>
      ) : p.car !== i ? (
        <Primary onClick={() => save({ car: i })}>Select vehicle</Primary>
      ) : (
        <small className="equipped">
          <Check size={16} /> Selected
        </small>
      )}
      <div className="tabs">
        {['Style', 'Upgrades'].map((n, j) => (
          <button key={n} onClick={() => switchTab(j)} className={tab === j ? 'on' : ''}>
            {n}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <div className="paints">
            {paints.map((c) => (
              <button
                aria-label={'Paint ' + c}
                key={c}
                className={s.paint === c ? 'paintActive' : ''}
                onClick={() => apply({ paint: c })}
                style={{ backgroundColor: c }}
              />
            ))}
            <input
              aria-label="Custom paint"
              type="color"
              value={s.paint}
              onChange={(e) => apply({ paint: e.target.value })}
            />
          </div>
          <Options
            label="Finish"
            items={['Metallic', 'Matte']}
            value={+s.matte}
            change={(j) => apply({ matte: !!j })}
          />
          <Options
            label="Wheels"
            items={['Split five', 'Turbine', 'Multi-spoke']}
            value={s.rim}
            change={(j) => {
              apply({ rim: j })
              orbit.angle = -0.53
            }}
          />
          <div className="colors">
            {(['rimColor', 'lights'] as const).map((n, i) => (
              <label key={n}>
                {i ? 'Lights' : 'Rims'}
                <input
                  aria-label={n}
                  type="color"
                  value={s[n]}
                  onChange={(e) => apply({ [n]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <Options
            label="Spoiler"
            items={['Lip', 'Track wing']}
            value={+s.spoiler}
            change={(j) => {
              apply({ spoiler: !!j })
              orbit.angle = -1.6
            }}
          />
          <Options
            label="Glass"
            value={s.tint}
            items={['Light', 'Smoked', 'Dark']}
            change={(j) => apply({ tint: j })}
          />
          <Options
            label="Underglow"
            value={['', '#00dcff', '#ea40ff', '#ff4d00'].indexOf(s.glow)}
            items={['Off', 'Cyan', 'Violet', 'Orange']}
            change={(j) => apply({ glow: ['', '#00dcff', '#ea40ff', '#ff4d00'][j] })}
          />
          <Options
            label="Stripes"
            value={+s.stripes}
            items={['Off', 'Racing']}
            change={(j) => {
              apply({ stripes: !!j })
              orbit.angle = 0.4
              orbit.height = 1.3
            }}
          />
        </>
      ) : (
        <>
          <Options label="Part" items={parts} value={part} change={choosePart} />
          <p>
            Level {s.mods[part]} / 3 · {car.weight} kg
          </p>
          {['Top speed', 'Acceleration', 'Grip', 'Braking', 'Handling', 'Nitro'].map((n, j) => (
            <div className="stat" key={n}>
              {n}
              <span>
                {a[j]}
                {b[j] !== a[j] && <em> → {b[j]}</em>}
              </span>
            </div>
          ))}
          <Primary
            disabled={!owned || max || cost > p.credits}
            onClick={() => {
              apply({ mods })
              save({ credits: p.credits - cost })
            }}
          >
            {!owned
              ? 'Purchase car first'
              : max
                ? 'Fully upgraded'
                : cost > p.credits
                  ? 'Need ' + fmt(cost) + ' CR'
                  : 'Install · ' + fmt(cost) + ' CR'}
          </Primary>
        </>
      )}
    </>
  )
}
function SettingsMenu() {
  const s = useGame((a) => a.profile.settings)
  const [tab, pick] = useState(0)
  return (
    <>
      <Title>Settings</Title>
      <div className="tabs">
        {['Video', 'Audio', 'Controls'].map((n, j) => (
          <button key={n} className={tab === j ? 'on' : ''} onClick={() => pick(j)}>
            {n}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <p>Recommended for this device · {presets[recommended()]}</p>
          <Options
            label="Quality"
            items={presets}
            value={s.quality}
            change={(quality) => settings({ quality })}
          />
          <Options
            label="Auto resolution"
            items={['Off', 'On']}
            value={+s.auto}
            change={(i) => settings({ auto: !!i })}
          />
          {document.fullscreenEnabled && (
            <button className="row" onClick={fullscreen}>
              <Maximize />
              Toggle fullscreen
            </button>
          )}
        </>
      ) : tab === 1 ? (
        <>
          {s.volumes.map((v, i) => (
            <label className="range" key={i}>
              {['Master', 'Music', 'Engine', 'Effects', 'Environment', 'Collisions'][i]}{' '}
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(v * 100)}
                onChange={(e) => {
                  const volumes = [...s.volumes]
                  volumes[i] = +e.target.value / 100
                  settings({ volumes })
                }}
              />
              {Math.round(v * 100)}
            </label>
          ))}
          <div className="tabs">
            {(['rail', 'body'] as const).map((kind) => (
              <button key={kind} onClick={() => audio.preview(kind)}>
                <Volume2 size={18} />
                {kind === 'rail' ? 'Guardrail' : 'Car impact'}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <Options
            label="Steering assist"
            items={['Low', 'Normal', 'High']}
            value={[0.46, 0.84, 1].indexOf(s.assist)}
            change={(j) => settings({ assist: [0.46, 0.84, 1][j] })}
          />
          <Options
            label="Touch buttons"
            items={['Auto', 'On', 'Off']}
            value={s.touchMode}
            change={(touchMode) => settings({ touchMode })}
          />
          {(['map', 'tilt', 'vibration', 'kick'] as const).map((n, j) => (
            <Options
              key={n}
              label={['Minimap', 'Tilt steering', 'Vibration', 'Impact shake'][j]}
              items={['Off', 'On']}
              value={+(s[n] ?? true)}
              change={async (i) => {
                if (n === 'tilt' && i) {
                  const d = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
                    requestPermission?: () => Promise<string>
                  }
                  if (d?.requestPermission && (await d.requestPermission()) !== 'granted') return
                }
                settings({ [n]: !!i })
                if (n === 'map') set({ map: !!i })
              }}
            />
          ))}
          <button className="row" onClick={() => go('help')}>
            <Gamepad2 />
            Controls guide
          </button>
        </>
      )}
      {!useGame((s) => s.saved) && <p>Storage is unavailable. Changes are temporary.</p>}
    </>
  )
}
function Help() {
  const mobile = useTouch(useGame((s) => s.profile.settings.touchMode))
  return (
    <>
      <Title>Controls</Title>
      {mobile && (
        <p>
          Hold Gas and use your other thumb to steer. Nitro adds throttle. Hold Brake to reverse from a
          stop. Steer and tap Drift to slide. Use the camera, map, reset and pause buttons at the top.
        </p>
      )}
      {[
        ['W / ↑', 'Accelerate'],
        ['S / ↓', 'Brake or reverse'],
        ['A D / ← →', 'Steer'],
        ['Space', 'Handbrake / drift'],
        ['Shift', 'Nitro'],
        ['C / B', 'Camera / hold rear view'],
        ['H / M', 'Lights / map'],
        ['R', 'Recover car'],
        ['Esc / F', 'Pause / fullscreen'],
      ].map(([k, v]) => (
        <div className="stat" key={k}>
          {v}
          <b>{k}</b>
        </div>
      ))}
      <p>
        Gamepad · Left stick to steer, RT to accelerate, LT to brake. A drifts, B boosts, Y changes camera,
        X resets and Start pauses.
      </p>
    </>
  )
}
function Profile() {
  const p = useGame((s) => s.profile),
    [name, change] = useState(p.name),
    d = daily()
  return (
    <>
      <Title>Driver profile</Title>
      <label className="name">
        Driver name
        <input value={name} maxLength={14} onChange={(e) => change(e.target.value)} />
      </label>
      {name.trim() !== p.name && (
        <Primary disabled={!name.trim()} onClick={() => save({ name: name.trim() })}>
          Save name
        </Primary>
      )}
      <h2>Daily challenge</h2>
      <p>
        Pass the speed trap on {tracks[d.track].name} at {d.speed} km/h in a completed run.
      </p>
      <div className="stat">
        {d.key === p.daily ? 'Completed' : 'Reward'}
        <em>2,500 CR</em>
      </div>
      <h2>Achievements · {p.badges.length}/6</h2>
      {['First lap', 'Pole star', 'Sideways', 'Speed demon', 'Pathfinder', 'Champion'].map((n, i) => (
        <div className="stat" key={n}>
          {p.badges.includes(n) ? <Check /> : <Lock size={15} />}
          {n}
          <small>
            {
              [
                'Complete a lap',
                'Win a race',
                '1,000 drift chain',
                '200 km/h trap',
                'Find a detour',
                'Win the series',
              ][i]
            }
          </small>
        </div>
      ))}
    </>
  )
}
function Records() {
  const p = useGame((s) => s.profile),
    [tab, change] = useState(0)
  const runs = [...p.history]
    .filter((r) => tab === 2 || r.mode === (tab === 1 ? 3 : 4))
    .sort((a, b) => (tab === 2 ? b.date - a.date : b.score - a.score))
  return (
    <>
      <Title>Leaderboards</Title>
      <p>Personal records · {p.name}</p>
      {tracks.map((t, i) => (
        <div key={i} className="stat">
          {t.name}
          <b>{time(p.best[i])}</b>
        </div>
      ))}
      <div className="tabs">
        {['Traffic', 'Drift', 'History'].map((n, i) => (
          <button key={n} className={tab === i ? 'on' : ''} onClick={() => change(i)}>
            {n}
          </button>
        ))}
      </div>
      {runs.length ? (
        runs.map((r) => (
          <div key={r.date} className="stat">
            <span>
              {cars[r.car].name}
              <small>
                {tracks[r.track].name} · {modes[r.mode]}
              </small>
            </span>
            <b>{tab === 2 ? time(r.time) : fmt(r.score) + ' pts'}</b>
          </div>
        ))
      ) : (
        <p>Complete an event to post your first result.</p>
      )}
    </>
  )
}
function PauseMenu() {
  const r = useGame((s) => s.race)!
  return (
    <>
      <Title>Paused</Title>
      <p>
        {tracks[r.config.track].name} · {modes[r.config.mode]}
      </p>
      <Primary onClick={() => go('drive')}>Resume</Primary>
      <button className="row" onClick={() => start(true)}>
        <RotateCcw />
        Restart
      </button>
      <button className="row" onClick={() => go('photo')}>
        <Camera />
        Photo mode
      </button>
      <button className="row" onClick={() => set({ origin: 'pause', page: 'settings' })}>
        <Settings />
        Settings
      </button>
      <button className="row" onClick={() => set({ origin: 'pause', page: 'help' })}>
        <Gamepad2 />
        Controls
      </button>
      {r.traffic && (
        <button className="row" disabled={r.time < 0.1} onClick={() => finish(r)}>
          <Flag />
          End run
        </button>
      )}
      <button className="row" onClick={() => go('home')}>
        <ArrowLeft />
        Main menu
      </button>
    </>
  )
}
function Results() {
  const { report: result, race: r } = useGame()
  if (!result || !r) return null
  return (
    <>
      <Title>
        {r.laps === 3
          ? result.place === 1
            ? 'Victory'
            : 'P' + result.place + ' · Finish'
          : 'Run complete'}
      </Title>
      <p>
        {modes[result.mode]} · {tracks[result.track].name}
      </p>
      {result.mode === 5 && (
        <p>{result.place <= 3 ? 'Podium secured' : 'Finish in the top three to advance'}</p>
      )}
      {r.laps === 3 ? (
        r.order.map((d, j) => (
          <div key={d.n} className={'stat ' + (!d.n ? 'player' : '')}>
            {j + 1} · {d.name}
            <b>
              {d.finish ? time(d.finish) : Math.max(0, Math.round(r.road.length * 3 - d.s)) + ' m left'}
            </b>
          </div>
        ))
      ) : (
        <>
          <div className="stat">
            Time<b>{time(r.time)}</b>
          </div>
          {result.mode === 1 ? (
            r.player.sectors.map((n, i) => (
              <div className="stat" key={i}>
                Sector {i + 1}
                <b>{time(n - (r.player.sectors[i - 1] || 0))}</b>
              </div>
            ))
          ) : (
            <div className="stat">
              {result.mode === 2 ? 'Distance' : 'Score'}
              <b>{result.mode === 2 ? Math.floor(r.peak) + ' m' : fmt(result.score)}</b>
            </div>
          )}
          <div className="stat">
            Speed trap<b>{result.trap} km/h</b>
          </div>
        </>
      )}
      {!!result.lap && (
        <div className="stat">
          Best lap<b>{time(result.lap)}</b>
        </div>
      )}
      <div className="stat">
        Reward<em>+{fmt(result.earned)} CR</em>
      </div>
      <Primary onClick={() => start(true)}>Race again</Primary>
      <div className="tabs">
        <button
          onClick={() => {
            playback.time = r.replay[0]?.time ?? 0
            playback.playing = true
            go('replay')
          }}
        >
          Replay
        </button>
        <button onClick={() => go('home')}>Main menu</button>
      </div>
    </>
  )
}
function CameraTools({ replay }: { replay: boolean }) {
  const r = useGame((s) => s.race)!
  const [, update] = useState(0)
  useEffect(() => {
    if (replay) {
      const n = setInterval(() => update((t) => t + 1), 100)
      return () => clearInterval(n)
    }
  }, [replay])
  return (
    <div className="cameraTools">
      {replay ? (
        <>
          <button onClick={() => (playback.playing = !playback.playing)}>
            {playback.playing ? <Pause /> : <Play />}
          </button>
          <input
            aria-label="Replay time"
            type="range"
            min={r.replay[0]?.time || 0}
            max={r.time}
            step=".01"
            value={playback.time}
            onChange={(e) => (playback.time = +e.target.value)}
          />
          {time(playback.time)}
          <button onClick={() => set({ cam: (get().cam + 1) % 6 })}>
            <Camera />
          </button>
        </>
      ) : (
        <>
          <span>Drag to orbit · Scroll to zoom</span>
          <button onClick={() => (photo.save = true)}>
            <Download /> Save photo
          </button>
        </>
      )}
      <button onClick={back}>Back</button>
    </div>
  )
}
function Drag({ still }: { still: boolean }) {
  const pointers = useRef(new Map<number, [number, number]>()).current,
    obj = still ? photo : orbit
  function span() {
    const [a, b] = [...pointers.values()]
    return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0
  }
  return (
    <div
      className="drag"
      onPointerDown={(e) => {
        if ((e.target as Element).closest('button')) return
        e.currentTarget.setPointerCapture(e.pointerId)
        pointers.set(e.pointerId, [e.clientX, e.clientY])
      }}
      onPointerMove={(e) => {
        const previous = pointers.get(e.pointerId)
        if (!previous) return
        const dist = span()
        pointers.set(e.pointerId, [e.clientX, e.clientY])
        if (pointers.size === 1) {
          obj.angle += (e.clientX - previous[0]) * 0.01
          obj.height = clamp(obj.height + (e.clientY - previous[1]) * 0.014, -0.89, 4)
        } else if (dist > 0) obj.zoom = clamp((obj.zoom * dist) / Math.max(1, span()), 0.72, 1.49)
      }}
      onLostPointerCapture={(e) => pointers.delete(e.pointerId)}
      onPointerCancel={(e) => pointers.delete(e.pointerId)}
      onWheel={(e) => (obj.zoom = clamp(obj.zoom + e.deltaY * 0.001, 0.72, 1.49))}
    >
      <div className="zoom">
        <button onClick={() => (obj.zoom = Math.max(0.72, obj.zoom - 0.11))}>+</button>
        <button onClick={() => (obj.zoom = Math.min(1.49, obj.zoom + 0.11))}>−</button>
      </div>
    </div>
  )
}
export function Menus() {
  const { page, ready, race } = useGame()
  if (!ready) return null
  if (page === 'drive' && race) return <Hud race={race} />
  if (page === 'photo' || page === 'replay')
    return (
      <>
        {page === 'photo' && <Drag still />}
        <CameraTools replay={page === 'replay'} />
      </>
    )
  const home = page === 'home',
    panel = page === 'garage' || page === 'setup'
  return (
    <div className={'menu ' + page + (race ? ' inRace' : '') + (panel ? ' split' : '')}>
      <div className="shade" />
      {page === 'garage' && <Drag still={false} />}
      {!race && <Header />}
      <AnimatePresence mode="wait">
        <motion.main
          key={page}
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -7 }}
          transition={{ duration: 0.15 }}
        >
          {home ? (
            <Home />
          ) : (
            <section className="panel">
              {page !== 'pause' && page !== 'results' && <Back />}
              {page === 'play' ? (
                <PlayMenu />
              ) : page === 'career' ? (
                <PlayMenu career />
              ) : page === 'setup' ? (
                <Setup />
              ) : page === 'garage' ? (
                <Garage />
              ) : page === 'settings' ? (
                <SettingsMenu />
              ) : page === 'help' ? (
                <Help />
              ) : page === 'profile' ? (
                <Profile />
              ) : page === 'records' ? (
                <Records />
              ) : page === 'pause' ? (
                <PauseMenu />
              ) : (
                <Results />
              )}
            </section>
          )}
        </motion.main>
      </AnimatePresence>
    </div>
  )
}
