import type { ActorAtlas, Direction } from './atlas'

export type ActorMode = 'idle' | 'walk'

export type Actor = {
  x: number
  y: number
  direction: Direction
  mode: ActorMode
  tick: number
  frame: number
  target: { x: number; y: number } | null
}

export type MoveInput = {
  dx: number
  dy: number
}

const SPEED = 92

export function directionFromVector(dx: number, dy: number): Direction {
  if (dx === 0 && dy === 0) return 's'
  const angle = Math.atan2(dx, dy)
  const slice = Math.round(angle / (Math.PI / 4))
  const order: Direction[] = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw']
  const index = ((slice % 8) + 8) % 8
  return order[index] ?? 's'
}

export function createActor(x: number, y: number): Actor {
  return { x, y, direction: 's', mode: 'idle', tick: 0, frame: 0, target: null }
}

function clipOf(atlas: ActorAtlas, mode: ActorMode) {
  switch (mode) {
    case 'idle':
      return atlas.idle
    case 'walk':
      return atlas.walk
    default: {
      const neverMode: never = mode
      throw new Error(`unknown actor mode ${String(neverMode)}`)
    }
  }
}

export function stepActor(actor: Actor, input: MoveInput, atlas: ActorAtlas, dt: number, bounds: { w: number; h: number }): Actor {
  let dx = input.dx
  let dy = input.dy
  let target = actor.target
  if (target && dx === 0 && dy === 0) {
    const tx = target.x - actor.x
    const ty = target.y - actor.y
    const dist = Math.hypot(tx, ty)
    if (dist < 4) {
      target = null
    } else {
      dx = tx / dist
      dy = ty / dist
    }
  } else if (dx !== 0 || dy !== 0) {
    target = null
    const len = Math.hypot(dx, dy)
    dx /= len
    dy /= len
  }

  const moving = dx !== 0 || dy !== 0
  const mode: ActorMode = moving ? 'walk' : 'idle'
  const direction = moving ? directionFromVector(dx, dy) : actor.direction
  const clip = clipOf(atlas, mode)
  let tick = mode === actor.mode ? actor.tick + dt * 60 : 0
  let frame = mode === actor.mode ? actor.frame : 0
  const hold = clip.ticks[frame] ?? 5
  if (tick >= hold) {
    tick -= hold
    frame = (frame + 1) % clip.frames
  }

  const x = Math.min(bounds.w - 28, Math.max(28, actor.x + dx * SPEED * dt))
  const y = Math.min(528, Math.max(310, actor.y + dy * SPEED * dt))
  if (target) {
    const blockedX = (dx > 0 && x >= bounds.w - 28) || (dx < 0 && x <= 28)
    const blockedY = (dy > 0 && y >= 528) || (dy < 0 && y <= 310)
    if ((blockedX || blockedY) && Math.hypot(target.x - x, target.y - y) > 4) target = null
  }
  return { x, y, direction, mode, tick, frame, target }
}

export function actorColumn(actor: Actor, atlas: ActorAtlas): number {
  const clip = clipOf(atlas, actor.mode)
  return clip.columns[actor.frame] ?? clip.columns[0] ?? 0
}
