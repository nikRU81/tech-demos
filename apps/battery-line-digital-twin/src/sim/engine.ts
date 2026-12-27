import { mulberry32 } from './rng.ts'
import { STATIONS } from './stations.ts'
import {
  BUFFER_COUNT,
  DEFAULT_BUFFER,
  DEFAULT_SEED,
  DEFAULT_TAKT_SEC,
  SHIFT_HOURS,
  STATION_COUNT,
  type LineSnapshot,
  type ModeShare,
  type PackTone,
  type PackView,
  type SimOptions,
  type StationMode,
  type StationSnapshot,
  type ThroughputSample,
} from './types.ts'

const SLICE_SEC = 0.05
const SAMPLE_EVERY_SEC = 20
const SERIES_LIMIT = 90
const MICROSTOP_MIN = 22
const MICROSTOP_SPAN = 28
const REWORK_FACTOR = 0.42

interface Pack {
  id: number
  firstPassFailed: boolean
  reworkedHere: boolean
}

interface StationRuntime {
  mode: StationMode
  pack: Pack | null
  cycleDuration: number
  cycleElapsed: number
  remainingFault: number
  forcedFault: boolean
  reworkCycle: boolean
  cycleScale: number
  cycleOverrideSec: number | null
  timeIn: Record<StationMode, number>
  completedCycles: number
}

export interface Sim {
  seed: number
  rng: () => number
  timeSec: number
  paused: boolean
  speed: number
  targetTaktSec: number
  bufferCapacity: number
  varianceScale: number
  reworkProb: number[]
  microstopProb: number[]
  microstopMinSec: number
  microstopSpanSec: number
  stations: StationRuntime[]
  buffers: Pack[][]
  nextPackId: number
  completed: number
  firstPassGood: number
  firstPassTotal: number
  series: ThroughputSample[]
  nextSampleAt: number
  completedAtSample: number
}

function emptyTime(): Record<StationMode, number> {
  return {
    IDLE: 0,
    WORKING: 0,
    BLOCKED: 0,
    STARVED: 0,
    FAULT: 0,
    REWORK: 0,
  }
}

function clampBuffer(value: number): number {
  return Math.min(4, Math.max(1, Math.round(value)))
}

function clampTakt(value: number): number {
  return Math.min(80, Math.max(45, value))
}

function fillFlags(source: boolean[] | undefined, fallback: boolean): boolean[] {
  return Array.from({ length: STATION_COUNT }, (_, i) => source?.[i] ?? fallback)
}

function fillScales(source: number[] | undefined): number[] {
  return Array.from({ length: STATION_COUNT }, (_, i) => {
    const value = source?.[i] ?? 1
    return Math.min(1.8, Math.max(0.7, value))
  })
}

function fillOverrides(source: Array<number | null> | undefined): Array<number | null> {
  return Array.from({ length: STATION_COUNT }, (_, i) => source?.[i] ?? null)
}

function fillProbs(source: number[] | undefined, pick: (i: number) => number): number[] {
  return Array.from({ length: STATION_COUNT }, (_, i) => source?.[i] ?? pick(i))
}

export function staticExcelPph(cycleScale: number[] = fillScales(undefined), overrides: Array<number | null> = fillOverrides(undefined)): number {
  let maxCycle = 0
  for (let i = 0; i < STATION_COUNT; i += 1) {
    const override = overrides[i]
    const cycle = override ?? STATIONS[i].nominalCycleSec * cycleScale[i]
    if (cycle > maxCycle) maxCycle = cycle
  }
  return maxCycle > 0 ? 3600 / maxCycle : 0
}

function sampleCycle(sim: Sim, index: number): number {
  const station = sim.stations[index]
  const spec = STATIONS[index]
  const base = station.cycleOverrideSec ?? spec.nominalCycleSec * station.cycleScale
  const drift = index === 2 ? 1 + Math.min(0.08, station.completedCycles * 0.0015) : 1
  const u = sim.rng() * 2 - 1
  const variance = spec.variance * sim.varianceScale
  return Math.max(12, base * drift * (1 + variance * u))
}

