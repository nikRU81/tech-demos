import { createActor, stepActor, type Actor, type MoveInput } from './actor'
import type { Manifest, Pad } from './atlas'
import { sunFromDay, type LightState } from './lighting'
import { createParticles, stepParticles, type ParticleField } from './particles'

export type LaunchPhase = 'ready' | 'ignition' | 'liftoff' | 'spent'

export type Launch = {
  padId: string
  phase: LaunchPhase
  time: number
  frame: number
}

export type Shard = {
  x: number
  y: number
  vx: number
  vy: number
  spin: number
  angle: number
  piece: number
  life: number
}

export type World = {
  time: number
  day: number
  actor: Actor
  launches: Launch[]
  shards: Shard[]
  tankBroken: boolean
  particles: ParticleField
  shake: number
  flash: number
  flashAt: [number, number]
}

export type WorldInput = MoveInput & {
  click: { x: number; y: number } | null
  day: number
}

const MAP = { w: 1280, h: 720 }
const TANK = { x: 820, y: 530 }

export function createWorld(manifest: Manifest): World {
  return {
    time: 0,
    day: 0.42,
    actor: createActor(520, 560),
    launches: manifest.pads.map((pad) => ({ padId: pad.id, phase: 'ready', time: 0, frame: 0 })),
    shards: [],
    tankBroken: false,
    particles: createParticles(manifest.pads),
    shake: 0,
    flash: 0,
    flashAt: [0, 0],
  }
}

function padAt(pads: Pad[], x: number, y: number): Pad | null {
  for (const pad of pads) {
    const dx = (x - pad.x) / pad.r
    const dy = (y - pad.y) / (pad.r * 0.45)
    if (dx * dx + dy * dy <= 1) return pad
  }
  return null
}

function nextPhase(phase: LaunchPhase): LaunchPhase {
  switch (phase) {
    case 'ready':
      return 'ignition'
    case 'ignition':
      return 'liftoff'
    case 'liftoff':
      return 'spent'
    case 'spent':
      return 'spent'
    default: {
      const neverPhase: never = phase
      throw new Error(`unknown launch phase ${String(neverPhase)}`)
    }
  }
}

function stepLaunch(launch: Launch, dt: number): Launch {
  if (launch.phase === 'ready' || launch.phase === 'spent') return launch
  const time = launch.time + dt
  const frame = Math.min(15, Math.floor(time / 0.08))
  if (launch.phase === 'ignition' && time >= 0.48) return { ...launch, phase: nextPhase(launch.phase), time, frame }
  if (launch.phase === 'liftoff' && time >= 1.28) return { ...launch, phase: 'spent', time, frame: 15 }
  return { ...launch, time, frame }
}

export function stepWorld(world: World, input: WorldInput, manifest: Manifest, dt: number): World {
  let actor = world.actor
  let launches = world.launches
  let shards = world.shards
  let tankBroken = world.tankBroken
  let flash = Math.max(0, world.flash - dt * 1.6)
  let flashAt = world.flashAt
  let shake = Math.max(0, world.shake - dt * 2.4)

  if (input.click) {
    const pad = padAt(manifest.pads, input.click.x, input.click.y)
    if (pad) {
      launches = launches.map((launch) => {
        if (launch.padId !== pad.id || launch.phase !== 'ready') return launch
        flash = 1
        flashAt = [pad.x, pad.y]
        shake = 1
        if (!tankBroken) {
          tankBroken = true
          shards = Array.from({ length: 10 }, (_, piece) => ({
            x: TANK.x,
            y: TANK.y,
            vx: (piece - 4.5) * 28,
            vy: -80 - piece * 8,
            spin: (piece % 2 === 0 ? 1 : -1) * 4,
            angle: 0,
            piece,
            life: 2.4,
          }))
        }
        return { ...launch, phase: 'ignition', time: 0, frame: 0 }
      })
    } else {
      actor = { ...actor, target: { x: input.click.x, y: input.click.y } }
    }
  }

  actor = stepActor(actor, input, manifest.actor, dt, MAP)
  launches = launches.map((launch) => stepLaunch(launch, dt))
  for (const launch of launches) {
    if (launch.phase === 'liftoff') shake = Math.max(shake, 0.45)
  }
  shards = shards
    .map((shard) => ({
      ...shard,
      x: shard.x + shard.vx * dt,
      y: shard.y + shard.vy * dt,
      vy: shard.vy + 220 * dt,
      angle: shard.angle + shard.spin * dt,
      life: shard.life - dt,
    }))
    .filter((shard) => shard.life > 0)

  const wind = 0.4 + 0.3 * Math.sin(world.time * 0.7)
  return {
    time: world.time + dt,
    day: input.day,
    actor,
    launches,
    shards,
    tankBroken,
    particles: stepParticles(world.particles, dt, wind, manifest.pads),
    shake,
    flash,
    flashAt,
  }
}

export function lightsOf(world: World, manifest: Manifest): LightState {
  const sun = sunFromDay(world.day)
  return {
    sun: sun.sun,
    sunColor: sun.sunColor,
    ambient: sun.ambient,
    floods: manifest.pads.map((pad) => ({
      x: pad.x,
      y: pad.y - 20,
      radius: 160,
      color: [0.55 * sun.night + 0.08, 0.42 * sun.night + 0.06, 0.18] as [number, number, number],
    })),
    flash: world.flash,
    flashAt: world.flashAt,
  }
}

export const TANK_AT = TANK
export const MAP_SIZE = MAP
