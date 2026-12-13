import { describe, expect, test } from 'bun:test'
import { act, advance, createFlight, guidance, switchFocus, toggleAuto } from '../src/game/flight'
import type { Controls, Flight } from '../src/game/flight'

const idle = { pitch: 0, thrust: 0 }

function runUntil(s: Flight, check: () => boolean, controls = idle) {
  for (let frame = 0; frame < 3600 && !s.done && !check(); frame++) {
    advance(s, 0.1, controls)
  }
  expect(check()).toBe(true)
}

function nudge(error: number, tolerance: number) {
  return Math.abs(error) > tolerance ? Math.sign(error) : 0
}

// Use only the two axes and the action offered to a player by the cockpit.
function flyByHand(s: Flight): Controls {
  if (guidance(s).action) act(s)
  const b = s.booster
  if (s.focus === 'booster') {
    return { pitch: nudge(-b.offset, 0.07), thrust: nudge(b.targetThrottle - b.throttle, 0.035) }
  }
  return { pitch: nudge(s.targetAngle - s.angle, 2), thrust: nudge(s.targetThrottle - s.throttle, 0.04) }
}

const vehicles = [
  ['falcon', 2, 675],
  ['soyuz', 3, 817],
  ['pslv', 4, 650],
] as const

describe('Полёт от кресла пилота до отделения спутника', () => {
  test.each(vehicles)('%s проходит все ступени на автопилоте', (id, count, altitude) => {
    const s = createFlight(id, true)
    expect(s.time).toBe(-10)
    advance(s, 9.5, idle)
    expect(s.phase).toBe('countdown')
    expect(s.altitude).toBe(0)
    advance(s, 0.5, idle)
    expect(s.phase).toBe('ascent')
    advance(s, 300, idle)
    expect(s.done).toBe(true)
    expect(s.phase).toBe('deployed')
    expect(s.stage).toBe(count)
    expect(s.altitude).toBe(altitude)
    expect(s.speed).toBe(s.targetSpeed)
    expect(s.progress).toBe(1)
    expect(s.sideBoosters).toBe(false)
    expect(s.fairing).toBe(false)
    expect(s.time).toBeGreaterThan(170)
    expect(s.time).toBeLessThan(260)
    expect(s.booster.status).toBe(id === 'falcon' ? 'landed' : 'none')
    expect(s.events.every((e, i) => i === 0 || e.time >= s.events[i - 1].time)).toBe(true)
  })

  test.each(vehicles)('%s можно завершить вручную', (id, count) => {
    const s = createFlight(id)
    const visited = new Set<number>()
    const commands = new Set<string>()
    for (let frame = 0; frame < 600 && !s.done; frame++) {
      visited.add(s.stage)
      const { action } = guidance(s)
      if (action) commands.add(action)
      advance(s, 0.5, flyByHand(s))
    }
    expect(s.phase).toBe('deployed')
    expect(s.done).toBe(true)
    expect(s.auto).toBe(false)
    expect(visited.size).toBe(count)
    expect(commands.size).toBeGreaterThanOrEqual(3)
    expect(s.reason).toBe('')
  })
})

describe('Управление и последствия ошибок', () => {
  test.each(vehicles)('%s реагирует на ручное управление и позволяет исправить ошибку', (id) => {
    const s = createFlight(id)
    advance(s, 11, idle)
    act(s)
    expect(s.stage).toBe(1)
    const other = structuredClone(s)
    advance(s, 2, { pitch: 1, thrust: -1 })
    advance(other, 2, idle)
    expect(s.angle).toBeGreaterThan(other.angle)
    expect(s.throttle).toBeLessThan(other.throttle)
    expect(s.speed).toBeLessThan(other.speed)
    expect(s.altitude).toBeLessThan(other.altitude)
    expect(guidance(s).warning).toBe(true)
    advance(s, 2, { pitch: 1, thrust: -1 })
    expect(s.throttle).toBe(0)
    toggleAuto(s)
    advance(s, 300, idle)
    expect(s.phase).toBe('deployed')
  })

  test('длительное отклонение завершает попытку и объясняет причину', () => {
    const s = createFlight('pslv')
    advance(s, 30, { pitch: 1, thrust: 0 })
    expect(s.phase).toBe('failed')
    expect(s.done).toBe(true)
    expect(s.reason.length).toBeGreaterThan(5)
    const frozen = structuredClone(s)
    act(s)
    toggleAuto(s)
    switchFocus(s)
    advance(s, 2, idle)
    expect(s).toEqual(frozen)
  })

  test('на ожидании разделения есть время отреагировать и есть предел', () => {
    const s = createFlight('soyuz', true)
    runUntil(s, () => s.stageReady)
    toggleAuto(s)
    advance(s, 4, idle)
    expect(guidance(s).action).toBeTruthy()
    const saved = structuredClone(s)
    act(saved)
    expect(saved.stage).toBe(2)
    expect(saved.sideBoosters).toBe(false)
    advance(s, 45, idle)
    expect(s.phase).toBe('failed')
  })

  test('обтекатель снимается одной командой без остановки полёта', () => {
    const s = createFlight('pslv', true)
    runUntil(s, () => !s.sideBoosters)
    expect(s.stage).toBe(1)
    runUntil(s, () => s.stage === 3 && s.progress > 0.5)
    toggleAuto(s)
    const h = s.altitude
    advance(s, 3, idle)
    expect(s.altitude).toBeGreaterThan(h)
    expect(s.fairing).toBe(true)
    act(s)
    act(s)
    expect(s.fairing).toBe(false)
    expect(s.stage).toBe(3)
    expect(guidance(s).action).toBeNull()
  })

  test('на орбите время на отделение спутника не ограничено', () => {
    const s = createFlight('soyuz', true)
    runUntil(s, () => s.phase === 'orbit')
    toggleAuto(s)
    advance(s, 40, idle)
    expect(s.done).toBe(false)
    expect(guidance(s).action).toBeTruthy()
    act(s)
    expect(s.done).toBe(true)
    expect(s.phase).toBe('deployed')
  })

  test('частота кадров и восстановление из записи не влияют на результат', () => {
    const s = createFlight('falcon', true, { crew: true, expert: true })
    advance(s, 31.073, idle)
    const restored = JSON.parse(JSON.stringify(s)) as Flight
    for (let i = 0; i < 1440; i++) advance(s, 1 / 12, idle)
    advance(restored, 120, idle)
    expect(s.time).toBe(restored.time)
    expect(s.progress).toBe(restored.progress)
    expect(s.loadG).toBe(restored.loadG)
    expect(s.maxG).toBe(restored.maxG)
    expect(s.accuracy).toBe(restored.accuracy)
    expect(s.stress).toBe(restored.stress)
    expect(s.events).toEqual(restored.events)
    expect(s.booster).toEqual(restored.booster)
  })
})