function startCycle(sim: Sim, index: number, rework: boolean): void {
  const station = sim.stations[index]
  const sampled = sampleCycle(sim, index)
  station.cycleDuration = rework ? sampled * REWORK_FACTOR : sampled
  station.cycleElapsed = 0
  station.reworkCycle = rework
  station.mode = rework ? 'REWORK' : 'WORKING'
  if (!rework && station.pack) {
    station.pack.reworkedHere = false
  }
  if (!rework && sim.rng() < sim.microstopProb[index]) {
    station.mode = 'FAULT'
    station.remainingFault = sim.microstopMinSec + sim.rng() * sim.microstopSpanSec
  }
}

function tryLoad(sim: Sim, index: number): boolean {
  const station = sim.stations[index]
  if (station.pack) return true
  if (index === 0) {
    station.pack = {
      id: sim.nextPackId,
      firstPassFailed: false,
      reworkedHere: false,
    }
    sim.nextPackId += 1
    startCycle(sim, index, false)
    return true
  }
  const upstream = sim.buffers[index - 1]
  const pack = upstream.shift()
  if (!pack) return false
  station.pack = pack
  startCycle(sim, index, pack.reworkedHere)
  return true
}

function finishQuality(sim: Sim, index: number): void {
  const station = sim.stations[index]
  const pack = station.pack
  if (!pack) return
  if (station.mode === 'REWORK') {
    pack.reworkedHere = false
    return
  }
  if (sim.rng() < sim.reworkProb[index]) {
    pack.firstPassFailed = true
    pack.reworkedHere = true
  }
}

function discharge(sim: Sim, index: number): boolean {
  const station = sim.stations[index]
  const pack = station.pack
  if (!pack) return false
  if (pack.reworkedHere && station.mode !== 'REWORK') {
    startCycle(sim, index, true)
    return true
  }
  if (index === STATION_COUNT - 1) {
    sim.completed += 1
    sim.firstPassTotal += 1
    if (!pack.firstPassFailed) sim.firstPassGood += 1
    station.pack = null
    station.completedCycles += 1
    station.mode = 'STARVED'
    return true
  }
  const downstream = sim.buffers[index]
  if (downstream.length >= sim.bufferCapacity) {
    station.mode = 'BLOCKED'
    return false
  }
  downstream.push(pack)
  station.pack = null
  station.completedCycles += 1
  station.mode = 'STARVED'
  return true
}

function processStation(sim: Sim, index: number, dt: number): void {
  const station = sim.stations[index]
  if (station.forcedFault) {
    station.mode = 'FAULT'
    station.remainingFault = Number.POSITIVE_INFINITY
    station.timeIn.FAULT += dt
    return
  }
  if (station.mode === 'FAULT') {
    station.remainingFault -= dt
    station.timeIn.FAULT += dt
    if (station.remainingFault > 0) return
    station.remainingFault = 0
    if (station.pack) {
      station.mode = station.reworkCycle ? 'REWORK' : 'WORKING'
    } else {
      station.mode = 'STARVED'
    }
  }

  if (station.pack) {
    if (station.mode === 'BLOCKED' || station.cycleElapsed >= station.cycleDuration) {
      if (station.cycleElapsed >= station.cycleDuration && station.mode !== 'BLOCKED' && station.mode !== 'REWORK') {
        finishQuality(sim, index)
      } else if (station.mode === 'REWORK' && station.cycleElapsed >= station.cycleDuration) {
        finishQuality(sim, index)
      }
      const moved = discharge(sim, index)
      if (!moved) {
        station.mode = 'BLOCKED'
        station.timeIn.BLOCKED += dt
        return
      }
      if (station.pack) {
        station.timeIn[station.mode] += dt
        return
      }
    } else {
      station.cycleElapsed += dt
      station.timeIn[station.mode] += dt
      if (station.cycleElapsed >= station.cycleDuration) {
        finishQuality(sim, index)
        const moved = discharge(sim, index)
        if (!moved) {
          station.mode = 'BLOCKED'
        }
      }
      return
    }
  }

  if (!station.pack) {
    const loaded = tryLoad(sim, index)
    if (!loaded) {
      station.mode = sim.paused ? 'IDLE' : 'STARVED'
      station.timeIn[station.mode] += dt
      return
    }
    station.timeIn[station.mode] += dt
  }
}

