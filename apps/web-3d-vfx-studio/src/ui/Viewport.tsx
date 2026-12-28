import { useEffect, useRef } from 'react'
import { createStudioRuntime, type StudioRuntime, type StudioTelemetry } from '../engine/runtime.ts'
import type { StudioDocument } from '../engine/types.ts'

type ViewportProps = {
  document: StudioDocument
  onTelemetry: (telemetry: StudioTelemetry) => void
  runtimeRef: { current: StudioRuntime | null }
}

export function Viewport({ document, onTelemetry, runtimeRef }: ViewportProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const documentRef = useRef(document)

  useEffect(() => {
    documentRef.current = document
  }, [document])

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) {
      return
    }
    const runtime = createStudioRuntime(canvas)
    runtimeRef.current = runtime
    runtime.setDocument(documentRef.current)

    const resize = () => {
      runtime.resize(host.clientWidth, host.clientHeight)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    let frame = 0
    const loop = (time: number) => {
      const telemetry = runtime.render(time)
      onTelemetry(telemetry)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      runtime.dispose()
      runtimeRef.current = null
    }
  }, [onTelemetry, runtimeRef])

  useEffect(() => {
    runtimeRef.current?.setDocument(document)
  }, [document, runtimeRef])

  return (
    <div ref={hostRef} className="absolute inset-0">
      <canvas ref={canvasRef} className="block h-full w-full" data-studio-canvas="true" />
    </div>
  )
}
