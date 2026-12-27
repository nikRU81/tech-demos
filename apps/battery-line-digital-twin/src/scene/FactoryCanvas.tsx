import { useEffect, useRef, useState } from 'react'
import { MODE_LABEL } from '../sim/stations.ts'
import type { CameraPreset, LineSnapshot } from '../sim/types.ts'
import { FactoryScene, webglAvailable } from './FactoryScene.ts'

interface Props {
  snapshot: LineSnapshot
  selected: number
  preset: CameraPreset
  onSelect: (index: number) => void
}

export function FactoryCanvas({ snapshot, selected, preset, onSelect }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<FactoryScene | null>(null)
  const [badges, setBadges] = useState<Array<{ x: number; y: number; visible: boolean }>>([])
  const [fallback] = useState(() => !webglAvailable())

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || fallback) return
    const scene = new FactoryScene(canvas)
    scene.onSelect = onSelect
    sceneRef.current = scene
    const onResize = () => scene.resize()
    window.addEventListener('resize', onResize)
    let raf = 0
    const tick = () => {
      setBadges(scene.projectStations())
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      scene.dispose()
      sceneRef.current = null
    }
  }, [fallback, onSelect])

  useEffect(() => {
    sceneRef.current?.setSnapshot(snapshot)
    sceneRef.current?.setSelected(selected)
  }, [snapshot, selected])

  useEffect(() => {
    sceneRef.current?.applyPreset(preset)
  }, [preset])

  if (fallback) {
    return <IsoFallback snapshot={snapshot} selected={selected} onSelect={onSelect} />
  }

  return (
    <div className="relative h-full min-h-[320px] overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
      <canvas ref={canvasRef} className="h-full w-full" data-testid="factory-canvas" />
      {badges.map((badge, index) => {
        const station = snapshot.stations[index]
        if (!badge.visible) return null
        return (
          <button
            key={station.spec.code}
            type="button"
            className={`absolute -translate-x-1/2 -translate-y-full rounded-md border px-2 py-1 text-left text-[11px] shadow-lg ${
              selected === index ? 'border-sky-400 bg-slate-900/90' : 'border-slate-600 bg-slate-950/80'
            }`}
            style={{ left: badge.x, top: badge.y }}
            onClick={() => onSelect(index)}
          >
            <div className="font-semibold text-slate-100">
              {station.spec.code} · {MODE_LABEL[station.mode]}
            </div>
            <div className="text-slate-400">
              цикл {Math.round(station.cycleProgress * 100)}% · очередь {station.queueLen}
            </div>
          </button>
        )
      })}
      <div className="pointer-events-none absolute bottom-3 left-3 flex gap-2 text-[11px] text-slate-300">
        {snapshot.buffers.map((len, i) => (
          <span key={i} className="rounded bg-slate-900/80 px-2 py-1">
            Буфер {i + 1}: {len}/{snapshot.bufferCapacity}
          </span>
        ))}
      </div>
    </div>
  )
}

function IsoFallback({
  snapshot,
  selected,
  onSelect,
}: {
  snapshot: LineSnapshot
  selected: number
  onSelect: (index: number) => void
}) {
  return (
    <div className="flex h-full min-h-[320px] flex-col justify-center gap-4 rounded-xl border border-slate-700 bg-slate-950 p-4">
      <div className="text-sm text-slate-400">Схема линии, вид сверху</div>
      <div className="flex items-center gap-2">
        {snapshot.stations.map((station, index) => (
          <button
            key={station.spec.code}
            type="button"
            onClick={() => onSelect(index)}
            className={`flex-1 rounded-lg border p-3 text-left ${
              selected === index ? 'border-sky-400' : 'border-slate-700'
            }`}
          >
            <div className="text-xs text-slate-400">{station.spec.code}</div>
            <div className="text-sm text-slate-100">{MODE_LABEL[station.mode]}</div>
            <div className="mt-2 h-1.5 rounded bg-slate-800">
              <div
                className="h-1.5 rounded bg-sky-400"
                style={{ width: `${Math.round(station.cycleProgress * 100)}%` }}
              />
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