function recordSample(sim: Sim): void {
  if (sim.timeSec + 1e-9 < sim.nextSampleAt) return
  const snap = snapshot(sim)
  sim.series.push({
    t: sim.timeSec,
    pph: snap.actualPph,
    wip: snap.wip,
    bottleneckIndex: snap.bottleneckIndex,
  })
  if (sim.series.length > SERIES_LIMIT) sim.series.shift()
  sim.nextSampleAt += SAMPLE_EVERY_SEC
}

function stepSlice(sim: Sim, dt: number): void {
  if (sim.paused) {
    for (const station of sim.stations) {
      if (station.forcedFault) station.mode = 'FAULT'
      else if (station.mode !== 'FAULT') station.mode = 'IDLE'
    }
    return
  }
  for (let i = STATION_COUNT - 1; i >= 0; i -= 1) {
    processStation(sim, i, dt)
  }
  sim.timeSec += dt
  recordSample(sim)
}

export function createSim(options: SimOptions = {}): Sim {
  const seed = options.seed ?? DEFAULT_SEED
  const cycleScale = fillScales(options.cycleScale)
  const overrides = fillOverrides(options.cycleOverrideSec)
  const forced = fillFlags(options.forcedFault, false)
  const sim: Sim = {
    seed,
    rng: mulberry32(seed),
    timeSec: 0,
    paused: options.paused ?? false,
    speed: options.speed ?? 1,
    targetTaktSec: clampTakt(options.targetTaktSec ?? DEFAULT_TAKT_SEC),
    bufferCapacity: clampBuffer(options.bufferCapacity ?? DEFAULT_BUFFER),
    varianceScale: options.varianceScale ?? 1,
    reworkProb: fillProbs(options.reworkProb, (i) => STATIONS[i].reworkProb),
    microstopProb: fillProbs(options.microstopProb, (i) => STATIONS[i].microstopProb),
    microstopMinSec: options.microstopMinSec ?? MICROSTOP_MIN,
    microstopSpanSec: options.microstopSpanSec ?? MICROSTOP_SPAN,
    stations: STATIONS.map((spec, i) => ({
      mode: 'STARVED',
      pack: null,
      cycleDuration: spec.nominalCycleSec * cycleScale[i],
      cycleElapsed: 0,
      remainingFault: 0,
      forcedFault: forced[i],
      reworkCycle: false,
      cycleScale: cycleScale[i],
      cycleOverrideSec: overrides[i],
      timeIn: emptyTime(),
      completedCycles: 0,
    })),
    buffers: Array.from({ length: BUFFER_COUNT }, () => []),
    nextPackId: 1,
    completed: 0,
    firstPassGood: 0,
    firstPassTotal: 0,
    series: [],
    nextSampleAt: SAMPLE_EVERY_SEC,
    completedAtSample: 0,
  }
  return sim
}

export function advance(sim: Sim, dtSec: number): void {
  let left = Math.max(0, dtSec)
  while (left > 1e-9) {
    const dt = Math.min(SLICE_SEC, left)
    stepSlice(sim, dt)
    left -= dt
  }
}

export function stepEvent(sim: Sim): void {
  const wasPaused = sim.paused
  sim.paused = false
  const startModes = sim.stations.map((s) => s.mode)
  const startCompleted = sim.completed
  let guard = 0
  while (guard < 4000) {
    stepSlice(sim, SLICE_SEC)
    guard += 1
    const changed = sim.completed !== startCompleted || sim.stations.some((s, i) => s.mode !== startModes[i])
    if (changed && guard > 2) break
  }
  sim.paused = wasPaused
}

