import { tv } from './platform'
import type { Controls, Flight, Guidance } from './flight'

export type DragonPhase = 'coast' | 'deorbit' | 'entry' | 'drogue' | 'main' | 'splashdown'

export type Dragon = {
  standalone: boolean
  releasedAt: number
  burnAt: number | null
  drogueAt: number | null
  mainAt: number | null
  splashAt: number | null
  heat: number
  progress: number
  touchdownSpeed: number
}

const coastTime = 18
const deorbitTime = 26
const entryTime = 54
const drogueHeight = 5.5
const mainHeight = 2
const windowSeconds = 8

const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
function smooth(start: number, end: number, x: number) {
  const u = clamp((x - start) / (end - start))
  return u * u * (3 - 2 * u)
}

function event(s: Flight, text: string) {
  s.events.push({ time: s.time, text })
}

export function releaseDragon(s: Flight, standalone = false) {
  s.phase = 'coast'
  s.focus = 'ship'
  s.dragon = {
    standalone,
    releasedAt: s.time,
    burnAt: null,
    drogueAt: null,
    mainAt: null,
    splashAt: null,
    heat: 0,
    progress: 0,
    touchdownSpeed: 0,
  }
  s.angle = s.targetAngle = s.turn = s.loadG = 0
  s.throttle = s.targetThrottle = s.danger = s.stress = s.waiting = 0
  event(s, standalone ? 'Crew Dragon на орбите' : 'Корабль отделён от второй ступени')
}

export function dragonCommand(s: Flight) {
  if (s.phase === 'coast') return 'Вернуться на Землю'
  if (s.phase === 'entry' && s.altitude <= drogueHeight) return 'Раскрыть тормозные'
  if (s.phase === 'drogue' && s.altitude <= mainHeight) return 'Раскрыть основные'
  return null
}

export function actDragon(s: Flight) {
  const d = s.dragon!
  s.waiting = s.stress = s.danger = 0
  if (s.phase === 'coast') {
    d.burnAt = s.time
    s.phase = 'deorbit'
    event(s, 'Грузовой отсек сброшен')
  } else if (s.phase === 'entry') {
    d.drogueAt = s.time
    s.phase = 'drogue'
    s.angle = s.targetAngle = s.turn = 0
    event(s, 'Раскрыты два тормозных парашюта')
  } else if (s.phase === 'drogue') {
    d.mainAt = s.time
    s.phase = 'main'
    event(s, 'Раскрыты четыре основных парашюта')
  }
}

// The entry corridor is a game challenge. The reference bank reverses as
// the capsule crosses the hottest part of the atmosphere.
function bank(s: Flight, stick: number, dt: number, u: number) {
  const active = smooth(0, 0.21, u) * (1 - smooth(0.65, 0.89, u))
  s.targetAngle = active * (s.expert ? 21 : 13) * Math.sin(2.45 * Math.PI * u + 0.6)
  const gust = s.expert ? active * Math.sin(23 * u) * 1.8 : 0
  const steer = s.auto ? clamp((s.targetAngle - s.angle) * 3, -18, 18) : 18 * stick
  s.turn += (steer + gust - s.turn) * dt * 5
  s.angle = clamp(s.angle + s.turn * dt, -55, 55)
  const error = Math.abs(s.angle - s.targetAngle) / (s.expert ? 12 : 25)
  s.danger = Math.max(0, s.danger + (error > 1 ? dt : -2 * dt))
  s.stress = clamp(Math.max(error * 0.6, s.danger / 6))
  s.accuracy += (clamp(1 - error * 0.45) - s.accuracy) / ++s.samples
  return error
}

