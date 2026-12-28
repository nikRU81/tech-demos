import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createWorld,
  FIXED_STEP,
  resetWorld,
  setCameraMode,
  setCenterLock,
  setCourse,
  setDriveMode,
  setInput,
  setRearLock,
  setSuspensionStiffness,
  setTirePressure,
  setTransfer,
  setWeather,
  snapshot,
  stepWorld,
  toggleWinch,
  type SimWorld,
} from '../physics/world.ts'
import type {
  CameraMode,
  CourseId,
  DiffLock,
  DriveMode,
  SimSnapshot,
  TransferCase,
  WeatherId,
} from '../physics/types.ts'

export function useSim() {
  const [simWorld] = useState<SimWorld>(() => createWorld())
  const worldRef = useRef(simWorld)
  const keys = useRef({ throttle: 0, brake: 0, steer: 0, left: false, right: false, up: false, down: false })
  const [snap, setSnap] = useState<SimSnapshot>(() => snapshot(simWorld))
  const [terrain, setTerrain] = useState(() => simWorld.terrain)
  const [cameraMode, setCamera] = useState<CameraMode>('chase')
  const [terrainEpoch, setTerrainEpoch] = useState(0)

  const world = (): SimWorld => worldRef.current

  const refresh = useCallback(() => {
    setSnap(snapshot(world()))
  }, [])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.repeat) return
      if (event.code === 'KeyW' || event.code === 'ArrowUp') keys.current.up = true
      if (event.code === 'KeyS' || event.code === 'ArrowDown') keys.current.down = true
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') keys.current.left = true
      if (event.code === 'KeyD' || event.code === 'ArrowRight') keys.current.right = true
    }
    const up = (event: KeyboardEvent) => {
      if (event.code === 'KeyW' || event.code === 'ArrowUp') keys.current.up = false
      if (event.code === 'KeyS' || event.code === 'ArrowDown') keys.current.down = false
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') keys.current.left = false
      if (event.code === 'KeyD' || event.code === 'ArrowRight') keys.current.right = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let acc = 0
    let uiClock = 0
    const loop = (now: number) => {
      const raw = (now - last) / 1000
      last = now
      const dt = raw > 0 ? Math.min(0.2, raw) : 0
      const simWorld = world()
      if (simWorld.config.driveMode === 'manual') {
        const steer = (keys.current.right ? 1 : 0) + (keys.current.left ? -1 : 0)
        setInput(simWorld, {
          throttle: keys.current.up ? 1 : 0,
          brake: keys.current.down ? 1 : 0,
          steer,
        })
      }
      acc += dt
      let guard = 0
      while (acc >= FIXED_STEP && guard < 24) {
        stepWorld(simWorld, FIXED_STEP)
        acc -= FIXED_STEP
        guard += 1
      }
      if (guard === 24) acc = 0
      uiClock += dt
      if (uiClock >= 0.05) {
        uiClock = 0
        setSnap(snapshot(simWorld))
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return {
    snap,
    terrain,
    terrainEpoch,
    cameraMode,
    setCameraMode: (mode: CameraMode) => {
      setCameraMode(world(), mode)
      setCamera(mode)
    },
    setWeather: (weather: WeatherId) => {
      setWeather(world(), weather)
      refresh()
    },
    setCourse: (course: CourseId) => {
      setCourse(world(), course)
      setTerrain(world().terrain)
      setTerrainEpoch((value) => value + 1)
      refresh()
    },
    setTransfer: (transfer: TransferCase) => {
      setTransfer(world(), transfer)
      refresh()
    },
    toggleCenterLock: () => {
      const next: DiffLock = world().config.centerLock === 'open' ? 'locked' : 'open'
      setCenterLock(world(), next)
      refresh()
    },
    toggleRearLock: () => {
      const next: DiffLock = world().config.rearLock === 'open' ? 'locked' : 'open'
      setRearLock(world(), next)
      refresh()
    },
    setTirePressure: (bar: number) => {
      setTirePressure(world(), bar)
      refresh()
    },
    setSuspension: (value: number) => {
      setSuspensionStiffness(world(), value)
      refresh()
    },
    setDriveMode: (mode: DriveMode) => {
      setDriveMode(world(), mode)
      refresh()
    },
    toggleWinch: () => {
      toggleWinch(world())
      refresh()
    },
    reset: () => {
      resetWorld(world())
      setTerrain(world().terrain)
      setTerrainEpoch((value) => value + 1)
      refresh()
    },
  }
}
