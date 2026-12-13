import { tv } from '../game/platform'
import { environment } from '../game/environment'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Activity,
  BatteryCharging,
  Thermometer,
  Wind,
  ChevronLeft,
  ChevronRight,
  CircleGauge,
  MapPin,
  Orbit,
  Rocket,
  Satellite,
  Waves,
  Flame,
  Shield,
  ArrowDownToLine,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react'
import { ids, height, timecode } from '../game/catalog'
import { guidance } from '../game/flight'
import type { Key, Session } from '../game/session'
import { Switch } from '../components/ui/switch'

type Props = { game: Session }

function Horizon({ game }: Props) {
  const s = game.flight
  const returning = s?.focus === 'booster'
  // Match the apparent horizon, which stays level on the planned trajectory.
  const deviation = returning ? s.booster.offset * 10 : (s?.angle ?? 0) - (s?.targetAngle ?? 0)
  const angle = -Math.min(26, Math.max(-26, deviation)) * 0.82
  return (
    <svg className="horizon" viewBox="-84 -84 168 168" role="img" aria-label="Авиагоризонт">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#0d4061" />
          <stop offset="1" stopColor="#19c9d7" />
        </linearGradient>
        <linearGradient id="earth" x2="0" y2="1">
          <stop stopColor="#a44269" />
          <stop offset="1" stopColor="#351935" />
        </linearGradient>
        <clipPath id="scope">
          <circle r="57" />
        </clipPath>
      </defs>
      <circle r="81" stroke="#42728b" fill="#060d19" strokeWidth=".8" />
      <circle r="76" stroke="#223b53" fill="none" strokeWidth="2" />
      {Array.from({ length: 72 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + 5 * i + ')'}
          d={'M0 -75v' + (i % 6 === 0 ? 10 : i % 2 ? 4 : 6)}
          stroke={i % 6 === 0 ? '#d1f6fc' : '#6090ae'}
          strokeWidth={i % 6 === 0 ? 1.8 : 1}
        />
      ))}
      <g clipPath="url(#scope)" transform={'rotate(' + angle + ')'}>
        <path d="M-65 -65h130v65h-130Z" fill="url(#sky)" />
        <path d="M-65 0h130v65h-130Z" fill="url(#earth)" />
        <path d="M-63 0H63" stroke="#fef0d3" strokeWidth="1.6" />
        {[-3, -2, -1, 1, 2, 3].map((i) => (
          <g key={i} transform={'translate(0 ' + i * 12 + ')'}>
            <path
              d={i % 2 === 0 ? 'M-21 -3v3h42v-3' : 'M-12 0h24'}
              stroke="#d7f0ff"
              fill="none"
              strokeWidth="1.2"
            />
            <text x="26" y="2.6" fontSize="7.5" fill="#eaffff">
              {Math.abs(i * 10)}
            </text>
          </g>
        ))}
      </g>
      <circle r="57" stroke="#74c3d3" strokeWidth=".7" fill="none" />
      <path d="M-49 -1h27l6 7 11 -7m10 0 11 7 6 -7h27" stroke="#121329" strokeWidth="5" fill="none" />
      <path d="M-49 -1h27l6 7 11 -7m10 0 11 7 6 -7h27" stroke="#ffe075" strokeWidth="2.4" fill="none" />
      <circle r="2.5" fill="#ffdd6e" />
      <path d="M0 -62l-5 -9h10Z" fill="#fff" />
      <path transform={'rotate(' + -deviation + ')'} d="M-5 -78L0 -84L5 -78L0 -72Z" fill="#53ffe4" />
    </svg>
  )
}

function Stat({ value, label, unit }: { value: string; label: string; unit: string }) {
  return (
    <span className="stat">
      <span className="label">{label}</span>
      <span className="number">
        {value}
        <small>{unit}</small>
      </span>
    </span>
  )
}