// All flight times are compressed. During the last metres the altimeter
// and the descent rate run in real time so contact matches the waterline.
export function stepDragon(s: Flight, controls: Controls, dt: number): string | undefined {
  const d = s.dragon!
  if (s.phase === 'coast') {
    if (s.auto && s.time - d.releasedAt >= coastTime) actDragon(s)
    return
  }
  const elapsed = s.time - d.burnAt!
  if (s.phase === 'deorbit') {
    if (Math.abs(elapsed - 3) < dt / 2) event(s, 'Тормозной импульс')
    if (Math.abs(elapsed - 11) < dt / 2) event(s, 'Торможение завершено')
    const u = clamp(elapsed / deorbitTime)
    s.loadG = 0.24 * smooth(3, 4, elapsed) * (1 - smooth(10, 11, elapsed))
    s.speed = s.targetSpeed - 170 * smooth(3, 11, elapsed)
    s.altitude = s.targetAltitude - (s.targetAltitude - 118) * clamp((elapsed - 5) / (deorbitTime - 5)) ** 2
    d.progress = 0.2 * u
    if (u >= 1) {
      s.phase = 'entry'
      event(s, 'Вход в атмосферу')
    }
    return
  }
  if (dragonCommand(s)) {
    if (s.auto || (!s.expert && s.waiting >= windowSeconds)) {
      actDragon(s)
      return
    }
    s.waiting += dt
    s.altitude -= (dt * s.speed) / 1000
    s.stress = Math.min(1, s.waiting / windowSeconds)
    if (s.expert && s.waiting >= windowSeconds) {
      return s.phase === 'entry' ? 'Не раскрыты тормозные парашюты' : 'Не раскрыты основные парашюты'
    }
    return
  }
  if (s.phase === 'entry') {
    const u = clamp((elapsed - deorbitTime) / entryTime)
    const error = bank(s, controls.pitch, dt, u)
    if (s.expert && s.danger >= 6) return 'Крен за пределами допустимого при входе'
    d.progress = 0.2 + 0.45 * u
    const air = smooth(0.07, 0.47, u) * (1 - smooth(0.47, 0.88, u))
    d.heat = clamp(air * (0.91 + 0.09 * error))
    s.loadG = smooth(0.09, 0.42, u) + (3.1 + 0.85 * Math.min(2, error)) * air
    s.altitude = drogueHeight + (118 - drogueHeight) * (1 - u) ** 1.68
    s.speed = 156 + 7474 * (1 - smooth(0.08, 0.93, u))
    if (u === 1) s.angle = s.turn = s.targetAngle = s.stress = 0
  } else if (s.phase === 'drogue') {
    const age = s.time - d.drogueAt!
    s.speed = 156 - 102 * smooth(0, 3.2, age)
    s.loadG = 1 + 1.75 * Math.sin(Math.PI * clamp(age / 3.2))
    s.altitude = Math.max(mainHeight, s.altitude - (dt * s.speed * 3.15) / 1000)
    d.progress = 0.65 + 0.13 * clamp((drogueHeight - s.altitude) / (drogueHeight - mainHeight))
  } else if (s.phase === 'main') {
    const age = s.time - d.mainAt!
    s.speed = 54 - 46.6 * smooth(0, 4.5, age) + 0.17 * Math.sin(1.7 * age)
    s.loadG = 1 + 1.25 * Math.sin(Math.PI * clamp(age / 4.5))
    const pace = 1 + 6.5 * smooth(0, 3.5, age) * smooth(0.038, 0.27, s.altitude)
    s.altitude = Math.max(0, s.altitude - (dt * s.speed * pace) / 1000)
    d.progress = 0.78 + 0.22 * (1 - s.altitude / mainHeight)
    if (!s.altitude) {
      d.touchdownSpeed = s.speed
      d.splashAt = s.time
      s.phase = 'splashdown'
      s.loadG = 1
      s.speed = s.stress = 0
      event(s, 'Приводнение у побережья Флориды')
    }
  }
  s.maxG = Math.max(s.loadG, s.maxG)
}

export function dragonGuide(s: Flight): Guidance {
  const d = s.dragon!
  const action = s.auto ? null : dragonCommand(s)
  const guide = (title: string, detail: string, warning = false) => ({ title, detail, action, warning })
  if (s.phase === 'coast') {
    const left = Math.max(0, Math.ceil(coastTime - s.time + d.releasedAt))
    return guide(
      'Экипаж на орбите',
      s.auto ? 'До спуска ' + left + ' с · ' + (tv ? '△' : 'P') + ' для ожидания' : 'Спуск по вашей команде',
    )
  }
  if (s.phase === 'deorbit') {
    const age = s.time - d.burnAt!
    if (age < 3) return guide('Сброс грузового отсека', 'Подготовка к торможению')
    if (age < 11) return guide('Тормозной импульс', 'Dragon сходит с орбиты')
    return guide('Снижение', 'До входа в атмосферу ' + Math.ceil(deorbitTime - age) + ' с')
  }
  if (action) {
    const countdown = Math.max(1, Math.ceil(windowSeconds - s.waiting))
    return guide(
      'Парашюты готовы',
      s.expert ? 'Осталось ' + countdown + ' с' : 'Автораскрытие через ' + countdown + ' с',
      s.expert && countdown <= 4,
    )
  }
  if (s.phase === 'entry') {
    const delta = s.targetAngle - s.angle
    if (!s.auto && Math.abs(delta) > 3) {
      const alert = s.expert && Math.abs(delta) > 12
      const detail =
        'Крен ' +
        Math.round(s.targetAngle) +
        '°' +
        (alert ? ' · ' + Math.ceil(6 - s.danger) + ' с на коррекцию' : '')
      return guide(delta > 0 ? 'Крен вправо' : 'Крен влево', detail, alert)
    }
    return guide(
      d.heat > 0.6 ? 'Пик нагрева' : 'Вход в атмосферу',
      s.auto ? 'Автопилот держит крен' : 'Держите крен у метки',
    )
  }
  if (s.phase === 'drogue') return guide('Два тормозных парашюта', 'Основные на высоте 2 км')
  if (s.phase === 'main') return guide('Четыре основных парашюта', 'Приводнение у Флориды')
  return guide('Приводнение', 'Экипаж вернулся на Землю')
}
