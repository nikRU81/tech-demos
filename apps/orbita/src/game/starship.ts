import { sample, type Track } from '@/kit/timeline'
import { clamp } from '@/kit/math'
import type { Controls, Flight, Guidance } from './flight'

export const countV3 = 26
export const releaseInterval = 1.55
export const separation = 52
export const cutoff = 180
export const catchBooster = 96
export const catchShip = 91
export const totalMet = 22 * 3600 + 32 * 60 + 34
export const warpEnd = 21 * 3600 + 35 * 60 + 57
export type StarshipPhase =
  | 'insertion'
  | 'dispensing'
  | 'transfer'
  | 'depart'
  | 'braking'
  | 'hotEntry'
  | 'belly'
  | 'flip'
  | 'alignment'
  | 'caught'
  | 'partial'

export function initStarship() {
  return {
    met: -10,
    splitAt: -1,
    phaseAt: 0,
    elapsed: 0,
    returnAt: -1,
    climbAtCatch: 0,
    released: 0,
    releaseAge: -1,
    hatch: 0,
    heat: 0,
    bank: 0,
    targetBank: 0,
    offset: 0,
    drift: 0,
    grip: 0,
    boosterGrip: 0,
    clearance: 0,
    radius: 0,
    approach: 0,
    contactSpeed: 0,
    boosterSpeed: 0,
    shipCaught: false,
    boosterMiss: '',
  }
}
export type StarshipState = ReturnType<typeof initStarship>
const sat = (n: number) => clamp(n, 0, 1)
export function ease(from: number, to: number, t: number) {
  const u = sat((t - from) / (to - from))
  return u * u * (3 - 2 * u)
}
function track(rows: number[][]): Track {
  return {
    base: {},
    keys: rows.map(([frame, met, height, velocity, attitude, power]) => ({
      frame,
      curve: 'spline',
      values: { met, height, velocity, attitude, power },
    })),
  }
}

// Height above the launch / capture point in metres. Pitch from local vertical
// during ascent, from horizontal during the atmospheric roll on return.
const climb = track([
  [0, 0, 0, 0, 0, 1],
  [2, 2, 10, 10, 0, 1],
  [5, 5, 68, 27, 0, 1],
  [8, 8, 192, 50, 0, 1],
  [12, 13, 538, 90, 1, 1],
  [17, 25, 1870, 162, 6, 1],
  [26, 58, 10300, 405, 18, 0.8],
  [38, 95, 31100, 880, 38, 1],
  [52, 141, 68100, 1670, 56, 1],
  [66, 182, 98300, 2335, 65, 1],
  [90, 282, 131000, 3180, 73, 1],
  [123, 370, 164000, 4560, 80, 1],
  [148, 395, 185000, 5900, 85, 1],
  [180, 489, 208000, 7690, 90, 0],
])
const boost = track([
  [0, 141, 68100, 1670, 56, 0.13],
  [2, 143, 69850, 1630, 18, 0.1],
  [5, 146, 72200, 1600, -66, 0.69],
  [14, 182, 93900, 490, -90, 0],
  [23, 220, 101000, 344, -48, 0],
  [35, 270, 87000, 702, -13, 0],
  [52, 319, 45600, 1170, 4, 0],
  [63, 351, 15700, 815, 3, 0],
  [69, 367, 4920, 430, 1, 0],
  [71, 370, 3740, 361, 1, 0.8],
  [78, 377, 1500, 245, 0, 0.75],
  [84, 383, 422, 112, 0, 0.45],
  [89, 388, 92, 32, 0, 0.4],
  [93, 392, 15, 9, 0, 0.38],
  [96, 395, 0, 1.1, 0, 0.37],
])
const entry = track([
  [0, warpEnd, 255000, 7760, 0, 0.1],
  [6, warpEnd + 10, 255000, 7650, 0, 0],
  [14, 78800, 208000, 7680, 15, 0],
  [22, 79846, 119000, 7770, 32, 0],
  [31, 80210, 77900, 6900, 31, 0],
  [40, 80510, 54400, 4270, 26, 0],
  [50, 80850, 31700, 1110, 14, 0],
  [55, 80974, 20400, 317, 8, 0],
  [59, 81013, 13400, 224, 5, 0],
  [66, 81094, 4200, 103, 1, 0],
  [73, 81136, 1150, 81, 0, 0.92],
  [75, 81138, 992, 83, 9, 1],
  [77, 81140, 803, 76, 57, 0.98],
  [80, 81143, 452, 54, 96, 0.84],
  [83, 81146, 166, 31, 90, 0.73],
  [87, 81150, 32, 16, 90, 0.65],
  [90, 81153, 3, 4.5, 90, 0.62],
  [91, totalMet, 0, 0.85, 90, 0.62],
])
export const boosterPose = (age: number) => sample(boost, age)
export const shipPose = (age: number) => sample(entry, age)
export const ascentPose = (progress: number) => sample(climb, progress * cutoff)

