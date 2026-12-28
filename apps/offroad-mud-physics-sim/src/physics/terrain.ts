import { clamp, lerp } from './math.ts'
import type { Anchor, Biome, CourseId } from './types.ts'

export const TERRAIN_SIZE = 96
export const TERRAIN_RES = 193

export interface TerrainField {
  course: CourseId
  size: number
  res: number
  heights: Float32Array
  biomes: Uint8Array
  wetnessPaint: Float32Array
  revision: number
  anchors: Anchor[]
}

const BIOME_INDEX: Record<Biome, number> = {
  dry: 0,
  clay: 1,
  mud: 2,
  rock: 3,
  ford: 4,
}

const INDEX_BIOME: Biome[] = ['dry', 'clay', 'mud', 'rock', 'ford']

export function biomeFromIndex(index: number): Biome {
  return INDEX_BIOME[index] ?? 'dry'
}

function hash(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453
  return n - Math.floor(n)
}

function noise(x: number, z: number): number {
  const x0 = Math.floor(x)
  const z0 = Math.floor(z)
  const tx = x - x0
  const tz = z - z0
  const sx = tx * tx * (3 - 2 * tx)
  const sz = tz * tz * (3 - 2 * tz)
  const a = hash(x0, z0)
  const b = hash(x0 + 1, z0)
  const c = hash(x0, z0 + 1)
  const d = hash(x0 + 1, z0 + 1)
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sz)
}

function fbm(x: number, z: number): number {
  return noise(x, z) * 0.55 + noise(x * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, z * 4.3) * 0.15
}

function worldToGrid(field: TerrainField, x: number, z: number): { gx: number; gz: number } {
  const half = field.size * 0.5
  const u = ((x + half) / field.size) * (field.res - 1)
  const v = ((z + half) / field.size) * (field.res - 1)
  return { gx: u, gz: v }
}

export function heightAt(field: TerrainField, x: number, z: number): number {
  const { gx, gz } = worldToGrid(field, x, z)
  const x0 = clamp(Math.floor(gx), 0, field.res - 2)
  const z0 = clamp(Math.floor(gz), 0, field.res - 2)
  const tx = clamp(gx - x0, 0, 1)
  const tz = clamp(gz - z0, 0, 1)
  const i00 = z0 * field.res + x0
  const h00 = field.heights[i00]
  const h10 = field.heights[i00 + 1]
  const h01 = field.heights[i00 + field.res]
  const h11 = field.heights[i00 + field.res + 1]
  return lerp(lerp(h00, h10, tx), lerp(h01, h11, tx), tz)
}

export function biomeAt(field: TerrainField, x: number, z: number): Biome {
  const { gx, gz } = worldToGrid(field, x, z)
  const ix = clamp(Math.round(gx), 0, field.res - 1)
  const iz = clamp(Math.round(gz), 0, field.res - 1)
  return biomeFromIndex(field.biomes[iz * field.res + ix])
}

export function normalAt(field: TerrainField, x: number, z: number): { x: number; y: number; z: number } {
  const e = field.size / (field.res - 1)
  const hL = heightAt(field, x - e, z)
  const hR = heightAt(field, x + e, z)
  const hD = heightAt(field, x, z - e)
  const hU = heightAt(field, x, z + e)
  const nx = hL - hR
  const nz = hD - hU
  const ny = 2 * e
  const len = Math.hypot(nx, ny, nz)
  return { x: nx / len, y: ny / len, z: nz / len }
}

function setBiome(field: TerrainField, ix: number, iz: number, biome: Biome): void {
  field.biomes[iz * field.res + ix] = BIOME_INDEX[biome]
}

function courseHeight(course: CourseId, x: number, z: number): { height: number; biome: Biome } {
  const rolling = (fbm(x * 0.045, z * 0.045) - 0.5) * 1.4
  switch (course) {
    case 'mudGully': {
      const pit = Math.exp(-((x * x) / 70 + ((z - 6) * (z - 6)) / 48))
      const ford = Math.exp(-((x * x) / 90 + ((z - 18) * (z - 18)) / 22))
      const climb = clamp((z - 22) / 22, 0, 1)
      const height = rolling * 0.4 - pit * 0.72 - ford * 0.22 + climb * 2.2
      let biome: Biome = 'dry'
      if (pit > 0.28) biome = 'mud'
      else if (ford > 0.32) biome = 'ford'
      else if (climb > 0.18) biome = 'clay'
      else if (Math.abs(x) > 18) biome = 'dry'
      return { height, biome }
    }
    case 'rockPass': {
      const ridge = 2.2 + z * 0.055
      const mogul = Math.sin(x * 0.55) * Math.sin(z * 0.42) * 0.55
      const rock = Math.abs(Math.sin(x * 0.31 + z * 0.17))
      const height = ridge + rolling * 0.7 + mogul + rock * 0.35
      const biome: Biome = rock > 0.62 || Math.abs(x) < 3.5 ? 'rock' : 'dry'
      return { height, biome }
    }
    case 'marshFord': {
      const flats = (fbm(x * 0.03, z * 0.03) - 0.5) * 0.35
      const channel = Math.exp(-((x * x) / 40)) * 0.22
      const rut = Math.sin(z * 0.7) * 0.05
      const height = flats - channel + rut
      let biome: Biome = 'clay'
      if (Math.abs(x) < 5.5) biome = 'ford'
      else if (Math.abs(x) < 12) biome = 'mud'
      return { height, biome }
    }
    default: {
      const exhaustive: never = course
      return exhaustive
    }
  }
}

