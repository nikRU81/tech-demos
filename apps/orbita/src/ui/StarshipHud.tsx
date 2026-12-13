import { Check, X, Satellite, FlagTriangleRight, Orbit, Radio } from 'lucide-react'
import { height, viewNames } from '../game/catalog'
import { guidance } from '../game/flight'
import { countV3 } from '../game/starship'
import { tv } from '../game/platform'
import type { Session } from '../game/session'
import { Hold } from './Instruments'
import './starship.css'

function Gauge({
  label,
  value,
  target,
  span,
  unit,
  center = false,
}: {
  label: string
  value: number
  target: number
  span: number
  unit: string
  center?: boolean
}) {
  const pos = (v: number) =>
    Math.min(100, Math.max(0, (center ? 50 : 0) + ((center ? 50 : 100) * v) / span)) + '%'
  const num = (v: number) => (unit === ' м' ? v.toFixed(1).replace('.', ',') : Math.round(v)) + unit
  return (
    <div className="ss-meter">
      <span>{label}</span>
      <b>
        {num(value)} <small> / {num(target)}</small>
      </b>
      <div>
        <i style={{ left: pos(target) }} />
        <em style={{ left: pos(value) }} />
      </div>
    </div>
  )
}

export function StarshipHud({ game }: { game: Session }) {
  const s = game.flight!,
    q = s.starship!
  const booster = s.focus === 'booster',
    b = s.booster
  const state = booster ? b : s
  const [h, unit] = height(state.altitude)
  const tip = guidance(s)
  const approach = !!q.radius && (booster || s.phase === 'alignment')
  const roll = s.phase === 'hotEntry' || s.phase === 'belly'
  const attitude = s.phase === 'ascent' && !booster && !s.stageReady
  const auto = s.auto || game.playback
  const moving = s.phase === 'dispensing'
  const landed = b.status === 'landed'
  const caught = q.shipCaught
  const shipLost = s.done && !caught
  const contact = booster ? q.boosterSpeed : q.contactSpeed
  const controls = !s.done && !game.playback && !s.auto && (approach || attitude || roll)
  const track = booster ? 'Super Heavy' : s.stage === 1 ? 'Starship + Super Heavy' : 'Starship'
  const label = booster ? 'Ускоритель' : s.stage === 1 ? 'Старт' : moving ? 'Полезная нагрузка' : 'Корабль'
  return (
    <section className="ss-hud" aria-label="Телеметрия Starship" data-manual={controls}>
      <div className="ss-goals">
        <div data-done={landed} data-bad={b.status === 'lost'}>
          {landed ? <Check /> : b.status === 'lost' ? <X /> : <FlagTriangleRight />}Super Heavy
        </div>
        <div data-done={q.released === countV3} data-bad={s.done && q.released < countV3}>
          <Satellite /> {q.released} / {countV3}
        </div>
        <div data-done={caught} data-bad={shipLost}>
          {caught ? <Check /> : shipLost ? <X /> : <Orbit />}Starship
        </div>
      </div>
      {!game.playback && (
        <div className="ss-camera">
          <button onClick={() => game.command('camera')}>
            <kbd>{tv ? '□' : 'C'}</kbd> {viewNames[game.view]}
          </button>
          <button onClick={() => game.command('speed')}>
            <kbd>{tv ? 'R1' : 'T'}</kbd> {game.speed}×
          </button>
          {b.status === 'returning' && (
            <button onClick={() => game.command('focus')}>
              <kbd>{tv ? 'L3' : 'B'}</kbd> {booster ? 'Starship' : 'Super Heavy'}
            </button>
          )}
          {!tv && (
            <button onClick={() => game.command('pause')}>
              <kbd>Esc</kbd> Пауза
            </button>
          )}
        </div>
      )}
      <div className="ss-band">
        {controls && !tv && (
          <div className="ss-touch">
            <Hold game={game} k="left" />
            <Hold game={game} k="right" />
            {!roll && (
              <>
                <Hold game={game} k="down" />
                <Hold game={game} k="up" />
              </>
            )}
          </div>
        )}
        <div className="ss-caption" data-alert={tip.warning}>
          <div className="ss-eyebrow">
            <Radio />
            {track} <i /> {game.view === 'map' ? 'Траектория' : label}
          </div>
          <h2>
            {s.phase === 'countdown'
              ? 'Старт через ' + Math.ceil(-s.time) + ' с'
              : s.phase === 'ascent' && !booster && !s.stageReady && auto
                ? s.stage === 1
                  ? 'Набор высоты'
                  : 'Разгон корабля'
                : tip.title}
          </h2>
          {game.observing || (tip.action && !game.playback) ? (
            <button className="ss-command" onClick={() => game.command('action')}>
              <kbd>{tv ? '× / OK' : 'Пробел'}</kbd> {game.observing ? 'К итогам' : tip.action}
            </button>
          ) : (
            <span>
              {s.phase === 'countdown'
                ? 'Старбейз · Техас · OLP-2'
                : s.phase === 'ascent' && !booster && auto && !s.stageReady
                  ? s.stage === 1
                    ? 'Цель · 26 спутников и два захвата'
                    : 'Выведение на орбиту 255 км'
                  : tip.detail}
            </span>
          )}
        </div>
        {moving && (
          <div className="ss-train" aria-label="Выпуск Starlink V3">
            {Array.from({ length: countV3 }, (_, i) => (
              <i data-lit={q.released > i} key={i} />
            ))}
          </div>
        )}
        {controls && (
          <div className="ss-input">
            {approach ? (
              <Gauge
                label="← Сдвиг →"
                value={booster ? b.offset : q.offset}
                target={0}
                unit=" м"
                span={6}
                center
              />
            ) : roll ? (
              <Gauge
                label="← Крен →"
                value={q.bank * 45}
                target={q.targetBank * 45}
                unit="°"
                span={45}
                center
              />
            ) : (
              <Gauge label="← Наклон →" value={s.angle} target={s.targetAngle} unit="°" span={95} />
            )}
            {!roll && (
              <Gauge
                label="↓ Тяга ↑"
                value={state.throttle * 100}
                target={state.targetThrottle * 100}
                unit="%"
                span={100}
              />
            )}
          </div>
        )}
        <div className="ss-stats">
          <div>
            <span>{approach ? 'До захвата' : 'Высота'}</span>
            <strong>
              {h} <small>{unit}</small>
            </strong>
          </div>
          <div>
            <span>{contact > 0 ? 'Касание' : 'Скорость'}</span>
            <strong>
              {contact > 0 ? contact.toFixed(1).replace('.', ',') : Math.round(state.speed)}{' '}
              <small>м/с</small>
            </strong>
          </div>
          <div>
            <span>{roll ? 'Нагрев' : 'Тяга'}</span>
            <strong>
              {Math.round(100 * (roll ? q.heat : state.throttle))}
              <small> %</small>
            </strong>
          </div>
        </div>
        <div className="ss-line">
          <i
            style={{
              width:
                (s.done && caught
                  ? 100
                  : booster
                    ? b.progress * 100
                    : q.returnAt >= 0
                      ? (q.elapsed * 100) / 91
                      : moving
                        ? (100 * q.released) / countV3
                        : s.progress * 100) + '%',
            }}
          />
        </div>
      </div>
      {!s.done && !game.playback && (
        <button className="ss-auto" onClick={() => game.command('auto')}>
          <kbd>{tv ? '△' : 'P'}</kbd>
          {s.auto ? 'Автопилот' : 'Ручное управление'}
        </button>
      )}
    </section>
  )
}
