import { useEffect, useRef, useState } from 'react'
import { assetUrl, parseManifest, type Manifest, type PieceRecord } from './engine/atlas'
import { startLoop, type LoopStats } from './engine/loop'
import { loadScene, Renderer } from './engine/renderer'
import { createWorld, fitMapPane, lightsOf, mapView, stepWorld, type World, type WorldInput } from './engine/world'

const BASE = import.meta.env.BASE_URL

function keyVector(keys: Set<string>): { dx: number; dy: number } {
  let dx = 0
  let dy = 0
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1
  if (keys.has('d') || keys.has('arrowright')) dx += 1
  if (keys.has('w') || keys.has('arrowup')) dy -= 1
  if (keys.has('s') || keys.has('arrowdown')) dy += 1
  return { dx, dy }
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dayRef = useRef(0.42)
  const [day, setDay] = useState(0.42)
  const [stats, setStats] = useState<LoopStats>({ fps: 0, steps: 0 })
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [atlasLabel, setAtlasLabel] = useState('')

  useEffect(() => {
    dayRef.current = day
  }, [day])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let stop: (() => void) | undefined
    let cancelled = false
    const keys = new Set<string>()
    let click: { x: number; y: number } | null = null

    const onKey = (event: KeyboardEvent, down: boolean) => {
      const key = event.key.toLowerCase()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault()
        if (down) keys.add(key)
        else keys.delete(key)
      }
    }
    const down = (event: KeyboardEvent) => onKey(event, true)
    const up = (event: KeyboardEvent) => onKey(event, false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)

    const toMap = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      const view = mapView(rect.width, rect.height)
      return {
        x: (event.clientX - rect.left - view.ox) / view.scale,
        y: (event.clientY - rect.top - view.oy) / view.scale,
      }
    }
    const onClick = (event: MouseEvent) => {
      click = toMap(event)
    }
    canvas.addEventListener('click', onClick)

    ;(async () => {
      try {
        const manifestJson = await fetch(assetUrl(BASE, 'manifest.json')).then((res) => res.json())
        const piecesJson = await fetch(assetUrl(BASE, 'pieces/pieces.json')).then((res) => res.json())
        const parsed = parseManifest(manifestJson)
        const pieces = (piecesJson as { pieces: PieceRecord[] }).pieces
        if (cancelled) return
        setManifest(parsed)
        setAtlasLabel(`${parsed.actor.frameWidth}×${parsed.actor.frameHeight}, 8 направлений, ${pieces.length} обломков`)
        const gl = canvas.getContext('webgl2')
        if (!gl) throw new Error('WebGL2 недоступен')
        const scene = await loadScene(gl, BASE.endsWith('/') ? BASE : `${BASE}/`, parsed.actor, pieces)
        if (cancelled) return
        const renderer = new Renderer(canvas, scene)
        let world: World = createWorld(parsed)
        const fit = () => {
          const pane = canvas.parentElement
          if (!pane) return
          const placed = fitMapPane(pane.clientWidth, pane.clientHeight)
          canvas.style.width = `${placed.w}px`
          canvas.style.height = `${placed.h}px`
          canvas.style.left = `${placed.left}px`
          canvas.style.top = `${placed.top}px`
          const dpr = Math.min(window.devicePixelRatio || 1, 2)
          renderer.resize(Math.max(1, Math.floor(placed.w * dpr)), Math.max(1, Math.floor(placed.h * dpr)))
        }
        fit()
        window.addEventListener('resize', fit)
        let shownFps = -1
        fit()
        stop = startLoop(
          (dt) => {
            const move = keyVector(keys)
            const input: WorldInput = { ...move, click, day: dayRef.current }
            click = null
            world = stepWorld(world, input, parsed, dt)
          },
          (next) => {
            renderer.draw(world, lightsOf(world, parsed), { w: canvas.width, h: canvas.height })
            if (next.fps !== shownFps) {
              shownFps = next.fps
              setStats(next)
            }
          },
        )
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'не удалось загрузить сцену')
      }
    })()

    return () => {
      cancelled = true
      stop?.()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      canvas.removeEventListener('click', onClick)
    }
  }, [])

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <main className="relative min-h-[60vh] flex-1 bg-[linear-gradient(#6f9ec4,#8eafc8_42%,#24302c)]">
        <canvas ref={canvasRef} className="absolute block" />
        <div className="pointer-events-none absolute left-4 top-4 rounded bg-black/55 px-3 py-2 text-sm">
          <div className="text-base font-medium">Космодром «Север»</div>
          <div>WASD или стрелки. Щелчок ведёт техника. Щелчок по площадке запускает ракету.</div>
          <div>{stats.fps} кадр/с · шагов {stats.steps}</div>
          <div>{atlasLabel}</div>
        </div>
        {error ? <div className="absolute inset-x-4 bottom-4 rounded bg-red-950/80 px-3 py-2">{error}</div> : null}
      </main>
      <aside className="flex w-full flex-col gap-4 overflow-auto border-t border-white/10 bg-[#161c24] p-4 lg:w-[360px] lg:border-l lg:border-t-0">
        <label className="flex flex-col gap-2 text-sm">
          <span>Сутки</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={day}
            onChange={(event) => setDay(Number(event.target.value))}
          />
        </label>
        <section>
          <h2 className="mb-2 text-lg">Конвейер</h2>
          <ol className="flex flex-col gap-3">
            {manifest?.stages.map((stage) => (
              <li key={stage.id} className="rounded border border-white/10 p-2">
                <div className="font-medium">{stage.title}</div>
                <div className="text-xs text-white/70">{stage.tool}</div>
                <img src={assetUrl(BASE, stage.thumb)} alt={stage.title} className="mt-2 max-h-28 w-full object-contain bg-black/40" />
                <pre className="mt-2 overflow-auto text-[11px] text-white/70">{JSON.stringify(stage.params, null, 2)}</pre>
              </li>
            ))}
          </ol>
        </section>
      </aside>
    </div>
  )
}