function Telemetry({ game }: Props) {
  const s = game.flight
  const returning = s?.focus === 'booster'
  const state = returning ? s.booster : s
  const [alt, unit] = height(state?.altitude ?? 0)
  const capsule = !returning && s?.dragon
  const heat = capsule && capsule.burnAt !== null
  const level = heat ? capsule.heat : capsule ? s!.cabin.battery / 100 : (state?.fuel ?? 1)
  return (
    <>
      <button className="screen-cap" onClick={() => game.setMenu('systems')}>
        <span>
          <CircleGauge />
          Приборы
        </span>
        <span className="mint">
          <i className="led" />
          {s?.phase === 'deployed' || s?.phase === 'coast'
            ? 'ОРБИТА'
            : capsule
              ? 'DRAGON'
              : s
                ? 'СТУПЕНЬ ' + (returning ? 1 : s.stage)
                : 'НОРМА'}{' '}
          <ArrowUpRight />
        </span>
      </button>
      <div className="metrics-body">
        <Horizon game={game} />
        <div className="readings">
          <Stat value={alt} unit={unit} label="Высота" />
          <Stat
            value={
              s?.phase === 'main'
                ? s.speed.toFixed(1).replace('.', ',')
                : String(Math.round(state?.speed ?? 0))
            }
            unit="м/с"
            label={returning || s?.phase === 'main' || s?.phase === 'drogue' ? 'Снижение' : 'Скорость'}
          />
          <Stat value={(s?.loadG ?? 1).toFixed(1).replace('.', ',')} unit="g" label="Перегрузка" />
        </div>
      </div>
      <div className={heat ? 'fuel shield' : 'fuel'}>
        <span className="label">{heat ? 'Нагрев щита' : capsule ? 'Батарея' : 'Топливо'}</span>
        <div className="segments">
          <b style={{ width: 100 * level + '%' }} />
        </div>
        <b>{Math.round(100 * level)}%</b>
      </div>
    </>
  )
}

export function ModeToggle({ game }: Props) {
  const s = game.flight
  return (
    <label className="mode-toggle">
      <span>Автопилот</span>
      <Switch
        aria-label="Автопилот"
        disabled={game.playback || s?.done}
        checked={s?.auto ?? game.automatic}
        onCheckedChange={() => game.command('auto')}
      />
    </label>
  )
}

function Mission({ game }: Props) {
  const s = game.flight
  const m = game.mission
  const returnView = s?.focus === 'booster'
  const descending = !!s?.dragon && s.phase !== 'coast'
  return (
    <>
      <button className="screen-cap" onClick={() => game.setMenu('mission')}>
        <span>
          <Orbit />
          Миссия
        </span>
        <span className="subtle">
          {s?.dragon ? 'DEMO-2' : s ? m.name : 'ПОДРОБНЕЕ'}
          <ArrowUpRight />
        </span>
      </button>
      <div className="mission-body">
        <button
          className="preview-craft"
          aria-label="Осмотреть ракету"
          title="Внешняя камера"
          onClick={() => game.camera('chase')}
        />
        <div className="mission-data">
          <span className="label">
            {returnView
              ? 'Возврат'
              : game.crew
                ? 'Корабль'
                : game.id === 'starship'
                  ? '26 спутников'
                  : 'Спутник'}
          </span>
          <span className="mission-name">
            {returnView ? (s.starship ? 'Super Heavy' : 'Ступень 1') : m.mission}
          </span>
          <span className="label">
            {s?.starship && (returnView || s.starship.returnAt >= 0)
              ? 'Захват'
              : descending
                ? 'Приводнение'
                : returnView
                  ? 'Посадка'
                  : 'Орбита'}
          </span>
          <span className="mission-name">
            {s?.starship && (returnView || s.starship.returnAt >= 0)
              ? 'Старбейз'
              : descending
                ? 'Флорида'
                : returnView
                  ? s.crew
                    ? 'Платформа'
                    : 'Берег'
                  : game.target + ' км'}
          </span>
        </div>
      </div>
      {game.observing ? (
        <button className="deck-map" onClick={() => game.command('map')}>
          Карта орбиты <Orbit />
        </button>
      ) : (
        <ModeToggle game={game} />
      )}
    </>
  )
}

