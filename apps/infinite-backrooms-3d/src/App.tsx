import { useEffect, useRef, useState } from 'react'
import { GameSession } from './game/session'
import type { HudSnapshot } from './game/types'
import { Hud } from './ui/Hud'
import './game/types'

const EMPTY: HudSnapshot = {
  x: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  preset: 'office-1986',
  seed: '1986',
  sector: 0,
  chunkX: 0,
  chunkZ: 0,
  flashlight: false,
  fps: 0,
  renderer: 'WebGL2',
  chunkCount: 0,
  lightsOn: true,
  distance: 0,
  menuOpen: false,
  soundOn: false,
  stickVisible: false,
  stickX: 0,
  stickY: 0,
  stickOriginX: 0,
  stickOriginY: 0,
  nearbyHint: '',
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [snapshot, setSnapshot] = useState<HudSnapshot>(EMPTY)
  const [session, setSession] = useState<GameSession | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const next = new GameSession(canvas)
    setSession(next)
    next.start(setSnapshot)
    return () => {
      next.dispose()
      setSession(null)
    }
  }, [])

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-[#1a160c]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none"
      />
      {session ? <Hud snapshot={snapshot} session={session} /> : null}
    </div>
  )
}

export default App
