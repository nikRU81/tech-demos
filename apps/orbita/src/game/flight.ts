import {
  actDragon,
  dragonCommand,
  dragonGuide,
  releaseDragon,
  stepDragon,
  type Dragon,
  type DragonPhase,
} from './dragon'
import {
  ascentPose,
  cutoff,
  initStarship,
  insert,
  separation,
  split,
  starAction,
  starCommand,
  starGuide,
  stepStarship,
  trackAscent,
  type StarshipPhase,
  type StarshipState,
} from './starship'

// Distances and speeds are display scales on an arcade flight path.
const missions = {
  starship: {
    altitude: 255,
    speed: 7760,
    duration: cutoff,
    turn: 15,
    ends: [separation / cutoff, 1],
    fairingAt: 2,
  },
  falcon: { altitude: 675, speed: 7550, duration: 200, turn: 15, ends: [0.32, 1], fairingAt: 0.41 },
  soyuz: { altitude: 817, speed: 7450, duration: 214, turn: 12, ends: [0.24, 0.65, 1], fairingAt: 0.36 },
  pslv: { altitude: 650, speed: 7580, duration: 222, turn: 17, ends: [0.21, 0.45, 0.71, 1], fairingAt: 0.5 },
} as const

export type VehicleId = keyof typeof missions
export type FlightOptions = { crew?: boolean; expert?: boolean }
export type Controls = { pitch: number; thrust: number }
export type Guidance = { title: string; detail: string; action: string | null; warning: boolean }

type Booster = {
  status: 'attached' | 'returning' | 'landed' | 'lost' | 'none'
  altitude: number
  speed: number
  fuel: number
  throttle: number
  targetThrottle: number
  offset: number
  progress: number
  startAltitude: number
  startProgress: number
  drift: number
  touchdown: number
}

export type Flight = {
  id: VehicleId
  crew: boolean
  expert: boolean
  phase: 'countdown' | 'ascent' | 'orbit' | 'deployed' | 'failed' | DragonPhase | StarshipPhase
  starship: StarshipState | null
  dragon: Dragon | null
  focus: 'ship' | 'booster'
  auto: boolean
  done: boolean
  time: number
  stage: number
  stages: number
  stageReady: boolean
  sideBoosters: boolean
  fairing: boolean
  angle: number
  targetAngle: number
  throttle: number
  targetThrottle: number
  fuel: number
  cabin: { battery: number; temp: number; pressure: number }
  loadG: number
  maxG: number
  stress: number
  accuracy: number
  altitude: number
  speed: number
  targetAltitude: number
  targetSpeed: number
  progress: number
  booster: Booster
  reason: string
  events: { time: number; text: string }[]
  // Keep the integrator in the snapshot so replays can resume on the same tick.
  remainder: number
  ticks: number
  samples: number
  turn: number
  pace: number
  danger: number
  waiting: number
}

const hz = 60
const dt = 1 / hz
const startTime = -10
const casual = { deadline: 22, recovery: 10, angle: 25, power: 0.28, radius: 0.19, touchdown: 8 }
const expert = { deadline: 10, recovery: 6, angle: 13, power: 0.4, radius: 0.11, touchdown: 5.4 }
const limits = (s: Flight) => (s.expert ? expert : casual)
const deadline = (s: Flight) => (s.phase === 'orbit' && !s.expert ? Infinity : limits(s).deadline)
const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
const smooth = (from: number, to: number, value: number) => {
  const u = clamp((value - from) / (to - from))
  return u * u * (3 - 2 * u)
}