function courseAnchors(course: CourseId): Anchor[] {
  switch (course) {
    case 'mudGully':
      return [
        { x: -7.5, z: 2, label: 'Столб 1' },
        { x: 8.2, z: 14, label: 'Столб 2' },
        { x: -6.4, z: 28, label: 'Дерево' },
      ]
    case 'rockPass':
      return [
        { x: -6, z: -8, label: 'Столб 1' },
        { x: 7.2, z: 10, label: 'Скала' },
        { x: -5.5, z: 26, label: 'Столб 2' },
      ]
    case 'marshFord':
      return [
        { x: -9, z: -4, label: 'Столб 1' },
        { x: 9.4, z: 12, label: 'Столб 2' },
        { x: -8.1, z: 26, label: 'Дерево' },
      ]
    default: {
      const exhaustive: never = course
      return exhaustive
    }
  }
}

export function createTerrain(course: CourseId): TerrainField {
  const field: TerrainField = {
    course,
    size: TERRAIN_SIZE,
    res: TERRAIN_RES,
    heights: new Float32Array(TERRAIN_RES * TERRAIN_RES),
    biomes: new Uint8Array(TERRAIN_RES * TERRAIN_RES),
    wetnessPaint: new Float32Array(TERRAIN_RES * TERRAIN_RES),
    revision: 1,
    anchors: courseAnchors(course),
  }
  const half = field.size * 0.5
  for (let iz = 0; iz < field.res; iz += 1) {
    for (let ix = 0; ix < field.res; ix += 1) {
      const x = -half + (ix / (field.res - 1)) * field.size
      const z = -half + (iz / (field.res - 1)) * field.size
      const sample = courseHeight(course, x, z)
      const i = iz * field.res + ix
      field.heights[i] = sample.height
      setBiome(field, ix, iz, sample.biome)
    }
  }
  return field
}

export function createSplitTerrain(): TerrainField {
  const field = createTerrain('mudGully')
  const half = field.size * 0.5
  for (let iz = 0; iz < field.res; iz += 1) {
    for (let ix = 0; ix < field.res; ix += 1) {
      const x = -half + (ix / (field.res - 1)) * field.size
      const i = iz * field.res + ix
      field.heights[i] = 0
      setBiome(field, ix, iz, x < 0 ? 'mud' : 'rock')
    }
  }
  field.revision += 1
  return field
}

export function createFlatTerrain(biome: Biome, height = 0): TerrainField {
  const field = createTerrain('mudGully')
  field.heights.fill(height)
  field.biomes.fill(BIOME_INDEX[biome])
  field.revision += 1
  return field
}

export function carveRut(
  field: TerrainField,
  x: number,
  z: number,
  radius: number,
  depth: number,
  wetness: number,
): void {
  if (depth <= 0.0005) return
  const { gx, gz } = worldToGrid(field, x, z)
  const cell = field.size / (field.res - 1)
  const reach = Math.ceil(radius / cell) + 1
  const ix0 = clamp(Math.floor(gx) - reach, 0, field.res - 1)
  const ix1 = clamp(Math.ceil(gx) + reach, 0, field.res - 1)
  const iz0 = clamp(Math.floor(gz) - reach, 0, field.res - 1)
  const iz1 = clamp(Math.ceil(gz) + reach, 0, field.res - 1)
  const half = field.size * 0.5
  let changed = false
  for (let iz = iz0; iz <= iz1; iz += 1) {
    for (let ix = ix0; ix <= ix1; ix += 1) {
      const wx = -half + ix * cell
      const wz = -half + iz * cell
      const dist = Math.hypot(wx - x, wz - z)
      if (dist > radius) continue
      const falloff = 1 - dist / radius
      const i = iz * field.res + ix
      field.heights[i] -= depth * falloff * falloff
      field.wetnessPaint[i] = clamp(field.wetnessPaint[i] + wetness * falloff, 0, 1)
      changed = true
    }
  }
  if (changed) field.revision += 1
}
