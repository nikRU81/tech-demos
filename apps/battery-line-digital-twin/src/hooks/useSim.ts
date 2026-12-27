import { useCallback, useEffect, useRef, useState } from 'react'
import {
  advance,
  applyScenario,
  createSim,
  resetSim,
  setBufferCapacity,
  setCycleScale,
  setForcedFault,
  setPaused,
  setSpeed,
  setTargetTakt,
  snapshot,
  stepEvent,
  type ScenarioId,
  type Sim,
} from '../sim/engine.ts'
import type { LineSnapshot } from '../sim/types.ts'

const WARMUP_SEC = 18 * 60

function bootSim(): Sim {
  const sim = createSim({ speed: 20 })
  advance(sim, WARMUP_SEC)
  return sim
}

export function useSim() {
  const [sim] = useState(bootSim)
  const simRef = useRef(sim)
  const getSim = (): Sim => simRef.current
  const [snap, setSnap] = useState<LineSnapshot>(() => snapshot(sim))

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let uiClock = 0
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const sim = getSim()
      if (!sim.paused) advance(sim, dt * sim.speed)
      uiClock += dt
      if (uiClock >= 0.08) {
        uiClock = 0
        setSnap(snapshot(sim))
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const refresh = useCallback(() => setSnap(snapshot(getSim())), [])

  return {
    snap,
    play: () => {
      setPaused(getSim(), false)
      refresh()
    },
    pause: () => {
      setPaused(getSim(), true)
      refresh()
    },
    step: () => {
      stepEvent(getSim())
      refresh()
    },
    reset: () => {
      const sim = getSim()
      resetSim(sim, { seed: sim.seed, speed: sim.speed })
      advance(sim, WARMUP_SEC)
      refresh()
    },
    setSpeed: (speed: number) => {
      setSpeed(getSim(), speed)
      refresh()
    },
    setSeed: (seed: number) => {
      const sim = getSim()
      resetSim(sim, { seed, speed: sim.speed })
      advance(sim, WARMUP_SEC)
      refresh()
    },
    setTakt: (takt: number) => {
      setTargetTakt(getSim(), takt)
      refresh()
    },
    setBuffer: (capacity: number) => {
      setBufferCapacity(getSim(), capacity)
      refresh()
    },
    setScale: (index: number, scale: number) => {
      setCycleScale(getSim(), index, scale)
      refresh()
    },
    injectFault: (index: number) => {
      setForcedFault(getSim(), index, true)
      refresh()
    },
    clearFault: (index: number) => {
      setForcedFault(getSim(), index, false)
      refresh()
    },
    scenario: (id: ScenarioId) => {
      const sim = getSim()
      applyScenario(sim, id)
      if (id !== 'st3-fault') advance(sim, WARMUP_SEC)
      refresh()
    },
  }
}
