export type Direction = 's' | 'se' | 'e' | 'ne' | 'n' | 'nw' | 'w' | 'sw'

export type Clip = {
  frames: number
  ticks: number[]
  columns: number[]
}

export type ActorAtlas = {
  frameWidth: number
  frameHeight: number
  anchor: [number, number]
  directions: Direction[]
  idle: Clip
  walk: Clip
  scale: number
}

export type Pad = {
  id: string
  x: number
  y: number
  r: number
}

export type PieceRecord = {
  file: string
  normal: string
  frameSize: [number, number]
  place: [number, number, number]
}

export type Stage = {
  id: string
  title: string
  tool: string
  thumb: string
  params: Record<string, unknown>
}

export type Manifest = {
  asfCommit: string
  artSource: string
  actor: ActorAtlas
  stages: Stage[]
  pads: Pad[]
}

const DIRECTIONS: readonly Direction[] = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw']

function isDirection(value: string): value is Direction {
  return (DIRECTIONS as readonly string[]).includes(value)
}

function readClip(value: unknown, name: string): Clip {
  if (!value || typeof value !== 'object') throw new Error(`${name} clip is missing`)
  const clip = value as Record<string, unknown>
  if (!Array.isArray(clip.ticks) || !Array.isArray(clip.columns) || typeof clip.frames !== 'number') {
    throw new Error(`${name} clip is incomplete`)
  }
  return {
    frames: clip.frames,
    ticks: clip.ticks.map((tick) => Number(tick)),
    columns: clip.columns.map((column) => Number(column)),
  }
}

export function parseActor(value: unknown): ActorAtlas {
  if (!value || typeof value !== 'object') throw new Error('actor atlas is missing')
  const raw = value as Record<string, unknown>
  if (!Array.isArray(raw.directions) || !Array.isArray(raw.anchor)) throw new Error('actor atlas is incomplete')
  const directions = raw.directions.map((item) => {
    if (typeof item !== 'string' || !isDirection(item)) throw new Error(`unknown direction ${String(item)}`)
    return item
  })
  if (directions.length !== 8) throw new Error('actor atlas needs eight directions')
  return {
    frameWidth: Number(raw.frameWidth),
    frameHeight: Number(raw.frameHeight),
    anchor: [Number(raw.anchor[0]), Number(raw.anchor[1])],
    directions,
    idle: readClip(raw.idle, 'idle'),
    walk: readClip(raw.walk, 'walk'),
    scale: Number(raw.scale),
  }
}

export function parseManifest(value: unknown): Manifest {
  if (!value || typeof value !== 'object') throw new Error('manifest is missing')
  const raw = value as Record<string, unknown>
  if (!Array.isArray(raw.stages) || !Array.isArray(raw.pads)) throw new Error('manifest is incomplete')
  return {
    asfCommit: String(raw.asfCommit),
    artSource: String(raw.artSource),
    actor: parseActor(raw.actor),
    stages: raw.stages as Stage[],
    pads: raw.pads as Pad[],
  }
}

export function assetUrl(base: string, path: string): string {
  const root = base.endsWith('/') ? base : `${base}/`
  return `${root}assets/${path}`
}

export function frameRect(atlas: ActorAtlas, direction: Direction, column: number): { x: number; y: number; w: number; h: number } {
  const row = atlas.directions.indexOf(direction)
  if (row < 0) throw new Error(`direction ${direction} is not in the atlas`)
  return {
    x: column * atlas.frameWidth,
    y: row * atlas.frameHeight,
    w: atlas.frameWidth,
    h: atlas.frameHeight,
  }
}
