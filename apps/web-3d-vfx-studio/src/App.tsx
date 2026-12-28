import { useCallback, useMemo, useRef, useState } from 'react'
import { presetFileName, serializeStudioDocument, snapshotFileName } from './engine/export.ts'
import { documentForScene, SCENE_ORDER, SCENE_PRESETS } from './engine/presets.ts'
import type { StudioRuntime, StudioTelemetry } from './engine/runtime.ts'
import type { SceneId, StudioDocument } from './engine/types.ts'
import { Inspector, type InspectorTab } from './ui/Inspector.tsx'
import { Viewport } from './ui/Viewport.tsx'

function downloadDataUrl(filename: string, url: string) {
  const link = window.document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  downloadDataUrl(filename, url)
  URL.revokeObjectURL(url)
}

export default function App() {
  const [sceneId, setSceneId] = useState<SceneId>('ocean')
  const [document, setDocument] = useState<StudioDocument>(() => documentForScene('ocean'))
  const [tab, setTab] = useState<InspectorTab>('clouds')
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [telemetry, setTelemetry] = useState<StudioTelemetry>({
    fps: 0,
    particles: 0,
    drawCalls: 0,
    shaderMode: 'WebGL2 GLSL',
  })
  const [exportNote, setExportNote] = useState('')
  const runtimeRef = useRef<StudioRuntime | null>(null)

  const onTelemetry = useCallback((next: StudioTelemetry) => {
    setTelemetry((prev) => {
      if (
        Math.abs(prev.fps - next.fps) < 0.4 &&
        prev.particles === next.particles &&
        prev.drawCalls === next.drawCalls
      ) {
        return prev
      }
      return next
    })
  }, [])

  const applyScene = (id: SceneId) => {
    setSceneId(id)
    setDocument(documentForScene(id))
  }

  const jsonText = useMemo(() => serializeStudioDocument(document), [document])

  const exportPng = () => {
    const runtime = runtimeRef.current
    if (!runtime) {
      return
    }
    downloadDataUrl(snapshotFileName(document.sceneId), runtime.snapshotPng())
    setExportNote('Снимок PNG сохранён')
  }

  const exportJson = async () => {
    downloadText(presetFileName(document.sceneId), jsonText)
    setExportNote('JSON сохранён')
    try {
      await navigator.clipboard.writeText(jsonText)
      setExportNote('JSON скопирован и сохранён')
    } catch {
      setExportNote('JSON сохранён')
    }
  }

  return (
    <div className="relative h-full overflow-hidden bg-[#07090d] text-slate-100">
      <Viewport document={document} onTelemetry={onTelemetry} runtimeRef={runtimeRef} />
      <header className="absolute top-0 right-0 left-0 z-30 flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#07090d]/86 px-3 py-2 backdrop-blur-md">
        <h1 className="mr-2 text-sm font-semibold tracking-wide">Студия 3D-шейдеров и VFX</h1>
        <div className="flex flex-wrap gap-1">
          {SCENE_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              data-scene={id}
              className={`rounded-full border px-2.5 py-1 text-[11px] ${sceneId === id ? 'border-amber-300/80 bg-amber-300/15' : 'border-white/15'}`}
              onClick={() => applyScene(id)}
            >
              {SCENE_PRESETS[id].title}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
          <span className="rounded-full border border-white/15 px-2 py-1" data-telemetry="true">
            {telemetry.fps.toFixed(0)} FPS · {telemetry.particles} частиц · {telemetry.drawCalls} вызовов · {telemetry.shaderMode}
          </span>
          <button type="button" className="rounded-md border border-white/15 px-2 py-1" onClick={exportPng}>
            Снимок PNG
          </button>
          <button type="button" className="rounded-md border border-amber-300/50 px-2 py-1" data-export-json="true" onClick={() => void exportJson()}>
            Экспорт JSON
          </button>
        </div>
      </header>
      <Inspector
        open={inspectorOpen}
        tab={tab}
        document={document}
        onTab={setTab}
        onToggle={() => setInspectorOpen((value) => !value)}
        onChange={setDocument}
      />
      {exportNote ? (
        <div className="absolute bottom-3 left-3 z-40 rounded-md border border-white/10 bg-black/70 px-2 py-1 text-xs" data-export-note="true">
          {exportNote}
        </div>
      ) : null}
    </div>
  )
}