const catchMet = boosterPose(catchBooster).met
const cutoffMet = ascentPose(1).met

export function trackAscent(s: Flight, climbMet: number) {
  const q = s.starship!
  if (s.booster.status === 'returning') return
  if (!q.climbAtCatch) {
    q.met = climbMet
    return
  }
  // Manual steering can leave the ship behind its nominal position at the catch.
  const remaining = (cutoffMet - climbMet) / (cutoffMet - q.climbAtCatch)
  q.met = cutoffMet - remaining * (cutoffMet - catchMet)
}

function record(s: Flight, text: string) {
  s.events.push({ time: s.starship!.met, text })
}
function change(s: Flight, phase: Flight['phase'], text: string) {
  s.phase = phase
  s.starship!.phaseAt = s.time
  s.waiting = s.danger = 0
  record(s, text)
}
function abort(s: Flight, reason: string) {
  s.reason = reason
  s.stress = 1
  s.throttle = s.targetThrottle = 0
  s.done = true
  change(s, 'failed', reason)
}
export function split(s: Flight) {
  const q = s.starship!
  q.splitAt = s.time
  q.met = 141
  s.booster.fuel = Math.max(0.16, s.booster.fuel * 0.24)
  s.booster.offset = 4.6
  s.booster.speed = s.speed
  s.booster.throttle = 0.13
  s.throttle = s.targetThrottle = 1
  record(s, 'Горячее разделение · Super Heavy начал разворот')
}
export function insert(s: Flight) {
  s.starship!.met = cutoffMet
  change(s, 'insertion', 'Двигатели выключены · полёт по инерции')
}
export function starCommand(s: Flight) {
  if (s.phase === 'orbit') return 'Выпустить Starlink V3'
  if (s.phase === 'depart') return 'Начать сход с орбиты'
  return null
}
export function starAction(s: Flight) {
  if (s.phase === 'orbit') {
    change(s, 'dispensing', 'Открытие грузового люка')
  } else if (s.phase === 'depart') {
    s.starship!.returnAt = s.time
    change(s, 'braking', 'Тормозной импульс')
  }
}

