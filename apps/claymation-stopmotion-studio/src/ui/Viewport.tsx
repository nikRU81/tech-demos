import { useEffect, useRef } from 'react'
import { createClayRuntime, type ClayRuntime } from '../engine/runtime.ts'
import type { StudioDocument } from '../engine/types.ts'

type ViewportProps = {
  document: StudioDocument
  playing: boolean
  scrubTime: number | null
  runtimeRef: { current: ClayRuntime | null }
  onPick: (partId: string | null) => void
}

export function Viewport({ document, playing, scrubTime, runtimeRef, onPick }: ViewportProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const documentRef = useRef(document)
  const playingRef = useRef(playing)

  useEffect(() => {
    documentRef.current = document
    runtimeRef.current?.setDocument(document)
  }, [document, runtimeRef])

  useEffect(() => {
    playingRef.current = playing
    if (playing) {
      runtimeRef.current?.play()
    } else {
      runtimeRef.current?.pause()
    }
  }, [playing, runtimeRef])

  useEffect(() => {
    if (scrubTime !== null) {
      runtimeRef.current?.scrub(scrubTime)
    }
  }, [scrubTime, runtimeRef])

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) {
      return
    }
    const runtime = createClayRuntime(canvas)
    runtimeRef.current = runtime
    runtime.setDocument(documentRef.current)
    if (playingRef.current) {
      runtime.play()
    }

    const resize = () => {
      runtime.resize(host.clientWidth, host.clientHeight)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    let frame = 0
    const loop = (time: number) => {
      runtime.render(time)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      runtime.dispose()
      runtimeRef.current = null
    }
  }, [runtimeRef])

  return (
    <div ref={hostRef} className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab active:cursor-grabbing"
        onPointerDown={(event) => {
          const canvas = canvasRef.current
          const runtime = runtimeRef.current
          if (!canvas || !runtime) {
            return
          }
          const rect = canvas.getBoundingClientRect()
          const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1
          const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1
          onPick(runtime.pick(ndcX, ndcY))
        }}
      />
    </div>
  )
}