export function resetSim(sim: Sim, options: SimOptions = {}): Sim {
  const next = createSim({
    seed: options.seed ?? sim.seed,
    bufferCapacity: options.bufferCapacity ?? sim.bufferCapacity,
    targetTaktSec: options.targetTaktSec ?? sim.targetTaktSec,
    cycleScale: options.cycleScale ?? sim.stations.map((s) => s.cycleScale),
    cycleOverrideSec: options.cycleOverrideSec ?? sim.stations.map((s) => s.cycleOverrideSec),
    forcedFault: options.forcedFault ?? sim.stations.map((s) => s.forcedFault),
    reworkProb: options.reworkProb ?? sim.reworkProb,
    microstopProb: options.microstopProb ?? sim.microstopProb,
    microstopMinSec: options.microstopMinSec ?? sim.microstopMinSec,
    microstopSpanSec: options.microstopSpanSec ?? sim.microstopSpanSec,
    varianceScale: options.varianceScale ?? sim.varianceScale,
    paused: options.paused ?? false,
    speed: options.speed ?? sim.speed,
  })
  Object.assign(sim, next)
  return sim
}

export function setPaused(sim: Sim, paused: boolean): void {
  sim.paused = paused
}

export function setSpeed(sim: Sim, speed: number): void {
  sim.speed = speed
}

export function setBufferCapacity(sim: Sim, capacity: number): void {
  sim.bufferCapacity = clampBuffer(capacity)
}

export function setTargetTakt(sim: Sim, takt: number): void {
  sim.targetTaktSec = clampTakt(takt)
}

export function setCycleScale(sim: Sim, index: number, scale: number): void {
  sim.stations[index].cycleScale = Math.min(1.8, Math.max(0.7, scale))
}

export function setForcedFault(sim: Sim, index: number, fault: boolean): void {
  const station = sim.stations[index]
  station.forcedFault = fault
  if (fault) {
    station.mode = 'FAULT'
    station.remainingFault = Number.POSITIVE_INFINITY
  } else if (station.mode === 'FAULT') {
    station.remainingFault = 0
    station.mode = station.pack ? 'WORKING' : 'STARVED'
  }
}

const BASELINE_SCENARIO = {
  paused: false,
  bufferCapacity: 2,
  targetTaktSec: 60,
  cycleScale: [1, 1, 1, 1, 1, 1],
  cycleOverrideSec: [null, null, null, null, null, null] as Array<number | null>,
  forcedFault: [false, false, false, false, false, false],
}

export function applyScenario(sim: Sim, scenario: ScenarioId): void {
  const seed = sim.seed
  const speed = sim.speed
  switch (scenario) {
    case 'nominal':
      resetSim(sim, { ...BASELINE_SCENARIO, seed, speed })
      break
    case 'st2-drift':
      resetSim(sim, {
        ...BASELINE_SCENARIO,
        seed,
        speed,
        cycleScale: [1, 1.15, 1, 1, 1, 1],
      })
      break
    case 'st3-fault':
      resetSim(sim, { ...BASELINE_SCENARIO, seed, speed })
      advance(sim, 22 * 60)
      setForcedFault(sim, 2, true)
      advance(sim, 90)
      break
    case 'buffers-3':
      resetSim(sim, { ...BASELINE_SCENARIO, seed, speed, bufferCapacity: 3 })
      break
    default: {
      const exhaustive: never = scenario
      throw new Error(`unknown scenario ${exhaustive}`)
    }
  }
}

export type ScenarioId = 'nominal' | 'st2-drift' | 'st3-fault' | 'buffers-3'

function share(timeIn: Record<StationMode, number>): ModeShare {
  const total =
    timeIn.WORKING + timeIn.BLOCKED + timeIn.STARVED + timeIn.FAULT + timeIn.REWORK + timeIn.IDLE
  if (total <= 0) {
    return { work: 0, blocked: 0, starved: 0, fault: 0, rework: 0, idle: 1 }
  }
  return {
    work: timeIn.WORKING / total,
    blocked: timeIn.BLOCKED / total,
    starved: timeIn.STARVED / total,
    fault: timeIn.FAULT / total,
    rework: timeIn.REWORK / total,
    idle: timeIn.IDLE / total,
  }
}

function packTone(pack: Pack, queued: boolean): PackTone {
  if (pack.firstPassFailed || pack.reworkedHere) return 'rework'
  if (queued) return 'queued'
  return 'normal'
}