export function createFlight(id: VehicleId, auto = false, options: FlightOptions = {}): Flight {
  const mission = missions[id]
  const crew = id === 'falcon' && !!options.crew
  return {
    id,
    auto,
    crew,
    expert: !!options.expert,
    phase: 'countdown',
    starship: id === 'starship' ? initStarship() : null,
    dragon: null,
    focus: 'ship',
    done: false,
    time: startTime,
    ticks: startTime * hz,
    remainder: 0,
    stage: 1,
    stages: mission.ends.length,
    stageReady: false,
    sideBoosters: id === 'soyuz' || id === 'pslv',
    fairing: !crew && id !== 'starship',
    angle: 0,
    targetAngle: 0,
    throttle: 0,
    targetThrottle: 1,
    fuel: 1,
    altitude: 0,
    speed: 0,
    progress: 0,
    targetAltitude: crew ? 200 : mission.altitude,
    targetSpeed: crew ? 7800 : mission.speed,
    cabin: { battery: 100, temp: 21, pressure: 101.2 },
    loadG: 1,
    maxG: 1,
    stress: 0,
    accuracy: 1,
    samples: 0,
    turn: 0,
    pace: 0,
    danger: 0,
    waiting: 0,
    reason: '',
    events: [{ time: startTime, text: 'Обратный отсчёт' }],
    booster: {
      status: id === 'falcon' || id === 'starship' ? 'attached' : 'none',
      altitude: 0,
      speed: 0,
      fuel: id === 'falcon' || id === 'starship' ? 1 : 0,
      throttle: 0,
      targetThrottle: 0,
      offset: 0,
      progress: 0,
      startAltitude: 0,
      startProgress: 0,
      drift: 0,
      touchdown: 0,
    },
  }
}

export function createReturnFlight(auto: boolean, expert: boolean) {
  const s = createFlight('falcon', auto, { expert, crew: true })
  s.stage = s.stages
  s.time = s.ticks = s.maxG = 0
  s.events = []
  s.booster.status = 'none'
  s.progress = 1
  s.altitude = s.targetAltitude
  s.speed = s.targetSpeed
  releaseDragon(s, true)
  return s
}

export function succeeded(phase: Flight['phase']) {
  return phase === 'deployed' || phase === 'splashdown' || phase === 'caught'
}

function log(s: Flight, text: string) {
  s.events.push({ time: s.starship?.met ?? s.time, text })
}

function finishIfReady(s: Flight) {
  s.done = (succeeded(s.phase) || s.phase === 'failed') && s.booster.status !== 'returning'
}

export function toggleAuto(s: Flight) {
  if (!s.done) s.auto = !s.auto
}

export function switchFocus(s: Flight) {
  if (s.booster.status !== 'returning') return
  s.focus = s.focus === 'ship' ? 'booster' : 'ship'
}

function command(s: Flight) {
  if (s.starship && s.phase !== 'ascent') return starCommand(s)
  if (s.dragon) return dragonCommand(s)
  if (s.phase === 'orbit') return s.crew ? 'Отделить корабль' : 'Отделить спутник'
  if (s.phase !== 'ascent') return null
  if (s.stageReady) return s.sideBoosters ? 'Сбросить боковые блоки' : 'Разделить ступени'
  if (s.fairing && s.progress >= missions[s.id].fairingAt) return 'Сбросить обтекатель'
  return null
}

function powerAt(s: Flight) {
  const p = s.progress
  const trim = s.expert ? 0.19 * (smooth(0.38, 0.44, p) - smooth(0.5, 0.58, p)) : 0
  return (
    1 -
    0.29 * smooth(0.012, 0.08, p) +
    0.23 * smooth(0.12, 0.25, p) -
    0.21 * smooth(0.63, 0.78, p) +
    0.13 * smooth(0.82, 0.93, p) -
    trim
  )
}

function perform(s: Flight) {
  if (s.starship && s.phase !== 'ascent') return starAction(s)
  if (s.dragon) return actDragon(s)
  s.waiting = 0
  if (s.focus === 'ship') s.stress = 0
  if (s.phase === 'orbit') {
    if (s.crew) return releaseDragon(s)
    s.phase = 'deployed'
    log(s, 'Спутник отделён')
    finishIfReady(s)
    return
  }
  if (!s.stageReady) {
    s.fairing = false
    log(s, 'Обтекатель сброшен')
    return
  }
  if (!s.starship) log(s, s.sideBoosters ? 'Боковые блоки отделены' : `Ступень ${s.stage} отделена`)
  s.sideBoosters = false
  s.stageReady = false
  s.stage++
  s.fuel = 1
  s.throttle = s.targetThrottle = powerAt(s)
  if (s.booster.status === 'attached') {
    const b = s.booster
    b.status = 'returning'
    b.altitude = b.startAltitude = s.altitude
    b.startProgress = s.progress
    b.targetThrottle = b.throttle = 0.14
    b.offset = 0.48
    if (s.starship) split(s)
    else log(s, 'Началось возвращение первой ступени')
  }
}

