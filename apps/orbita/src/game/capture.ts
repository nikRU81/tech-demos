import { relativeView } from './look'
import type { Key, Session } from './session'

// A deliberate gesture is required. The ordinary cursor still works without
// this API, including when a browser or an embedded preview blocks mouse lock.
export async function toggleCapture(game: Session, canvas: HTMLCanvasElement | null) {
  if (!canvas || game.menu || game.view !== 'pilot') return
  if (game.edgeLook) {
    game.setEdgeLook(false)
    return
  }
  if (document.pointerLockElement === canvas) {
    document.exitPointerLock()
    return
  }
  try {
    await canvas.requestPointerLock()
  } catch {
    unavailable(game)
  }
}

function unavailable(game: Session) {
  if (game.view === 'pilot' && !game.menu && !game.captured) game.setEdgeLook(true)
}

export function bindCapture(
  game: Session,
  canvas: HTMLCanvasElement,
  tap: (x: number, y: number) => boolean,
) {
  let held: Key | undefined
  let highlighted: HTMLButtonElement | null = null
  let frame = 0
  const centreButton = () =>
    document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)?.closest('button') ?? null
  const aim = () => {
    if (!game.captured) return
    const button = centreButton()
    const active = button?.disabled ? null : button
    if (active !== highlighted) {
      highlighted?.classList.remove('targeted')
      highlighted = active
      highlighted?.classList.add('targeted')
    }
    frame = requestAnimationFrame(aim)
  }
  const clearAim = () => {
    cancelAnimationFrame(frame)
    highlighted?.classList.remove('targeted')
    highlighted = null
  }
  const release = () => {
    if (held) game.hold(held, false)
    held = undefined
  }
  const changed = () => {
    const active = document.pointerLockElement === canvas
    if (active === game.captured) return
    game.captured = active
    if (active) {
      game.edgeLook = false
      game.overhead = false
      game.mouseLook = true
      game.toast('Обзор 360°   ·   L или Esc для выхода')
      aim()
    } else {
      clearAim()
      release()
      if (game.view === 'pilot') game.reset()
      game.changed()
    }
  }
  const error = () => unavailable(game)
  const move = (e: MouseEvent) => {
    if (!game.captured || game.menu || held) return
    const next = relativeView(game.look, e.movementX, e.movementY, game.prefs.sensitivity)
    game.mouse(next.x, next.y)
  }
  const click = (e: MouseEvent) => {
    if (e.button !== 0 || !game.captured || game.menu) return
    const x = window.innerWidth * 0.5,
      y = window.innerHeight * 0.5
    const target = centreButton()
    if (target && !target.disabled) {
      held = target.dataset.hold as Key | undefined
      if (held) game.hold(held, true)
      else target.click()
    } else if (tap(x, y)) game.audio.click()
  }
  const key = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (
      (e.code === 'KeyL' || (e.code === 'Escape' && game.edgeLook)) &&
      game.view === 'pilot' &&
      !game.menu
    ) {
      e.preventDefault()
      void toggleCapture(game, canvas)
    }
  }
  const unsubscribe = game.subscribe(() => {
    if (game.captured && (game.menu || game.view !== 'pilot' || !game.mouseLook)) document.exitPointerLock()
  })
  document.addEventListener('pointerlockchange', changed)
  document.addEventListener('pointerlockerror', error)
  document.addEventListener('mousemove', move)
  document.addEventListener('mousedown', click)
  document.addEventListener('mouseup', release)
  document.addEventListener('keydown', key)
  return () => {
    unsubscribe()
    clearAim()
    document.removeEventListener('pointerlockchange', changed)
    document.removeEventListener('pointerlockerror', error)
    document.removeEventListener('mousemove', move)
    document.removeEventListener('mousedown', click)
    document.removeEventListener('mouseup', release)
    document.removeEventListener('keydown', key)
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }
}