describe('Одновременный полёт двух аппаратов', () => {
  function takeBooster() {
    const s = createFlight('falcon', true)
    switchFocus(s)
    expect(s.focus).toBe('ship')
    runUntil(s, () => s.booster.status === 'returning')
    toggleAuto(s)
    switchFocus(s)
    expect(s.focus).toBe('booster')
    return s
  }

  test('ручная посадка не останавливает выведение спутника', () => {
    const s = takeBooster()
    const altitude = s.altitude
    for (let frame = 0; frame < 1800 && s.booster.status === 'returning'; frame++) {
      advance(s, 0.1, flyByHand(s))
    }
    expect(s.booster.status).toBe('landed')
    expect(s.booster.altitude).toBe(0)
    expect(s.altitude).toBeGreaterThan(altitude)
    expect(s.fairing).toBe(false)
    expect(s.done).toBe(false)
    advance(s, 3, idle)
    expect(s.focus).toBe('ship')
    toggleAuto(s)
    advance(s, 300, idle)
    expect(s.phase).toBe('deployed')
  })

  test('промах мимо площадки не отменяет доставку спутника', () => {
    const s = takeBooster()
    for (let frame = 0; frame < 1800 && s.booster.status === 'returning'; frame++) {
      advance(s, 0.1, { ...flyByHand(s), pitch: 1 })
    }
    expect(s.booster.status).toBe('lost')
    toggleAuto(s)
    advance(s, 300, idle)
    expect(s.phase).toBe('deployed')
    expect(s.done).toBe(true)
  })

  test('после пропуска сброса обтекателя ступень может вернуться', () => {
    const s = createFlight('falcon', true)
    runUntil(s, () => s.progress > 0.41)
    toggleAuto(s)
    runUntil(s, () => s.phase === 'failed')
    expect(s.done).toBe(false)
    expect(s.booster.status).toBe('returning')
    advance(s, 140, idle)
    expect(s.booster.status).toBe('landed')
    expect(s.done).toBe(true)
  })

  test('смена фокуса сохраняет выбранный режим и обе ветки продолжают полёт', () => {
    const s = takeBooster()
    switchFocus(s)
    expect(s.auto).toBe(false)
    const altitude = s.booster.altitude
    advance(s, 10, idle)
    expect(s.booster.altitude).toBeLessThan(altitude)
    toggleAuto(s)
    switchFocus(s)
    expect(s.auto).toBe(true)
    advance(s, 300, { pitch: 1, thrust: -1 })
    expect(s.phase).toBe('deployed')
    expect(s.booster.status).toBe('landed')
  })
})