function bottleneckIndex(sim: Sim): number {
  let best = 1
  let bestScore = -1
  for (let i = 0; i < STATION_COUNT; i += 1) {
    const station = sim.stations[i]
    const util = share(station.timeIn)
    const cycle = station.cycleOverrideSec ?? STATIONS[i].nominalCycleSec * station.cycleScale
    const score =
      cycle / 60 +
      util.blocked * 1.4 +
      util.fault * 1.8 +
      util.work * 0.6 +
      (station.forcedFault ? 2 : 0)
    if (score > bestScore) {
      bestScore = score
      best = i
    }
  }
  return best
}

function wipCount(sim: Sim): number {
  let n = 0
  for (const station of sim.stations) if (station.pack) n += 1
  for (const buffer of sim.buffers) n += buffer.length
  return n
}

export function snapshot(sim: Sim): LineSnapshot {
  const excelPph = staticExcelPph(
    sim.stations.map((s) => s.cycleScale),
    sim.stations.map((s) => s.cycleOverrideSec),
  )
  const hours = sim.timeSec / 3600
  const actualPph = hours > 0 ? sim.completed / hours : 0
  const actualTaktSec = actualPph > 0 ? 3600 / actualPph : 0
  const fpy = sim.firstPassTotal > 0 ? sim.firstPassGood / sim.firstPassTotal : 1
  let avail = 0
  for (const station of sim.stations) {
    const util = share(station.timeIn)
    avail += 1 - util.fault
  }
  avail /= STATION_COUNT
  const performance = excelPph > 0 ? Math.min(1.05, actualPph / (3600 / sim.targetTaktSec)) : 0
  const oee = Math.max(0, Math.min(1, avail * performance * fpy))
  const lost = Math.max(0, excelPph - actualPph) * SHIFT_HOURS
  const packs: PackView[] = []
  sim.stations.forEach((station, i) => {
    if (!station.pack) return
    packs.push({
      id: station.pack.id,
      tone: packTone(station.pack, false),
      along: (i + 0.5) / STATION_COUNT,
      stationIndex: i,
      bufferIndex: null,
    })
  })
  sim.buffers.forEach((buffer, b) => {
    buffer.forEach((pack, slot) => {
      packs.push({
        id: pack.id,
        tone: packTone(pack, true),
        along: (b + 1) / STATION_COUNT + slot * 0.02,
        stationIndex: null,
        bufferIndex: b,
      })
    })
  })

  const stations: StationSnapshot[] = sim.stations.map((station, i) => ({
    spec: STATIONS[i],
    mode: station.mode,
    cycleProgress:
      station.cycleDuration > 0 ? Math.min(1, station.cycleElapsed / station.cycleDuration) : 0,
    liveCycleSec: station.cycleDuration,
    queueLen: i === 0 ? 0 : sim.buffers[i - 1].length,
    downstreamLen: i === STATION_COUNT - 1 ? 0 : sim.buffers[i].length,
    utilization: share(station.timeIn),
    cycleScale: station.cycleScale,
    forcedFault: station.forcedFault,
    payloadKg: STATIONS[i].payloadKg,
  }))

  return {
    timeSec: sim.timeSec,
    seed: sim.seed,
    paused: sim.paused,
    speed: sim.speed,
    targetTaktSec: sim.targetTaktSec,
    bufferCapacity: sim.bufferCapacity,
    stations,
    buffers: sim.buffers.map((b) => b.length),
    packs,
    completed: sim.completed,
    firstPassGood: sim.firstPassGood,
    firstPassTotal: sim.firstPassTotal,
    wip: wipCount(sim),
    excelPph,
    actualPph,
    actualTaktSec,
    oee,
    fpy,
    bottleneckIndex: bottleneckIndex(sim),
    lostPacksPerShift: lost,
    throughputSeries: sim.series.slice(),
    excelDeltaPph: actualPph - excelPph,
  }
}

export function runFor(options: SimOptions, durationSec: number): LineSnapshot {
  const sim = createSim({ ...options, paused: false })
  advance(sim, durationSec)
  return snapshot(sim)
}
