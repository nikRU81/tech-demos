import { useEffect, useRef, useState } from 'react'
import type { TerrainField } from '../physics/terrain.ts'
import type { CameraMode, SimSnapshot } from '../physics/types.ts'
import { OffroadScene, webglAvailable } from './OffroadScene.ts'

interface Props {
  snapshot: SimSnapshot
  terrain: TerrainField
  cameraMode: CameraMode
}

export function OffroadCanvas({ snapshot, terrain, cameraMode }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<OffroadScene | null>(null)
  const [fallback] = useState(() => !webglAvailable())

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || fallback) return
    const scene = new OffroadScene(canvas)
    scene.setTerrain(terrain)
    sceneRef.current = scene
    const onResize = () => scene.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      scene.dispose()
      sceneRef.current = null
    }
  }, [fallback, terrain])

  useEffect(() => {
    sceneRef.current?.setSnapshot(snapshot)
  })

  useEffect(() => {
    sceneRef.current?.setCameraMode(cameraMode)
  }, [cameraMode])

  if (fallback) {
    return (
      <div className="flex h-full items-center justify-center bg-stone-950 text-sm text-stone-300">
        Для трёхмерного полигона нужен WebGL.
      </div>
    )
  }

  return <canvas ref={canvasRef} className="h-full w-full" data-testid="offroad-canvas" />
}
