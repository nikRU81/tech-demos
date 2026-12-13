import { describe, expect, test } from 'bun:test'
import { act, advance, createFlight, createReturnFlight, guidance, toggleAuto } from '../src/game/flight'
import { Session } from '../src/game/session'

const idle = { pitch: 0, thrust: 0 }

describe('От орбиты до приводнения', () => {
  test.each([false, true])('последовательность полного полёта на автоматике, эксперт %s', (expert) => {
    const s = createFlight('falcon', true, { crew: true, expert })
    const sections = new Set([s.phase])
    let previous = 200
    let heat = 0
    let ascending = false
    for (let i = 0; i < 5000 && !s.done; i++) {
      advance(s, 0.1, idle)
      sections.add(s.phase)
      if (!s.dragon) continue
      heat = Math.max(heat, s.dragon.heat)
      if (s.altitude > previous || s.altitude < 0) ascending = true
      previous = s.altitude
    }
    expect([...sections]).toEqual([
      'countdown',
      'ascent',
      'orbit',
      'coast',
      'deorbit',
      'entry',
      'drogue',
      'main',
      'splashdown',
    ])
    expect(ascending).toBe(false)
    expect(heat).toBeGreaterThan(0.85)
    expect(s.altitude).toBe(0)
    expect(s.speed).toBe(0)
    expect(s.dragon!.touchdownSpeed).toBeGreaterThan(7)
    expect(s.dragon!.touchdownSpeed).toBeLessThan(8)
    expect(s.booster.status).toBe('landed')
    expect(s.dragon!.splashAt).toBe(s.time)
    const messages = s.events.map((e) => e.text)
    expect(new Set(messages).size).toBe(messages.length)
    expect(messages.slice(-7)).toEqual([
      'Грузовой отсек сброшен',
      'Тормозной импульс',
      'Торможение завершено',
      'Вход в атмосферу',
      'Раскрыты два тормозных парашюта',
      'Раскрыты четыре основных парашюта',
      'Приводнение у побережья Флориды',
    ])
  })

  test('спуск по команде после произвольного ожидания и переход на автопилот', () => {
    const s = createReturnFlight(false, true)
    advance(s, 1190, idle)
    expect(s.phase).toBe('coast')
    expect(s.altitude).toBe(200)
    expect(s.booster.status).toBe('none')
    expect(guidance(s).action).toBe('Вернуться на Землю')
    act(s)
    expect(s.phase).toBe('deorbit')
    act(s)
    expect(s.dragon!.drogueAt).toBeNull()
    advance(s, 35, idle)
    toggleAuto(s)
    advance(s, 180, idle)
    expect(s.phase).toBe('splashdown')
    expect(s.events.filter((e) => e.text === 'Тормозной импульс')).toHaveLength(1)
  })

  test('в стандартном режиме автоматическое раскрытие страхует игрока', () => {
    const s = createReturnFlight(false, false)
    act(s)
    advance(s, 81, idle)
    expect(guidance(s).action).toBe('Раскрыть тормозные')
    advance(s, 150, idle)
    expect(s.phase).toBe('splashdown')
    expect(s.auto).toBe(false)
  })

  test('в экспертном режиме есть время на исправление крена', () => {
    const s = createReturnFlight(false, true)
    act(s)
    advance(s, 30, { pitch: 1, thrust: 0 })
    expect(guidance(s).warning).toBe(true)
    const recovered = structuredClone(s)
    toggleAuto(recovered)
    advance(recovered, 200, idle)
    expect(recovered.phase).toBe('splashdown')
    advance(s, 7, idle)
    expect(s.phase).toBe('failed')
    expect(s.reason).toMatch(/Крен/)
    expect(s.dragon!.splashAt).toBeNull()
  })

  test.each([false, true])('пропуск ручного раскрытия, основные %s', (main) => {
    const s = createReturnFlight(true, true)
    advance(s, main ? 114 : 97, idle)
    toggleAuto(s)
    advance(s, 6, idle)
    expect(guidance(s).action).toBe(main ? 'Раскрыть основные' : 'Раскрыть тормозные')
    expect(guidance(s).warning).toBe(true)
    const recovered = structuredClone(s)
    act(recovered)
    toggleAuto(recovered)
    advance(recovered, 130, idle)
    expect(recovered.phase).toBe('splashdown')
    advance(s, 5, idle)
    expect(s.phase).toBe('failed')
    expect(s.reason).toMatch(main ? /основные/ : /тормозные/)
  })

  test('результат входа в атмосферу не зависит от кадровой частоты', () => {
    const s = createReturnFlight(true, true)
    advance(s, 61.397, idle)
    const other = structuredClone(s)
    for (let i = 0; i < 2000; i++) advance(s, 0.05, idle)
    advance(other, 100, idle)
    expect(s.phase).toBe('splashdown')
    expect(s.dragon).toEqual(other.dragon)
    expect(s.events).toEqual(other.events)
    expect(s.maxG).toBe(other.maxG)
  })

  test.each(['falcon', 'soyuz', 'pslv'] as const)('спутник на %s остаётся на орбите', (id) => {
    const game = new Session()
    game.crewSelected = false
    game.select(id)
    game.command('return')
    expect(game.flight).toBeNull()
    game.command('auto')
    game.command('start')
    game.tick(500)
    game.tick(5)
    expect(game.history[0].phase).toBe('deployed')
    game.command('observe')
    game.tick(1200)
    expect(game.observing).toBe(true)
    expect(game.flight!.altitude).toBe(game.target)
    expect(game.flight!.dragon).toBeNull()
    expect(game.history).toHaveLength(1)
  })

  test('короткий сценарий доступен с орбиты, пауза, повтор, море и перезапуск', () => {
    const g = new Session()
    g.command('auto')
    g.command('return')
    expect(g.startTime).toBe(0)
    expect(g.view).toBe('chase')
    expect(g.flight!.phase).toBe('coast')
    g.setSpeed(8)
    for (let i = 0; i < 80; i++) g.tick(0.1)
    g.command('pause')
    const frozen = structuredClone(g.flight)
    g.tick(10)
    expect(g.flight).toEqual(frozen)
    g.command('pause')
    for (let i = 0; i < 230 && !g.menu; i++) g.tick(0.1)
    expect(g.menu).toBe('report')
    expect(g.history).toHaveLength(1)
    expect(g.history[0].phase).toBe('splashdown')
    const events = structuredClone(g.flight!.events)
    g.command('observe')
    g.tick(60)
    expect(g.flight!.altitude).toBe(0)
    g.command('action')
    g.command('replay')
    g.seek(-10)
    expect(g.flight!.time).toBe(0)
    g.seek(73)
    expect(g.flight!.phase).toBe('entry')
    expect(g.flight!.dragon!.heat).toBeGreaterThan(0.75)
    g.seek(133)
    expect(g.flight!.phase).toBe('main')
    g.seek(104)
    expect(g.flight!.phase).toBe('drogue')
    expect(g.flight!.dragon!.mainAt).toBeNull()
    g.command('endReplay')
    expect(g.flight!.events).toEqual(events)
    expect(g.history).toHaveLength(1)
    g.command('retry')
    expect(g.flight!.phase).toBe('coast')
    expect(g.flight!.time).toBe(0)
    expect(g.flight!.dragon!.mainAt).toBeNull()
  })
})
