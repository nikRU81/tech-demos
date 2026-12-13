import { describe, expect, test } from 'bun:test'
import { advance, act, createFlight, guidance, switchFocus, type Flight } from '../src/game/flight'
import { Session } from '../src/game/session'
import { timecode } from '../src/game/catalog'
import { totalMet, countV3 } from '../src/game/starship'

const neutral = { pitch: 0, thrust: 0 }
function until(s: Flight, ok: (s: Flight) => boolean, step = 0.125) {
  for (let i = 0; i < 600 / step && !s.done && !ok(s); i++) advance(s, step, neutral)
  expect(ok(s)).toBe(true)
}
const automatic = () => createFlight('starship', true, { expert: true })

describe('Starship / Starlink V3', () => {
  test('the same clock labels events on both stages', () => {
    const s = automatic()
    until(s, (s) => s.booster.status === 'landed')
    for (const [event, met] of [
      ['обратное включение', 146],
      ['посадочный импульс', 370],
      ['удерживает Super Heavy', 395],
    ] as const) {
      expect(Math.round(s.events.find((e) => e.text.includes(event))!.time)).toBe(met)
    }
  })
  test('the clock keeps running after manual steering delays the ship during booster recovery', () => {
    const s = createFlight('starship', true)
    until(s, (v) => v.focus === 'booster')
    s.auto = false
    switchFocus(s)
    advance(s, 60, neutral)
    s.auto = true
    until(s, (v) => v.booster.status === 'landed', 1 / 60)
    const caught = s.starship!.met
    expect(caught).toBeCloseTo(395)
    advance(s, 0.25, neutral)
    expect(s.starship!.met).toBeGreaterThan(caught)
    expect(s.starship!.met).toBeLessThan(caught + 2)
    until(s, (v) => v.phase === 'insertion', 1 / 60)
    expect(s.starship!.met).toBeCloseTo(489)
  })
  test('simultaneous hot staging, booster capture, 26 ejections and second catch', () => {
    const s = automatic()
    const order = new Set<string>()
    const released = new Set<number>()
    let met = -10
    for (let i = 0; i < 4800 && !s.done; i++) {
      advance(s, 0.1, neutral)
      const q = s.starship!
      if (q.met < met - 0.0001) throw new Error('MET regressed ' + met + ' → ' + q.met)
      met = q.met
      order.add(s.phase)
      released.add(q.released)
      if (s.booster.status === 'returning') {
        expect(s.stage).toBe(2)
        expect(s.speed).toBeGreaterThan(1600)
      }
      if (q.released > 0 && q.released < countV3) {
        expect(q.hatch).toBe(1)
        expect(s.booster.status).toBe('landed')
      }
    }
    expect(s.fairing).toBe(false)
    expect(s.crew).toBe(false)
    expect(s.sideBoosters).toBe(false)
    expect([...released]).toEqual(Array.from({ length: 27 }, (_, i) => i))
    expect([...order]).toEqual([
      'countdown',
      'ascent',
      'insertion',
      'orbit',
      'dispensing',
      'transfer',
      'depart',
      'braking',
      'hotEntry',
      'belly',
      'flip',
      'alignment',
      'caught',
    ])
    expect(s.starship!.met).toBe(totalMet)
    expect(timecode(s.starship!.met)).toBe('T+22:32:34')
    expect(s.starship!.grip).toBe(1)
    expect(s.starship!.boosterGrip).toBe(1)
    expect(s.starship!.hatch).toBe(0)
    expect(new Set(s.events.map((e) => e.text)).size).toBe(s.events.length)
  })
  test('deterministic at low and high frame rates, even across warp', () => {
    const a = automatic(),
      b = automatic()
    for (let i = 0; i < 38000 && !a.done; i++) advance(a, 0.01, neutral)
    for (let i = 0; i < 450 && !b.done; i++) advance(b, 0.9, neutral)
    expect(a.starship).toEqual(b.starship)
    expect(a.booster).toEqual(b.booster)
    expect(a.events).toEqual(b.events)
  })
  test('unattended stage continues when switching vehicles', () => {
    const s = automatic()
    until(s, (v) => v.focus === 'booster')
    switchFocus(s)
    expect(s.focus).toBe('ship')
    until(s, (v) => v.booster.status === 'landed')
    expect(s.phase).toBe('ascent')
    expect(s.stage).toBe(2)
    expect(s.altitude).toBeGreaterThan(150)
  })
  test('one missed catch keeps satellite and ship objectives playable', () => {
    const s = automatic()
    until(s, (v) => v.focus === 'booster' && v.starship!.radius > 0)
    s.auto = false
    until(s, (v) => v.booster.status === 'lost')
    expect(s.done).toBe(false)
    s.auto = true
    advance(s, 300, neutral)
    expect(s.phase).toBe('partial')
    expect(s.starship!.shipCaught).toBe(true)
    expect(s.starship!.released).toBe(26)
    expect(s.starship!.boosterGrip).toBeLessThan(1)
  })
  test('manual hot staging, cargo hatch, deorbit, bank and both catches', () => {
    const s = createFlight('starship', false, { expert: true })
    const enter: string[] = []
    const stick = (v: number) => Math.min(1, Math.max(-1, v))
    for (let i = 0; i < 5000 && !s.done; i++) {
      const q = s.starship!,
        b = s.booster,
        first = s.focus === 'booster'
      const cmd = guidance(s).action
      if (cmd) {
        enter.push(cmd)
        act(s)
      }
      const body = first ? b : s
      const align = q.radius && (first || s.phase === 'alignment')
      const pitch = align
        ? (first ? -b.offset : -q.offset) * 0.7
        : s.phase === 'hotEntry'
          ? (q.targetBank - q.bank) * 3
          : (s.targetAngle - s.angle) * 0.19
      advance(s, 0.1, { pitch: stick(pitch), thrust: stick((body.targetThrottle - body.throttle) * 12) })
    }
    expect(s.reason).toBe('')
    expect(s.phase).toBe('caught')
    expect(enter).toEqual(['Разделить ступени', 'Выпустить Starlink V3', 'Начать сход с орбиты'])
  })
  test('a missed ship capture never marks both successful', () => {
    const s = automatic()
    until(s, (v) => v.phase === 'alignment')
    s.auto = false
    advance(s, 20, { pitch: -1, thrust: 0 })
    expect(s.phase).toBe('failed')
    expect(s.done).toBe(true)
    expect(s.booster.status).toBe('landed')
    expect(s.starship!.shipCaught).toBe(false)
    expect(s.starship!.released).toBe(26)
  })
  test('replay and history preserve both captures and timed ejections', () => {
    const g = new Session()
    g.command('previous')
    expect(g.id).toBe('starship')
    g.automatic = true
    g.start()
    g.setSpeed(8)
    for (let i = 0; i < 520 && !g.flight!.done; i++) g.tick(0.1)
    expect(g.history[0].phase).toBe('caught')
    expect(g.history[0].released).toBe(26)
    expect(g.history[0].time).toBe(totalMet)
    const frame = g.frames.find((f) => f.starship?.released === 14)!
    const copy = structuredClone(frame)
    g.command('replay')
    g.seek(frame.time + 0.05)
    expect(g.flight!.starship!.released).toBe(14)
    g.seek(101)
    expect(g.flight!.booster.status).toBe('returning')
    expect(g.flight!.starship!.released).toBe(0)
    g.seek(g.duration)
    expect(g.flight!.starship!.shipCaught).toBe(true)
    expect(frame).toEqual(copy)
    expect(g.history.length).toBe(1)
  })
})