export function act(s: Flight) {
  if (!s.auto && s.focus === 'ship' && command(s)) perform(s)
}

function fail(s: Flight, reason: string) {
  s.phase = 'failed'
  s.reason = reason
  s.throttle = s.targetThrottle = 0
  s.loadG = 0
  s.stress = 1
  s.stageReady = false
  log(s, reason)
  finishIfReady(s)
}

export function heightFraction(crew: boolean, u: number) {
  return u * u * (crew ? 3 - 2 * u : 1 + 2 * u * u * (1 - u))
}

// The globe and the window share one abstract route. Crew flights return
// to the floating deck, a short distance from the coast.
export function returnProgress(s: Flight) {
  const b = s.booster
  return b.startProgress * (1 - b.progress) + (s.crew ? 0.038 : 0) * b.progress
}

function flyTo(s: Flight, u: number) {
  s.progress = u
  if (s.starship) {
    const pose = ascentPose(u)
    const passedMaxQ = s.starship.met < 58 && pose.met >= 58
    trackAscent(s, pose.met)
    if (passedMaxQ) log(s, 'Максимальный скоростной напор')
    s.altitude = pose.height / 1000
    s.speed = pose.velocity
    return
  }
  const altitude = s.targetAltitude * heightFraction(s.crew, u)
  if (s.altitude < 100 && altitude >= 100) log(s, 'Высота 100 км')
  s.altitude = altitude
  s.speed = s.targetSpeed * u * (0.7 + 0.3 * u)
}

function score(s: Flight, quality: number, risk: number) {
  s.stress = clamp(risk)
  s.accuracy += (clamp(quality) - s.accuracy) / ++s.samples
}

const angleLimit = (s: Flight) => (s.expert && s.progress > 0.96 ? 7 : limits(s).angle)
const problems = {
  angle: 'Отклонение от курса слишком велико',
  power: 'Недостаточно тяги для подъёма',
  load: 'Не удалось вовремя снизить перегрузку',
  trim: 'Не удалось вовремя выровнять тягу',
}

function problem(s: Flight) {
  if (s.throttle < limits(s).power) return 'power'
  if (Math.abs(s.angle - s.targetAngle) > angleLimit(s)) return 'angle'
  if (s.expert && s.loadG > 3.8 && s.throttle > s.targetThrottle + 0.06) return 'load'
  if (s.expert && Math.abs(s.throttle - s.targetThrottle) > (s.progress > 0.96 ? 0.14 : 0.23)) return 'trim'
  return null
}