describe('Корабль Crew Dragon', () => {
  test('сценарий экипажа доступен только на Falcon 9', () => {
    expect(createFlight('falcon').crew).toBe(false)
    expect(createFlight('falcon').expert).toBe(false)
    for (const id of ['soyuz', 'pslv'] as const) {
      const s = createFlight(id, false, { crew: true })
      expect(s.crew).toBe(false)
      expect(s.fairing).toBe(true)
    }
  })

  test('корабль летит без обтекателя, после выведения отделяется от ступени', () => {
    const s = createFlight('falcon', true, { crew: true })
    expect(s.crew).toBe(true)
    expect(s.fairing).toBe(false)
    expect(s.loadG).toBe(1)
    runUntil(s, () => s.phase === 'orbit')
    toggleAuto(s)
    expect(s.altitude).toBe(200)
    expect(s.maxG).toBeGreaterThan(1)
    expect(s.loadG).toBe(0)
    expect(guidance(s).action).toBe('Отделить корабль')
    act(s)
    expect(s.phase).toBe('coast')
    expect(s.done).toBe(false)
    expect(guidance(s).action).toBe('Вернуться на Землю')
    expect(s.booster.status).toBe('landed')
    expect(s.events.map((e) => e.text).join(' ')).not.toMatch(/спутник|обтекател/i)
    expect(guidance(s).title).toContain('Экипаж')
  })
})

describe('Режим «Эксперт»', () => {
  const scenarios = [
    ['Crew Dragon', 'falcon', true],
    ['PACE', 'falcon', false],
    ['MetOp-A', 'soyuz', false],
    ['AstroSat', 'pslv', false],
  ] as const
  test.each(scenarios)('%s проходит на автопилоте', (_, id, crew) => {
    const s = createFlight(id, true, { expert: true, crew })
    expect(s.expert).toBe(true)
    advance(s, 480, idle)
    expect(s.phase).toBe(crew ? 'splashdown' : 'deployed')
    expect(s.done).toBe(true)
    expect(s.stress).toBe(0)
    expect(s.loadG).toBe(crew ? 1 : 0)
    expect(s.accuracy).toBeGreaterThan(0.9)
    expect(s.accuracy).toBeLessThanOrEqual(1)
    if (id === 'falcon') expect(s.booster.status).toBe('landed')
  })

  test.each(scenarios)('%s проходит с ручным управлением', (_, id, crew) => {
    const s = createFlight(id, false, { expert: true, crew })
    let tookBooster = false
    for (let k = 0; k < 2400 && !s.done; k++) {
      if (!tookBooster && s.booster.status === 'returning') {
        switchFocus(s)
        tookBooster = true
      }
      advance(s, 0.2, flyByHand(s))
    }
    expect(s.auto).toBe(false)
    expect(s.phase).toBe(crew ? 'splashdown' : 'deployed')
    expect(s.done).toBe(true)
    expect(s.accuracy).toBeGreaterThan(0.65)
    expect(s.accuracy).toBeLessThanOrEqual(1)
    if (id === 'falcon') expect(s.booster.status).toBe('landed')
  })

  test('порывы отклоняют корабль, перегрузку можно исправить', () => {
    const s = createFlight('falcon', false, { expert: true, crew: true })
    const casual = createFlight('falcon', false, { crew: true })
    advance(s, 26, idle)
    advance(casual, 26, idle)
    expect(s.angle).not.toBe(casual.angle)
    expect(s.phase).toBe('ascent')
    expect(s.stress).toBeGreaterThan(casual.stress)
    expect(s.accuracy).toBeLessThan(1)
    expect(guidance(s).warning).toBe(true)
    const saved = structuredClone(s)
    toggleAuto(saved)
    advance(saved, 480, idle)
    expect(saved.phase).toBe('splashdown')
    advance(s, 12, idle)
    advance(casual, 12, idle)
    expect(casual.phase).toBe('ascent')
    expect(s.phase).toBe('failed')
    expect(s.stress).toBe(1)
    expect(s.reason).toMatch(/перегрузк|тяг/i)
  })

  test('таймер подтверждения короче, перед пропуском есть предупреждение', () => {
    const s = createFlight('soyuz', true, { expert: true })
    runUntil(s, () => s.stageReady)
    toggleAuto(s)
    advance(s, 6, idle)
    expect(guidance(s).warning).toBe(true)
    expect(guidance(s).action).toBeTruthy()
    advance(s, 5, idle)
    expect(s.phase).toBe('failed')
    expect(s.reason).toContain('разделение')
  })

  test('та же неточность посадки в «Эксперте» приводит к промаху', () => {
    function landOffCentre(expert: boolean) {
      const s = createFlight('falcon', true, { expert, crew: true })
      runUntil(s, () => s.booster.status === 'returning')
      toggleAuto(s)
      switchFocus(s)
      const b = s.booster
      for (let k = 0; k < 3000 && b.status === 'returning'; k++) {
        advance(s, 0.05, {
          pitch: nudge(0.15 - b.offset, 0.01),
          thrust: nudge(b.targetThrottle - b.throttle, 0.03),
        })
      }
      return b.status
    }
    expect(landOffCentre(false)).toBe('landed')
    expect(landOffCentre(true)).toBe('lost')
  })

  test('финальную команду экипажа также нужно подтвердить вовремя', () => {
    const s = createFlight('falcon', true, { expert: true, crew: true })
    runUntil(s, () => s.phase === 'orbit')
    toggleAuto(s)
    expect(guidance(s).action).toBe('Отделить корабль')
    advance(s, 11, idle)
    expect(s.phase).toBe('failed')
    expect(s.reason).toContain('Корабль')
  })
})
