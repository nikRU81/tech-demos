import { describe, expect, test } from 'vitest'
import {
  advance,
  applyScenario,
  createSim,
  runFor,
  setForcedFault,
  snapshot,
  staticExcelPph,
} from './engine.ts'

const TWO_HOURS = 2 * 3600
const QUIET = {
  seed: 42,
  varianceScale: 1,
  microstopProb: [0, 0, 0, 0, 0, 0],
}

describe('таблица и двойник', () => {
  test('табличный выпуск равен 3600 / max номинального цикла', () => {
    expect(staticExcelPph()).toBeCloseTo(3600 / 56, 6)
  })

  test('живой выпуск ниже таблицы при разбросе цикла и блокировке', () => {
    const twin = runFor(
      {
        ...QUIET,
        bufferCapacity: 1,
        varianceScale: 1.4,
        microstopProb: [0.04, 0.05, 0.04, 0.04, 0.03, 0.04],
      },
      TWO_HOURS,
    )
    expect(twin.completed).toBeGreaterThan(20)
    expect(twin.actualPph).toBeLessThan(twin.excelPph)
    expect(twin.excelDeltaPph).toBeLessThan(0)
  })
})

describe('узкое место и авария', () => {
  test('авария СТ-3 блокирует верхние станции и голодает нижние', () => {
    const sim = createSim({
      ...QUIET,
      bufferCapacity: 1,
      reworkProb: [0, 0, 0, 0, 0, 0],
    })
    advance(sim, 240)
    setForcedFault(sim, 2, true)
    advance(sim, 220)
    const snap = snapshot(sim)
    expect(snap.stations[2].mode).toBe('FAULT')
    const upstreamBlocked = snap.stations[0].mode === 'BLOCKED' || snap.stations[1].mode === 'BLOCKED'
    const downstreamStarved =
      snap.stations[3].mode === 'STARVED' ||
      snap.stations[4].mode === 'STARVED' ||
      snap.stations[5].mode === 'STARVED'
    expect(upstreamBlocked).toBe(true)
    expect(downstreamStarved).toBe(true)
    expect(snap.buffers[1]).toBeGreaterThan(0)
  })
})

describe('буфер', () => {
  test('ёмкость 3 паллеты поднимает выпуск при микроостановах', () => {
    const stops = [0.12, 0.14, 0.12, 0.12, 0.1, 0.1]
    const tight = runFor(
      {
        seed: 7,
        bufferCapacity: 1,
        microstopProb: stops,
        microstopMinSec: 48,
        microstopSpanSec: 24,
        reworkProb: [0, 0, 0, 0, 0, 0],
        varianceScale: 0.4,
      },
      TWO_HOURS,
    )
    const wide = runFor(
      {
        seed: 7,
        bufferCapacity: 3,
        microstopProb: stops,
        microstopMinSec: 48,
        microstopSpanSec: 24,
        reworkProb: [0, 0, 0, 0, 0, 0],
        varianceScale: 0.4,
      },
      TWO_HOURS,
    )
    expect(wide.completed).toBeGreaterThan(tight.completed)
    expect(wide.actualPph).toBeGreaterThan(tight.actualPph)
  })
})

describe('доработка и FPY', () => {
  test('высокая вероятность доработки снижает выход годных', () => {
    const clean = runFor(
      {
        ...QUIET,
        bufferCapacity: 2,
        reworkProb: [0, 0, 0, 0, 0, 0],
      },
      TWO_HOURS,
    )
    const dirty = runFor(
      {
        ...QUIET,
        bufferCapacity: 2,
        reworkProb: [0, 0, 0.35, 0, 0, 0.4],
      },
      TWO_HOURS,
    )
    expect(clean.fpy).toBeGreaterThan(0.98)
    expect(dirty.fpy).toBeLessThan(clean.fpy)
    expect(dirty.fpy).toBeLessThan(0.7)
    expect(dirty.firstPassTotal).toBeGreaterThan(10)
  })
})

describe('сценарии', () => {
  test('штатный режим сбрасывает поправку цикла и аварию прошлого сценария', () => {
    const sim = createSim({ seed: 42, speed: 20 })
    applyScenario(sim, 'st2-drift')
    expect(snapshot(sim).stations[1].cycleScale).toBeCloseTo(1.15, 6)
    applyScenario(sim, 'nominal')
    expect(snapshot(sim).stations[1].cycleScale).toBeCloseTo(1, 6)
    applyScenario(sim, 'st3-fault')
    expect(snapshot(sim).stations[2].forcedFault).toBe(true)
    applyScenario(sim, 'nominal')
    const snap = snapshot(sim)
    expect(snap.stations[2].forcedFault).toBe(false)
    expect(snap.stations[2].mode).not.toBe('FAULT')
    advance(sim, 3600)
    expect(snapshot(sim).completed).toBeGreaterThan(10)
  })
})