function ascent(s: Flight, controls: Controls) {
  const auto = s.auto || s.focus !== 'ship'
  if (command(s)) {
    s.waiting += dt
    if (auto && s.waiting >= (s.phase === 'orbit' ? 2.5 : 1)) return perform(s)
    if (s.waiting >= deadline(s)) {
      if (s.phase === 'orbit')
        return fail(s, s.crew ? 'Корабль не отделён вовремя' : 'Спутник не отделён вовремя')
      return fail(s, s.stageReady ? 'Пропущено разделение ступеней' : 'Обтекатель не сброшен вовремя')
    }
    if (s.stageReady || s.phase === 'orbit') {
      const delay = s.waiting / deadline(s)
      if (!auto && delay) score(s, 1 - delay, delay)
      if (s.stageReady && !s.starship) {
        s.pace *= 1 - dt * 0.5
        flyTo(s, s.progress + (dt * s.pace) / missions[s.id].duration)
      }
      return
    }
  }

  const m = missions[s.id]
  const p = s.progress
  s.targetAngle = s.starship ? ascentPose(p).attitude : 90 * smooth(0.01, 0.96, p)
  s.targetThrottle = powerAt(s)
  const steering = auto ? clamp((s.targetAngle - s.angle) * 2, -m.turn, m.turn) : m.turn * controls.pitch
  // Time-based gusts keep the same challenges across frame rates and replays.
  const air = s.expert ? smooth(0, 0.055, p) * (1 - smooth(0.23, 0.4, p)) : 0
  const gust = air * (1.45 * Math.sin(s.time * 0.42) + 0.76 * Math.sin(s.time * 1.12))
  s.turn += (steering - s.turn) * dt * (s.expert ? 3.8 : 7)
  s.angle = clamp(s.angle + (s.turn + gust) * dt, -25, 115)
  const thrust = auto ? clamp((s.targetThrottle - s.throttle) * 4, -1, 1) : controls.thrust
  s.throttle = clamp(s.throttle + thrust * dt * 0.34)

  const error = Math.abs(s.angle - s.targetAngle)
  const powerError = s.throttle - s.targetThrottle
  const load =
    s.throttle * (1.55 + 1.9 * (1 - s.fuel)) +
    (0.3 * Math.abs(s.turn)) / m.turn +
    2.45 * smooth(0.11, 0.29, powerError)
  s.loadG += (load - s.loadG) * dt * 3
  s.maxG = Math.max(s.maxG, s.loadG)
  const issue = problem(s)
  s.danger = Math.max(0, s.danger + (issue ? dt : -2 * dt))
  if (issue && s.danger >= limits(s).recovery) return fail(s, problems[issue])
  if (s.focus === 'ship') {
    const drift = error / angleLimit(s)
    const delay = s.waiting / deadline(s)
    const warning = s.danger ? 0.65 + (0.35 * s.danger) / limits(s).recovery : 0
    const risk = Math.max(drift * 0.6, Math.abs(powerError) * 2, delay, warning)
    score(s, 1 - drift * 0.6 - Math.abs(powerError) - delay, risk)
  }

  // Gravity, drag and remaining mass affect travel along the arcade path.
  const gravity = 0.13 * (1 - p)
  const drag = 0.11 * smooth(0, 0.05, p) * (1 - smooth(0.05, 0.21, p))
  const mass = 0.8 + 0.2 * s.fuel
  const lift = s.throttle * (1 - 0.85 * smooth(0, 48, error))
  const pace = Math.max(0, ((lift - gravity - drag) / mass) * 1.15)
  s.pace += (pace - s.pace) * dt * 0.7
  const start = m.ends[s.stage - 2] ?? 0
  const end = m.ends[s.stage - 1]
  // The opening stage needs a larger margin for drag and new players' corrections.
  const reserve = s.stage === 1 ? 1.34 : 1.12
  const excess = 0.16 * smooth(0.08, 0.27, powerError)
  const burn = (s.throttle + excess + 0.12) / (m.duration * (end - start) * reserve)
  s.fuel = clamp(s.fuel - burn * dt)
  if (!s.fuel) {
    fail(s, s.stage < s.stages ? 'Топливо закончилось до разделения' : 'Не хватило топлива до орбиты')
    return
  }

  const rate = s.starship
    ? auto
      ? 1
      : clamp(1 - 0.3 * Math.abs(powerError) - 0.006 * error, 0.6, 1)
    : s.pace
  const u = Math.min(end, p + (dt * rate) / m.duration)
  if (s.expert && u === 1 && issue) return
  flyTo(s, u)
  if (s.id === 'pslv' && s.sideBoosters && u >= 0.1) {
    s.sideBoosters = false
    log(s, 'Боковые ускорители отделены')
  }
  if (u < end) return
  s.turn = 0
  s.loadG = 0
  if (s.focus === 'ship') s.stress = 0
  s.throttle = s.targetThrottle = 0
  if (s.stage < s.stages) {
    s.stageReady = true
    return
  }
  s.phase = 'orbit'
  s.angle = s.targetAngle = 90
  if (s.starship) return insert(s)
  log(s, s.crew ? 'Экипаж на орбите' : 'Достигнута целевая орбита')
}