function approach(s: Flight, controls: Controls, dt: number, booster: boolean, left: number, target: number) {
  const q = s.starship!
  const body = booster ? s.booster : s
  const lateral = booster ? s.booster : q
  const auto = s.auto || (s.focus === 'booster') !== booster
  const tolerance = s.expert ? 0.72 : 1.3
  const trim = s.expert ? 0.095 : 0.17
  const wind = (s.expert ? 0.45 : 0.18) * Math.sin(left * 0.75 + (booster ? 0.4 : -1.2))
  const steer = auto
    ? clamp(-lateral.offset * 1.65 - lateral.drift * 0.26, -3.3, 3.3)
    : controls.pitch * (s.expert ? 3.1 : 2.4)
  lateral.drift += (steer + wind - lateral.drift) * dt * 3.8
  lateral.offset = clamp(lateral.offset + lateral.drift * dt, -11, 11)
  body.targetThrottle = target
  const thrust = auto ? clamp((target - body.throttle) * 6, -0.6, 0.6) : controls.thrust * 0.29
  body.throttle = sat(body.throttle + thrust * dt)
  const delta = Math.abs(target - body.throttle)
  const error = Math.max(Math.abs(lateral.offset) / tolerance, delta / trim)
  const within = error <= 1
  const allowClose = within || (left > 0.7 && error < 2.2)
  const grip = ease(3.6, 0.05, left) * (allowClose ? 1 : 0.36)
  if (booster) q.boosterGrip = grip
  else q.grip = grip
  if ((s.focus === 'booster') === booster) {
    q.clearance = body.altitude * 1000
    q.approach = Math.max(0, left)
    q.radius = tolerance
    s.stress = sat(error * 0.65)
    s.accuracy += (sat(1 - error * 0.35) - s.accuracy) / ++s.samples
  }
  if (left > 0) return
  const miss = Math.abs(lateral.offset) > tolerance
  const reason = miss
    ? 'Смещение за пределами захвата'
    : !within
      ? body.throttle > target
        ? 'Избыток тяги у башни'
        : 'Слишком жёсткий подход'
      : ''
  const contact = body.speed + Math.max(0, target - body.throttle) * 42
  body.throttle = body.targetThrottle = 0
  body.speed = body.altitude = 0
  q.radius = 0
  if (booster) {
    s.stress = reason ? 1 : 0
    q.climbAtCatch = ascentPose(s.progress).met
    q.boosterSpeed = contact
    q.boosterMiss = reason
    s.booster.status = reason ? 'lost' : 'landed'
    s.booster.touchdown = s.time
    record(s, reason ? 'Super Heavy · захват отменён' : 'Башня удерживает Super Heavy')
    return
  }
  q.contactSpeed = contact
  q.shipCaught = !reason
  if (reason) return abort(s, 'Starship · ' + reason.toLowerCase())
  s.loadG = 1
  s.stress = 0
  s.done = true
  if (s.booster.status !== 'landed') {
    s.reason = 'Захвачен только корабль. Super Heavy потерян.'
    change(s, 'partial', 'Starship захвачен · один из двух')
  } else change(s, 'caught', 'Башня удерживает Starship · двойной захват')
}
function returnBooster(s: Flight, controls: Controls, dt: number) {
  const q = s.starship!
  const b = s.booster
  const age = s.time - q.splitAt
  const pose = boosterPose(age)
  q.met = pose.met
  const tick = Math.round(age / dt)
  if (tick === Math.round(4.5 / dt)) s.focus = 'booster'
  if (tick === Math.round(5 / dt)) record(s, 'Super Heavy · обратное включение')
  if (tick === Math.round(71 / dt)) record(s, 'Super Heavy · посадочный импульс')
  b.progress = sat(age / catchBooster)
  b.altitude = pose.height / 1000
  b.speed = pose.velocity
  b.fuel = sat(0.24 - 0.132 * ease(4, 15, age) - 0.097 * ease(70, 96, age))
  if (age < 71) {
    b.throttle = b.targetThrottle = age < 2 ? 0.13 : age >= 5 && age < 14 ? 0.69 : 0
    if (s.focus === 'booster') s.stress = 0
    return
  }
  if (tick === Math.round(71 / dt)) b.throttle = 0.8
  approach(s, controls, dt, true, catchBooster - age, pose.power)
}