function Selector({ game }: Props) {
  const m = game.mission
  return (
    <>
      <div className="select-top">
        <span className="label mint">
          <i className="led" />
          Выбор носителя
        </span>
        <span className="count">
          0{ids.indexOf(game.id) + 1} <span>/ {String(ids.length).padStart(2, '0')}</span>
        </span>
      </div>
      <div className="choose">
        <button className="chevron" aria-label="Предыдущая ракета" onClick={() => game.command('previous')}>
          <ChevronLeft />
        </button>
        <div className="rocket-name">
          <h1>{m.name}</h1>
          <p>
            <MapPin />
            {m.place} · {m.country}
          </p>
        </div>
        <button className="chevron" aria-label="Следующая ракета" onClick={() => game.command('next')}>
          <ChevronRight />
        </button>
      </div>
      <div className="quick-mission">
        <button onClick={() => game.setMenu('mission')}>
          {game.crew ? <UserRound /> : <Satellite />}
          {m.mission} · {game.target} км <ArrowUpRight />
        </button>
        <ModeToggle game={game} />
      </div>
      <button className="launch" onClick={() => game.command('start')}>
        <Rocket aria-hidden="true" />
        {game.expert && !game.automatic ? 'К старту' : 'Начать отсчёт'}
        <kbd>{tv ? '× / OK' : 'Пробел'}</kbd>
      </button>
      <div className="select-bottom">
        <button className="difficulty" title="Выбрать сложность" onClick={() => game.setMenu('settings')}>
          <SlidersHorizontal />
          {game.expert ? 'Эксперт' : 'Стандарт'}
        </button>
        <button className="mission-button" onClick={() => game.setMenu('mission')}>
          {m.mission}
          <ArrowUpRight />
        </button>
        {game.crew ? (
          <button
            className="from-orbit"
            title="Начать возвращение Crew Dragon с орбиты"
            onClick={() => game.command('return')}
          >
            <Waves />С орбиты
          </button>
        ) : (
          <span className="pilot-mark">{m.pad}</span>
        )}
      </div>
    </>
  )
}

