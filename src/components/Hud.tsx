import { useTouch } from '../config/graphics'
import { useEffect, useMemo, useState, type PointerEvent } from 'react'
import {
  Pause,
  Video,
  ChevronLeft,
  ChevronRight,
  Zap,
  RotateCcw,
  Flag,
  Map,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import { go, useGame } from '../stores/game'
import { Race } from '../game/engine/Race'
import { action, touch } from '../game/controls'

export function time(sec: number) {
  if (!Number.isFinite(sec)) return '—:—.——'
  const cs = Math.floor(sec * 100)
  return (
    Math.floor(cs / 6000) +
    ':' +
    String(Math.floor(cs / 100) % 60).padStart(2, '0') +
    '.' +
    String(cs % 100).padStart(2, '0')
  )
}
function MapView({ race: r }: { race: Race }) {
  const road = r.road
  const { pt, pointString, line, spur } = useMemo(() => {
    const all = road.nodes.map((n) => n.pos),
      xmin = Math.min(...all.map((p) => p.x)),
      zmin = Math.min(...all.map((p) => p.z)),
      scale =
        182 / Math.max(Math.max(...all.map((p) => p.x)) - xmin, Math.max(...all.map((p) => p.z)) - zmin)
    function pt(s: number, x = 0) {
      const p = road.point(s, x)
      return [10 + (p.x - xmin) * scale, 10 + (p.z - zmin) * scale]
    }
    const pointString = (s: number, x = 0) => pt(s, x).join(',')
    const line = Array.from({ length: 130 }, (_, i) => pointString((road.length * i) / 129)).join(' ')
    const spur = Array.from({ length: 34 }, (_, i) => pointString(i * 18, -road.spur(i * 18))).join(' ')
    return { pt, pointString, line, spur }
  }, [road])
  return (
    <svg className="minimap" viewBox="0 0 205 205" onClick={() => action('KeyM')}>
      <polyline points={line} fill="none" stroke="#0207119c" strokeWidth="10" />
      <polyline points={line} fill="none" stroke="#fff" strokeWidth="3.7" />
      {r.config.mode === 2 && <polyline points={spur} fill="none" stroke="#ffa448" strokeWidth="2" />}
      <polyline
        points={Array.from({ length: 16 }, (_, i) => pointString(r.player.s + i * 8)).join(' ')}
        fill="none"
        stroke="#ff6222"
        strokeWidth="5"
      />
      {r.all
        .slice(1)
        .filter((d) => !d.finish)
        .map((d) => {
          const [x, y] = pt(d.s, d.x)
          return <circle key={d.n} cx={x} cy={y} r={r.traffic ? 2 : 4.3} fill="#00dfff" stroke="#06202d" />
        })}
      <path
        transform={
          'translate(' +
          pointString(r.player.s, r.player.x) +
          ') rotate(' +
          (Math.atan2(road.at(r.player.s).dir.x, -road.at(r.player.s).dir.z) * 180) / Math.PI +
          ')'
        }
        d="M0 -11L8 8 0 5 -8 8Z"
        fill="#ff5c00"
        stroke="#fff"
        strokeWidth={1.9}
      />
    </svg>
  )
}
const descriptions: Record<string, string> = {
  KeyA: 'Steer left',
  KeyD: 'Steer right',
  KeyW: 'Accelerate',
  KeyS: 'Brake and reverse',
  Space: 'Handbrake',
  ShiftLeft: 'Nitro',
}
function Pedal({ code, children }: { code: string; children: React.ReactNode }) {
  const [held, hold] = useState(false)
  function release(e: PointerEvent<HTMLButtonElement>) {
    touch.delete(e.pointerId)
    hold([...touch.values()].includes(code))
  }
  return (
    <button
      aria-label={descriptions[code]}
      aria-pressed={held}
      className={'pedal ' + code + (held ? ' held' : '')}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault()
        touch.set(e.pointerId, code)
        hold(true)
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          release(e)
        }
      }}
      onPointerCancel={release}
      onPointerUp={release}
      onLostPointerCapture={release}
    >
      {children}
    </button>
  )
}
export function Hud({ race: r }: { race: Race }) {
  const [, tick] = useState(0),
    map = useGame((s) => s.map),
    profile = useGame((s) => s.profile)
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 50)
    return () => {
      clearInterval(t)
      touch.clear()
    }
  }, [r])
  const p = r.player,
    rank = r.liveRank,
    count = Math.ceil(r.countdown),
    showTouch = useTouch(profile.settings.touchMode)
  const rpm = p.rpm / 8400,
    hit = r.contacts.last
  const best = Math.min(...p.laps, profile.best[r.config.track] || Infinity)
  return (
    <div className={'hud ' + (showTouch ? 'touch' : '') + (p.boost > 0.3 ? ' boosting' : '')}>
      {hit && r.time - hit.time < 0.45 && (
        <div
          key={hit.time}
          className="impact"
          style={{
            opacity: hit.intensity * 0.66,
            background:
              'linear-gradient(' +
              (Math.abs(hit.side) > 0.5
                ? hit.side > 0
                  ? '270deg'
                  : '90deg'
                : hit.front > 0
                  ? '180deg'
                  : '0deg') +
              ',#ff6323,transparent 18%)',
          }}
        />
      )}
      <div className="rank">
        {r.laps === 3 ? (
          <>
            <small>Position</small>
            <strong>
              {rank}
              <i> / 6</i>
            </strong>
            <div className="standings">
              {r.order.map(
                (d, j) =>
                  Math.abs(j + 1 - rank) <= 2 && (
                    <div key={d.n} className={d.n ? '' : 'you'}>
                      {j + 1}　{d.name}
                    </div>
                  ),
              )}
            </div>
          </>
        ) : (
          <>
            <small>{r.config.mode === 2 ? 'Distance' : r.config.mode === 1 ? 'Sector' : 'Score'}</small>
            <strong>
              {r.config.mode === 2
                ? Math.floor(r.peak) + ' m'
                : r.config.mode === 1
                  ? Math.floor((p.next - 1) / 4) + 1 + ' / 3'
                  : Math.floor(r.score).toLocaleString()}
            </strong>
          </>
        )}
      </div>
      <div className="lap">
        <span>
          {r.traffic
            ? r.config.mode === 2
              ? r.road.cfg.name
              : 'Distance ' + Math.floor(r.peak) + ' m'
            : 'Lap ' + Math.min(p.laps.length + 1, r.laps) + ' / ' + r.laps}
        </span>
        <strong>{time(r.time)}</strong>
        {r.time < r.until && r.message !== 'GO!' && <div className="notice">{r.message}</div>}
      </div>
      <div className="timing">
        {r.traffic ? (
          <div>Speed trap　{Math.round(r.trap)} km/h</div>
        ) : (
          <>
            <div>Best　{time(best)}</div>
            <div>Lap　{time(r.time - p.lapStart)}</div>
            {r.time < r.splitUntil && <div>Split　{time(r.split)}</div>}
          </>
        )}
        <div className="hudButtons">
          <button title="Minimap" onClick={() => action('KeyM')}>
            <Map />
          </button>
          <button title="Switch camera" onClick={() => action('KeyC')}>
            <Video />
          </button>
          <button title="Recover" onClick={() => action('KeyR')}>
            <RotateCcw />
          </button>
          <button title="Pause" onClick={() => go('pause')}>
            <Pause fill="currentColor" />
          </button>
        </div>
      </div>
      {count > 0 || (r.time < r.until && r.message === 'GO!') ? (
        <div className="count" key={count}>
          {count > 0 ? count : 'GO!'}
        </div>
      ) : p.v < -2 ? (
        <div className="drifting">Wrong way</div>
      ) : (
        r.comboTime > 0 && (
          <div className="drifting">
            +{Math.round(r.drift)}　×{r.combo.toFixed(1)}
          </div>
        )
      )}
      {map && <MapView race={r} />}
      <div className="speed">
        <div className="tach">
          {Array.from({ length: 29 }, (_, i) => (
            <i
              key={i}
              style={{ background: i > 23 ? '#ff4800' : 'white', opacity: rpm * 29 > i ? 1 : 0.22 }}
            />
          ))}
        </div>
        <div className="readout">
          <b>{p.gear < 0 ? 'R' : p.gear}</b>
          <strong>{String(Math.round(Math.abs(p.v) * 3.6)).padStart(3, '0')}</strong>
          <span>KM/H</span>
        </div>
        <div className="tank">
          <Zap size={18} fill="currentColor" />
          <i>
            <u style={{ width: p.tank * 100 + '%' }} />
          </i>
        </div>
      </div>
      {showTouch && (
        <>
          <div className="steering">
            <Pedal code="KeyA">
              <ChevronLeft />
            </Pedal>
            <Pedal code="KeyD">
              <ChevronRight />
            </Pedal>
          </div>
          <div className="pedals">
            <Pedal code="Space">Drift</Pedal>
            <Pedal code="ShiftLeft">
              <Zap fill="currentColor" />
              Nitro
            </Pedal>
            <Pedal code="KeyS">
              <ArrowDown />
              Brake
            </Pedal>
            <Pedal code="KeyW">
              <ArrowUp />
              Gas
            </Pedal>
          </div>
        </>
      )}
    </div>
  )
}