function reenter(s: Flight, controls: Controls, dt: number) {
  const q = s.starship!
  const t = s.time - q.returnAt
  const pose = shipPose(t)
  q.met = pose.met
  q.elapsed = t
  q.heat = ease(22, 35, t) * (1 - ease(38, 56, t))
  q.targetBank = (Math.sin(t * 0.37) * 0.47 + 0.16) * ease(20, 28, t) * (1 - ease(53, 63, t))
  s.altitude = pose.height / 1000
  s.speed = pose.velocity
  s.angle = s.targetAngle = 90 - pose.attitude
  s.fuel = Math.max(0.018, 0.124 - 0.026 * ease(0, 6, t) - 0.082 * ease(73, 91, t))
  s.loadG =
    0.11 +
    3.32 * ease(23, 41, t) * (1 - ease(41, 56, t)) +
    0.88 * ease(52, 62, t) +
    1.76 * ease(73, 77, t) * (1 - ease(78, 89, t))
  s.maxG = Math.max(s.maxG, s.loadG)
  if (t >= 22 && s.phase === 'braking') change(s, 'hotEntry', 'Вход в атмосферу · теплозащита')
  if (t >= 55 && s.phase === 'hotEntry') change(s, 'belly', 'Планирование на закрылках')
  if (t >= 73 && s.phase === 'belly') change(s, 'flip', 'Посадочный импульс и переворот')
  if (t >= 78 && s.phase === 'flip') {
    change(s, 'alignment', 'Starship · наведение на башню')
    q.offset = -3.8 + 1.5 * q.bank
    s.throttle = 0.9
  }
  if (t >= 78) {
    q.bank *= 1 - 2 * dt
    approach(s, controls, dt, false, catchShip - t, pose.power)
    return
  }
  s.throttle = s.targetThrottle = t < 6 ? 0.1 : t >= 73 ? pose.power : 0
  if (t < 22 || t >= 73) return
  const bankStep = s.auto ? clamp((q.targetBank - q.bank) * 3, -1, 1) : controls.pitch
  q.bank = clamp(q.bank + bankStep * dt * 0.88, -1, 1)
  const bankError = Math.abs(q.bank - q.targetBank)
  q.heat = Math.min(1.4, q.heat * (1 + 0.34 * bankError))
  s.stress = sat(bankError * q.heat)
  s.accuracy += (sat(1 - bankError * 0.72) - s.accuracy) / ++s.samples
  s.danger = Math.max(0, s.danger + (q.heat > (s.expert ? 1.16 : 1.32) ? dt : -0.8 * dt))
  if (s.danger > (s.expert ? 4 : 6)) abort(s, 'Перегрев при входе в атмосферу')
}

export function stepStarship(s: Flight, controls: Controls, dt: number) {
  const q = s.starship!
  const age = s.time - q.phaseAt
  if (s.booster.status === 'returning') returnBooster(s, controls, dt)
  else if (s.focus === 'booster' && s.time - s.booster.touchdown >= 4) {
    s.focus = 'ship'
    s.stress = 0
  }
  if (s.phase === 'failed') {
    s.done = s.booster.status !== 'returning'
    return
  }
  if (s.phase === 'ascent') return
  if (s.phase === 'insertion') {
    const burn = ease(14, 20, age)
    q.met = age < 14 ? 489 + (1081 * age) / 14 : 1570 + 20 * burn
    s.altitude = 208 + 47 * ease(0, 14, age)
    s.speed = 7690 - 66 * ease(0, 14, age) + 136 * burn
    s.throttle = s.targetThrottle = age >= 14 && age < 20 ? 0.11 : 0
    s.loadG = s.throttle * 1.3
    s.fuel = 0.145 - 0.021 * burn
    if (age >= 20) change(s, 'orbit', 'Круговая орбита · 255 км')
  } else if (s.phase === 'orbit' || s.phase === 'depart') {
    if (s.phase === 'orbit') q.met = 1590 + 510 * ease(0, 4, age)
    if (s.auto && age >= (s.phase === 'orbit' ? 4 : 3.5)) starAction(s)
  } else if (s.phase === 'dispensing') {
    const end = (countV3 - 1) * releaseInterval
    const elapsed = age - 2.25
    q.hatch = ease(0, 2.2, age) * (1 - ease(end + 2.2, end + 4.6, elapsed))
    q.releaseAge = elapsed
    q.met = Math.max(q.met, 2100 + ease(0, 2.25, age) + 2559 * sat(elapsed / end))
    q.released = clamp(1 + Math.floor((elapsed + 1e-8) / releaseInterval), 0, countV3)
    if (elapsed >= end + 5) change(s, 'transfer', 'Все 26 спутников Starlink V3 отделены')
  } else if (s.phase === 'transfer') {
    q.met = 4660 + (warpEnd - 4660) * ease(0, 13, age)
    q.releaseAge += dt
    if (age >= 13) change(s, 'depart', '14 витков · окно возвращения в Старбейз')
  } else if (q.returnAt >= 0) reenter(s, controls, dt)
}

