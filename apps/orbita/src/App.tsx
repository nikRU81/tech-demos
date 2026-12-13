import { tv } from './game/platform'
import { profiling } from './game/frameBudget'
import { useLayoutEffect, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { lookState, mouseView, wrapYaw } from './game/look'
import { bindCapture, toggleCapture } from './game/capture'
import { broadcast } from './broadcast'
import { Session } from './game/session'
import { FlightRenderer } from './scene/renderer'
import { Instruments } from './ui/Instruments'
import { Overlay } from './ui/Overlay'
import { Menus } from './ui/Menus'
import { clamp } from './scene/materials'
import { TitleScreen } from './ui/TitleScreen'

export default function App() {
  const [playing, setPlaying] = useState(false)
  return playing ? <Simulator /> : <TitleScreen onPlay={() => setPlaying(true)} />
}

function Simulator() {
  const [game] = useState(() => new Session())
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const renderer = useRef<FlightRenderer | null>(null)
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null)
  useSyncExternalStore(game.subscribe, game.snapshot)
  useLayoutEffect(() => {
    if (tv && game.flight?.phase === 'countdown') broadcast(game)
  })
  useEffect(() => {
    window.tvReady?.(game)
  }, [game])
  useEffect(() => {
    if (game.sound) game.audio.enable()
    let loop = 0
    const node = canvas.current!
    let stamp = performance.now()
    const frame = (now: number) => {
      loop = requestAnimationFrame(frame)
      const delta = clamp((now - stamp) / 1000, 0, 0.2)
      if (delta < 0.012) return
      if (profiling) {
        const stats = renderer.current?.budget.sample(game, now - stamp)
        if (stats) console.info('ORBITA_PERF ' + JSON.stringify(stats))
      }
      stamp = now
      window.tvFrame?.(game, delta)
      game.tick(delta)
      if (tv && game.flight?.phase !== 'countdown') broadcast(game)
      if (
        !game.menu ||
        game.revision !== prev ||
        node.clientWidth !== renderer.current?.width ||
        node.clientHeight !== renderer.current?.height
      ) {
        renderer.current?.draw(game, delta)
        prev = game.revision
      }
    }
    let prev = -1
    try {
      renderer.current = new FlightRenderer(node)
      renderer.current.draw(game, 0)
    } catch (e) {
      console.error(e)
      requestAnimationFrame(() => setFailed(true))
    }
    loop = requestAnimationFrame(frame)
    const unbindCapture = bindCapture(game, node, (x, y) => renderer.current?.tap(x, y) ?? false)
    window.addEventListener('keydown', game.keyDown)
    window.addEventListener('keyup', game.keyUp)
    window.addEventListener('blur', game.blur)
    return () => {
      unbindCapture()
      cancelAnimationFrame(loop)
      game.audio.dispose()
      renderer.current?.dispose()
      window.removeEventListener('keydown', game.keyDown)
      window.removeEventListener('keyup', game.keyUp)
      window.removeEventListener('blur', game.blur)
    }
  }, [game])

  return (
    <main
      data-module={game.inModule}
      data-look={game.mouseLook}
      data-lit={game.lights}
      data-lean={game.look.zoom > 1.035}
      data-captured={game.captured}
      data-roof={game.overhead}
      data-edge={game.edgeLook}
      onPointerLeave={() => game.pointAt()}
      onPointerDownCapture={() => game.pointAt()}
      data-away={game.view === 'pilot' && lookState(game.look) === 2}
      className="game"
      data-view={game.view}
      data-vehicle={game.id}
      data-stage={game.flight ? 'flight' : 'ready'}
      data-phase={game.flight?.phase}
      data-replay={game.playback}
      data-motion={game.prefs.shake}
      onWheel={(e) => {
        if (game.menu || e.ctrlKey || e.metaKey) return
        const pilot = game.view === 'pilot'
        const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1)
        const zoom = clamp(
          game.look.zoom * Math.exp(-dy * 0.0012),
          pilot ? 0.86 : 0.62,
          pilot ? 1.32 : game.view === 'map' ? 1.48 : 3.2,
        )
        game.lookAt(game.look.x, game.look.y, zoom)
      }}
      onPointerMoveCapture={(e) => {
        if (
          game.captured ||
          game.view !== 'pilot' ||
          e.pointerType !== 'mouse' ||
          e.buttons ||
          drag.current ||
          game.menu ||
          !game.mouseLook
        )
          return
        const elem = e.target as HTMLElement
        const overControl = elem.closest(
          'button, input, label, .utility, .views, .look-hint, .flight-options, .dialog, .replay',
        )
        const x = e.clientX / window.innerWidth,
          y = e.clientY / window.innerHeight
        if (game.edgeLook) {
          if (overControl) game.pointAt()
          else game.pointAt(x, y)
          return
        }
        if (overControl) return
        if (game.overhead) {
          if (y > 0.935 || x < 0.02 || x > 0.98) game.command('resetLook')
          return
        }
        // A glance to the upper centre brings the overhead switches into reach.
        // Let the pointer travel over the panel without moving the head again.
        if (y < 0.027 && Math.abs(x - 0.5) < 0.125) {
          game.command('overhead')
          return
        }
        if (
          elem.closest('.screens') &&
          Math.abs(x - 0.5) < 0.37 &&
          Math.abs(game.look.x) + Math.abs(game.look.y) < 0.45
        )
          return
        const next = mouseView(x, y, game.inModule)
        game.mouse(next.x, next.y)
      }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) e.preventDefault()
      }}
    >
      <canvas
        className="viewport"
        ref={canvas}
        aria-label="Для обзора двигайте мышью или проведите по экрану. Двойное нажатие возвращает взгляд к пульту."
        onPointerDown={(e) => {
          if (e.button !== 0 || game.captured) return
          if (game.view === 'pilot' && renderer.current?.tap(e.clientX, e.clientY)) {
            game.audio.click()
            return
          }
          if (game.view === 'pilot' && e.pointerType === 'mouse' && !game.mouseLook) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, yaw: game.look.x, pitch: game.look.y }
        }}
        onPointerMove={(e) => {
          const start = drag.current
          if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          const cabin = game.view === 'pilot'
          const gain = (cabin ? (4.25 * game.prefs.sensitivity) / 100 : 4.7) / window.innerWidth
          const dx = (e.clientX - start.x) * gain,
            dy = (e.clientY - start.y) * gain
          game.lookAt(
            cabin
              ? wrapYaw(start.yaw + dx)
              : clamp(start.yaw + dx * (game.view === 'chase' ? -1 : 1), -12, 12),
            clamp(start.pitch + dy * (cabin ? 0.78 : 1), cabin ? -1.35 : -1.25, cabin ? 1.31 : 1.28),
          )
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onDoubleClick={() => {
          if (!game.captured) game.command('resetLook')
        }}
      />
      <div className="lens" />
      <Instruments game={game} />
      <Overlay game={game} onCapture={() => void toggleCapture(game, canvas.current)} />
      <Menus game={game} />
      {failed && (
        <section className="render-error">
          <h2>Не удалось включить 3D</h2>
          <p>Откройте игру в браузере с поддержкой WebGL 2 и аппаратным ускорением.</p>
          <button onClick={() => location.reload()}>Попробовать снова</button>
        </section>
      )}
    </main>
  )
}