function returnStage(s: Flight, controls: Controls) {
  const b = s.booster
  const auto = s.auto || s.focus !== 'booster'
  const h = b.altitude / b.startAltitude
  const nearPad = 1 - smooth(0, 0.06, h)
  const wind =
    (s.expert ? 0.028 : 0.012) * Math.sin(17 * b.progress + 0.7) +
    (s.expert ? 0.016 * Math.sin(s.time * 0.77) : 0)
  const steering = auto ? clamp(-b.offset * 1.5, -0.5, 0.5) : 0.5 * controls.pitch
  b.drift += (steering + wind - b.drift) * dt * (s.expert ? 4 : 6)
  b.offset = clamp(b.offset + b.drift * dt, -1, 1)

  b.targetThrottle = 0.14 + 0.42 * b.progress + 0.22 * nearPad
  const thrust = auto ? clamp((b.targetThrottle - b.throttle) * 5, -1, 1) : controls.thrust
  b.fuel = clamp(b.fuel - dt * (0.0008 + 0.016 * b.throttle))
  b.throttle = b.fuel ? clamp(b.throttle + 0.34 * thrust * dt) : 0
  const shortfall = b.targetThrottle - b.throttle
  const descent = 1.2 + 26 * b.startAltitude * h ** 0.56 * (1 - nearPad * 0.5)
  const speed = descent * (1 + 0.95 * shortfall) + nearPad * Math.max(0, shortfall - 0.03) * 45
  b.speed += (speed - b.speed) * dt * (0.35 + nearPad * 1.6)
  b.altitude = Math.max(0, b.altitude - (b.speed * dt) / 1000)
  b.progress = 1 - Math.sqrt(b.altitude / b.startAltitude)
  if (s.focus === 'booster') {
    const drift = Math.abs(b.offset) / limits(s).radius
    const error = Math.abs(shortfall)
    score(s, 1 - drift * 0.4 - error, Math.max(drift * (0.12 + 0.62 * nearPad), error * 3))
  }
  if (b.altitude > 0) return

  const missed = Math.abs(b.offset) > limits(s).radius
  const hard = b.speed > limits(s).touchdown
  b.status = missed || hard ? 'lost' : 'landed'
  if (s.focus === 'booster') s.stress = b.status === 'lost' ? 1 : 0
  b.throttle = b.targetThrottle = b.speed = 0
  b.touchdown = s.time
  log(
    s,
    missed
      ? 'Ступень пролетела мимо площадки'
      : hard
        ? 'Жёсткая посадка ступени'
        : 'Первая ступень на площадке',
  )
  finishIfReady(s)
}

function step(s: Flight, controls: Controls) {
  s.time = ++s.ticks / hz
  if (s.phase === 'countdown') {
    if (s.starship) s.starship.met = s.time
    s.throttle = smooth(-1.5, 0, s.time)
    if (s.time === 0) {
      s.phase = 'ascent'
      log(s, 'Старт')
    }
    return
  }
  if (s.starship) {
    if (s.phase === 'ascent') ascent(s, controls)
    stepStarship(s, controls, dt)
  } else if (s.phase === 'ascent' || s.phase === 'orbit') ascent(s, controls)
  else if (s.dragon && s.phase !== 'failed') {
    const reason = stepDragon(s, controls, dt)
    if (reason) fail(s, reason)
    else if (s.phase === 'splashdown') finishIfReady(s)
  }
  const cabin = s.cabin
  const heat = s.throttle * 0.006 + 0.002 * s.loadG + (s.starship?.heat ?? s.dragon?.heat ?? 0) * 0.056
  cabin.temp += (heat - (cabin.temp - 21) * 0.012) * dt
  cabin.pressure +=
    (101.2 + 0.11 * Math.sin(s.time * 0.15) - 0.095 * (s.loadG - 1) - cabin.pressure) * dt * 0.38
  cabin.battery = Math.max(0, cabin.battery - dt * (0.018 + 0.016 * s.throttle + 0.004 * s.loadG))
  if (s.starship) return
  if (s.booster.status === 'returning') returnStage(s, controls)
  else if (s.focus === 'booster' && s.time - s.booster.touchdown >= 2.5) s.focus = 'ship'
}

export function advance(s: Flight, seconds: number, controls: Controls) {
  if (s.done || seconds <= 0 || !Number.isFinite(seconds)) return
  const total = s.remainder + seconds * hz
  const ticks = Math.floor(total + 1e-8)
  s.remainder = Math.max(0, total - ticks)
  for (let i = 0; i < ticks && !s.done; i++) step(s, controls)
}

function hint(title: string, detail: string, warning = false, action: string | null = null): Guidance {
  return { title, detail, action, warning }
}