export function starGuide(s: Flight): Guidance | null {
  const q = s.starship!
  const b = s.booster
  const msg = (title: string, detail: string, warning = false, action: string | null = null) => ({
    title,
    detail,
    warning,
    action,
  })
  if (s.phase === 'failed') return msg('Миссия прервана', s.reason, true)
  if (s.phase === 'caught') return msg('Двойной захват', '26 спутников на орбите')
  if (s.phase === 'partial') return msg('Starship захвачен', 'Ускоритель потерян', true)
  const first = s.focus === 'booster'
  if (first && b.status === 'landed') return msg('Super Heavy захвачен', 'Корабль продолжает полёт')
  if (first && b.status === 'lost') return msg('Захват отменён', q.boosterMiss, true)
  if (q.radius && (first || s.phase === 'alignment')) {
    const body = first ? b : s
    const offset = first ? b.offset : q.offset
    const diff = body.targetThrottle - body.throttle
    const trim = Math.abs(diff) > (s.expert ? 0.075 : 0.14)
    const drift = Math.abs(offset) > q.radius * 0.8
    const hint = drift
      ? offset > 0
        ? 'Левее'
        : 'Правее'
      : trim
        ? diff > 0
          ? 'Добавьте тягу'
          : 'Снизьте тягу'
        : 'Удерживайте центр'
    const power = Math.round(body.targetThrottle * 100)
    return msg(
      s.auto ? 'Сближение с башней' : hint,
      'До захвата ' + Math.ceil(q.approach) + ' с · Тяга ' + power + '%',
      !s.auto && (trim || drift),
    )
  }
  if (first) {
    const t = s.time - q.splitAt
    return msg(
      t < 14 ? 'Обратный импульс' : t < 24 ? 'Выход к апогею' : 'Спуск Super Heavy',
      'Возврат в Старбейз · ' + Math.ceil(catchBooster - t) + ' с',
    )
  }
  if (s.phase === 'insertion')
    return msg(s.throttle ? 'Повторный запуск' : 'Полёт по инерции', 'Формирование орбиты')
  if (s.phase === 'orbit' || s.phase === 'depart')
    return msg(
      s.phase === 'orbit' ? 'Орбита достигнута' : 'Окно возвращения',
      s.auto ? 'Автопилот готовит манёвр' : 'Подтвердите команду',
      false,
      s.auto ? null : starCommand(s),
    )
  if (s.phase === 'dispensing')
    return msg(
      'Starlink V3 · ' + q.released + ' из 26',
      q.released === 0 ? 'Открытие люка' : q.released < countV3 ? 'Вывод спутников' : 'Закрытие люка',
    )
  if (s.phase === 'transfer')
    return msg(
      'Полёт по орбите',
      'Виток ' + Math.min(14, 1 + Math.floor(q.met / 5500)) + ' из 14 · Ускорение времени',
    )
  if (s.phase === 'braking')
    return msg(s.throttle ? 'Тормозной импульс' : 'Сход с орбиты', 'Разворот теплозащитой вперёд')
  if (s.phase === 'hotEntry')
    return msg(
      s.danger > 0 ? 'Перегрев' : 'Вход в атмосферу',
      s.auto
        ? 'Управление креном'
        : Math.abs(q.bank - q.targetBank) < 0.18
          ? 'Крен в норме'
          : q.bank < q.targetBank
            ? 'Крен вправо'
            : 'Крен влево',
      s.danger > 0,
    )
  if (s.phase === 'belly') return msg('Планирование', 'Снижение на закрылках')
  if (s.phase === 'flip') return msg('Переворот', 'Приготовьтесь к захвату')
  return null
}