const keySymbols = { left: ArrowLeft, right: ArrowRight, up: ArrowUp, down: ArrowDown }
const keyLabels = { left: 'Влево', right: 'Вправо', up: 'Увеличить тягу', down: 'Уменьшить тягу' }
export function Hold({ game, k }: { game: Session; k: Key }) {
  const Icon = keySymbols[k]
  return (
    <button
      data-hold={k}
      aria-label={keyLabels[k]}
      className={'hold ' + (game.held.has(k) ? 'pressed' : '')}
      disabled={game.playback || game.flight?.auto}
      onKeyDown={(e) => {
        if (e.code === 'Enter') game.hold(k, true)
      }}
      onKeyUp={(e) => {
        if (e.code === 'Enter') game.hold(k, false)
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        game.hold(k, true)
      }}
      onPointerUp={() => game.hold(k, false)}
      onLostPointerCapture={() => game.hold(k, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icon />
    </button>
  )
}

function Control({
  game,
  label,
  value,
  target,
  high,
  low,
  unit,
}: {
  game: Session
  label: string
  value: number
  target: number
  high: Key
  low: Key
  unit: string
}) {
  const min = label === 'Тяга' ? 0 : label === 'Наклон' ? -25 : label === 'Крен' ? -55 : -100
  const max = label === 'Наклон' ? 115 : label === 'Крен' ? 55 : 100
  const percentage = (v: number) => Math.min(1, Math.max(0, (v - min) / (max - min))) * 100 + '%'
  return (
    <div className="control-col">
      <div className="control-title">
        <span className="label">{label}</span>
        <b>
          {Math.round(value)}
          {unit}
        </b>
        <span className="goal">
          {' '}
          / {Math.round(target)}
          {unit}
        </span>
      </div>
      <div className="control-gauge">
        <i style={{ width: percentage(value) }} />
        <em style={{ left: percentage(target) }} />
      </div>
      <div className="control-keys">
        <Hold game={game} k={low} />
        <Hold game={game} k={high} />
      </div>
    </div>
  )
}
const returnLegs = [
  ['coast', Orbit, 'Орбита'],
  ['deorbit', Flame, 'Импульс'],
  ['entry', Shield, 'Вход'],
  ['drogue', ArrowDownToLine, 'Купола'],
  ['splashdown', Waves, 'Море'],
] as const

function DragonPanel({ game }: Props) {
  const s = game.flight!
  const d = s.dragon!
  if (s.phase === 'entry') {
    const heat = Math.round(d.heat * 100)
    return (
      <div className="control-row">
        <Control
          game={game}
          high="right"
          low="left"
          label="Крен"
          value={s.angle}
          target={s.targetAngle}
          unit="°"
        />
        <div className="control-col shield">
          <div className="control-title">
            <span className="label">Нагрев щита</span>
            <b>{heat}%</b>
          </div>
          <div className="control-gauge">
            <i style={{ width: heat + '%' }} />
          </div>
          <button
            className="dragon-view"
            onClick={() => game.camera(game.view === 'pilot' ? 'chase' : 'pilot')}
          >
            {game.view === 'pilot' ? 'Снаружи' : 'В кабину'} <ArrowUpRight />
          </button>
        </div>
      </div>
    )
  }
  const selected = returnLegs.findIndex(([leg]) => leg === (s.phase === 'main' ? 'drogue' : s.phase))
  return (
    <div className="return-legs">
      {returnLegs.map(([leg, Icon, text], i) => (
        <span
          key={leg}
          className={i < selected ? 'passed' : ''}
          aria-current={i === selected ? 'step' : undefined}
        >
          <Icon />
          {text}
        </span>
      ))}
    </div>
  )
}

function Guidance({ game }: Props) {
  const s = game.flight!
  const returning = s.focus === 'booster'
  const state = returning ? s.booster : s
  const tip = guidance(s)
  const countdown = s.phase === 'countdown'
  const afloat = s.phase === 'splashdown'
  const align = s.starship && (returning || s.phase === 'alignment')
  const bank = s.starship && (s.phase === 'hotEntry' || s.phase === 'belly')
  return (
    <>
      <div className="select-top">
        <button className="label mint" onClick={() => game.setMenu('systems')}>
          <i className="led" />
          {returning ? 'Возврат ступени' : game.mission.mission} <ArrowUpRight />
        </button>
        <span className="count">{timecode(game.missionTime)}</span>
      </div>
      <div className={'guidance ' + (tip.warning ? 'warning' : '')}>
        <b>{game.observing ? (s.starship ? 'На башне' : afloat ? 'На воде' : 'На орбите') : tip.title}</b>
        <span>
          {game.observing
            ? s.starship
              ? 'Старбейз · Свободный обзор'
              : afloat
                ? 'У побережья Флориды'
                : 'Свободный обзор · ' + game.target + ' км'
            : countdown && !s.auto
              ? 'Стрелки ← → для наклона, ↑ ↓ для тяги'
              : tip.detail}
        </span>
      </div>
      {game.observing ? (
        <button className="launch action" onClick={() => game.command('action')}>
          К итогам<kbd>{tv ? '× / OK' : 'Пробел'}</kbd>
        </button>
      ) : s.phase === 'coast' && s.auto && !game.playback ? (
        <button className="launch action" onClick={() => game.command('auto')}>
          Остаться на орбите<kbd>{tv ? '△' : 'P'}</kbd>
        </button>
      ) : tip.action && !game.playback ? (
        <button className="launch action" onClick={() => game.command('action')}>
          {tip.action}
          <kbd>{tv ? '× / OK' : 'Пробел'}</kbd>
        </button>
      ) : s.dragon ? (
        <DragonPanel game={game} />
      ) : (
        <div className="control-row">
          <Control
            game={game}
            high="right"
            low="left"
            label={bank ? 'Крен' : align ? 'Сдвиг' : returning ? 'Снос' : 'Наклон'}
            unit={align ? ' дм' : returning ? '%' : '°'}
            value={
              align
                ? (returning ? s.booster.offset : s.starship!.offset) * 10
                : bank
                  ? s.starship!.bank * 45
                  : returning
                    ? s.booster.offset * 100
                    : s.angle
            }
            target={bank ? s.starship!.targetBank * 45 : returning || align ? 0 : s.targetAngle}
          />
          <Control
            game={game}
            high="up"
            low="down"
            label="Тяга"
            unit="%"
            value={state.throttle * 100}
            target={state.targetThrottle * 100}
          />
        </div>
      )}
      <div className="progress">
        <b
          style={{
            width:
              (returning
                ? s.booster.progress
                : s.starship && s.starship.returnAt >= 0
                  ? s.starship.elapsed / 91
                  : s.phase === 'dispensing'
                    ? s.starship!.released / 26
                    : (s.dragon?.progress ?? s.progress)) *
                100 +
              '%',
          }}
        />
        {s.stress > 0.1 && <i style={{ width: s.stress * 100 + '%' }} />}
      </div>
    </>
  )
}

function Auxiliary({ game }: Props) {
  const s = game.flight
  const { temp, pressure, load: g, battery } = environment(s)
  const values = [
    [BatteryCharging, 'Батарея', battery.toFixed(1) + '%', battery],
    [Wind, 'Давление', pressure.toFixed(1) + ' кПа', pressure / 1.26],
    [Thermometer, 'Кабина', temp.toFixed(1) + ' °C', temp * 2.7],
    [Activity, 'Перегрузка', g.toFixed(2) + ' g', Math.min(100, g * 20)],
  ] as const
  return (
    <section className="display auxiliary" data-panel="aux">
      {values.map(([Icon, name, value, level]) => (
        <button key={name} onClick={() => game.setMenu('systems')}>
          <span className="label">
            <Icon />
            {name}
          </span>
          <b>{value}</b>
          <span className="signal-strip">
            <i style={{ width: level + '%' }} />
          </span>
        </button>
      ))}
    </section>
  )
}

function CabinKeys({ game }: Props) {
  const keys = [
    ['Свет', 'Освещение кабины · N', game.lights, () => game.command('lights')],
    ['Звук', 'Звук · V', game.sound, () => game.command('audio')],
    ['Борт', 'Бортовые системы', undefined, () => game.setMenu('systems')],
    ['А/П', 'Автопилот · P', game.flight?.auto ?? game.automatic, () => game.command('auto')],
    ['Карта', 'Карта · M', undefined, () => game.command('map')],
    ['Вид', 'Сменить камеру · C', undefined, () => game.command('camera')],
    ['БЖ', 'Бортовой журнал', undefined, () => game.setMenu('history')],
  ] as const
  return (
    <div className="cabin-keys" data-panel="keys" role="group" aria-label="Клавиши пульта">
      {keys.map(([name, title, active, press]) => (
        <button
          key={name}
          title={title}
          aria-label={title}
          aria-pressed={active}
          onClick={press}
          disabled={name === 'А/П' && (game.playback || game.flight?.done)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

function OverheadControls({ game }: Props) {
  const panel = [
    ['Свет', game.lights, () => game.command('lights')],
    ['Звук', game.sound, () => game.command('audio')],
    [
      'Подсказки',
      game.prefs.tips,
      () => {
        game.audio.click()
        game.settings('tips', !game.prefs.tips)
      },
    ],
    ['Автопилот', game.flight?.auto ?? game.automatic, () => game.command('auto')],
  ] as const
  return (
    <section className="overhead" data-panel="overhead" aria-label="Верхний пульт">
      <button
        className="dials"
        aria-label="Показания стрелочных приборов"
        onClick={() => game.setMenu('systems')}
      />
      {panel.map(([label, enabled, onClick]) => (
        <button
          key={label}
          aria-pressed={enabled}
          disabled={label === 'Автопилот' && (game.playback || game.flight?.done)}
          onClick={onClick}
        >
          <span>{label}</span>
        </button>
      ))}
    </section>
  )
}

export function Instruments({ game }: Props) {
  return (
    <div className="screens">
      <OverheadControls game={game} />
      <Auxiliary game={game} />
      <CabinKeys game={game} />
      <section className="display telemetry" data-panel="left">
        <Telemetry game={game} />
      </section>
      <section className="display primary" data-panel="center">
        {game.flight ? <Guidance game={game} /> : <Selector game={game} />}
      </section>
      <section className="display mission" data-panel="right">
        <Mission game={game} />
      </section>
    </div>
  )
}