function landingGuidance(s: Flight) {
  const b = s.booster
  if (b.status === 'landed') return hint('Мягкая посадка', 'Первая ступень на площадке')
  if (b.status === 'lost') {
    const reason = Math.abs(b.offset) > limits(s).radius ? 'Мимо площадки' : 'Жёсткая посадка'
    return hint(reason, 'Ступень потеряна', true)
  }
  if (!b.fuel) return hint('Топливо исчерпано', 'Посадочная тяга недоступна', true)
  const power = Math.round(b.targetThrottle * 100)
  const direction = b.offset > 0 ? 'левее' : 'правее'
  if (s.auto) return hint('Возвращение ступени', 'Автопилот ведёт к площадке')
  if (Math.abs(b.offset) > limits(s).radius * 0.76) {
    return hint(`Смещайтесь ${direction}`, `Совместите метки. Тяга ${power}%`, b.progress > 0.72)
  }
  const error = b.targetThrottle - b.throttle
  if (Math.abs(error) > (s.expert ? 0.045 : 0.06)) {
    return hint(
      error > 0 ? 'Увеличьте тягу' : 'Снизьте тягу',
      `Тяга для посадки ${power}%`,
      error > (s.expert ? 0.09 : 0.14),
    )
  }
  return hint('Над площадкой', `Держите центр и тягу ${power}%`)
}

export function guidance(s: Flight): Guidance {
  if (s.starship) {
    const guide = starGuide(s)
    if (guide) return guide
  }
  if (s.focus === 'booster') return landingGuidance(s)
  if (s.phase === 'countdown')
    return hint('Обратный отсчёт', s.crew ? 'Экипаж готов к старту' : 'Старт в конце отсчёта')
  if (s.phase === 'failed') return hint(s.done ? 'Миссия прервана' : 'Идёт возврат ступени', s.reason, true)
  if (s.dragon) return dragonGuide(s)
  if (s.phase === 'deployed') {
    return hint('Спутник на орбите', 'Полезная нагрузка отделена')
  }
  const action = command(s)
  if (action) {
    const title =
      s.phase === 'orbit' ? 'Орбита достигнута' : s.stageReady ? 'Время разделения' : 'Вне атмосферы'
    if (s.auto) return hint(title, 'Автопилот выполняет команду')
    const remaining = deadline(s) - s.waiting
    const urgent = remaining <= (s.expert ? 5 : 10)
    const detail = urgent || s.expert ? `Осталось ${Math.ceil(remaining)} с` : 'Подтвердите команду'
    return hint(title, detail, urgent, action)
  }
  const angle = Math.round(s.targetAngle)
  const power = Math.round(s.targetThrottle * 100)
  const detail = `Наклон ${angle}° · Тяга ${power}%`
  if (s.auto) return hint('Автопилот ведёт корабль', detail)
  const deviation = s.targetAngle - s.angle
  const error = s.targetThrottle - s.throttle
  const issue = problem(s)
  const left = Math.ceil(limits(s).recovery - s.danger)
  const timeLeft = `${left} с на коррекцию`
  if (issue === 'power') return hint('Добавьте тягу', `Тяга ${power}% · ${timeLeft}`, true)
  if (issue === 'load') return hint('Перегрузка', `Снизьте тягу до ${power}% · ${left} с`, true)
  if (issue === 'trim')
    return hint(error > 0 ? 'Увеличьте тягу' : 'Снизьте тягу', `Тяга ${power}% · ${timeLeft}`, true)
  const powerWarning = Math.abs(error) > (s.expert ? 0.15 : 0.3)
  if (powerWarning && !issue) return hint(error > 0 ? 'Увеличьте тягу' : 'Снизьте тягу', detail, true)
  if (Math.abs(deviation) > (s.expert ? 2.8 : 4)) {
    const target = issue === 'angle' ? `Наклон ${angle}° · ${timeLeft}` : detail
    return hint(
      deviation > 0 ? 'Наклоните вправо' : 'Наклоните влево',
      target,
      Math.abs(deviation) > angleLimit(s) * 0.64,
    )
  }
  if (Math.abs(error) > (s.expert ? 0.06 : 0.08)) {
    return hint(error > 0 ? 'Увеличьте тягу' : 'Снизьте тягу', detail)
  }
  return hint(s.time < 5 ? 'Отрыв от площадки' : 'Держите курс', detail)
}
