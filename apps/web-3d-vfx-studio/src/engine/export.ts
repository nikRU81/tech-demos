import type {
  BlendMode,
  MaterialId,
  SceneId,
  StudioDocument,
  VfxId,
} from './types.ts'

const SCENE_IDS: SceneId[] = ['ocean', 'stage', 'starship', 'storm']
const VFX_IDS: VfxId[] = ['fire', 'smoke', 'lightning', 'plume', 'weather']
const MATERIAL_IDS: MaterialId[] = ['metal', 'basalt', 'glass', 'concrete']
const BLEND_MODES: BlendMode[] = ['additive', 'alpha']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

export function serializeStudioDocument(document: StudioDocument): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      engine: 'web-3d-vfx-studio',
      target: '3d-studio/packages/engine',
      sceneId: document.sceneId,
      clouds: document.clouds,
      water: document.water,
      vfx: document.vfx,
      relight: document.relight,
    },
    null,
    2,
  )
}

export function parseStudioDocument(raw: string): StudioDocument {
  const parsed: unknown = JSON.parse(raw)
  if (!isRecord(parsed)) {
    throw new Error('JSON preset must be an object')
  }
  if (parsed.schemaVersion !== 1) {
    throw new Error('unsupported schemaVersion')
  }
  if (!SCENE_IDS.includes(parsed.sceneId as SceneId)) {
    throw new Error('unknown sceneId')
  }
  if (!isRecord(parsed.clouds) || !isRecord(parsed.water) || !isRecord(parsed.vfx) || !isRecord(parsed.relight)) {
    throw new Error('preset is missing uniform groups')
  }

  const clouds = parsed.clouds
  const water = parsed.water
  const vfx = parsed.vfx
  const relight = parsed.relight

  const cloudKeys = ['sunElevation', 'sunAzimuth', 'cloudCoverage', 'cloudDensity', 'windSpeed', 'cloudAltitude'] as const
  for (const key of cloudKeys) {
    if (!isFiniteNumber(clouds[key])) {
      throw new Error(`clouds.${key} must be a finite number`)
    }
  }

  const waterKeys = [
    'waveAmplitude',
    'waveChoppiness',
    'waveSpeed',
    'foamThreshold',
    'waterClarity',
    'causticsIntensity',
  ] as const
  for (const key of waterKeys) {
    if (!isFiniteNumber(water[key])) {
      throw new Error(`water.${key} must be a finite number`)
    }
  }

  if (!VFX_IDS.includes(vfx.preset as VfxId)) {
    throw new Error('unknown vfx preset')
  }
  if (!BLEND_MODES.includes(vfx.blendMode as BlendMode)) {
    throw new Error('unknown blendMode')
  }
  if (!isHexColor(vfx.colorStart) || !isHexColor(vfx.colorEnd)) {
    throw new Error('vfx colors must be #RRGGBB')
  }
  const vfxKeys = ['emissionRate', 'speed', 'turbulence', 'particleSize', 'lifetime'] as const
  for (const key of vfxKeys) {
    if (!isFiniteNumber(vfx[key])) {
      throw new Error(`vfx.${key} must be a finite number`)
    }
  }

  if (!MATERIAL_IDS.includes(relight.material as MaterialId)) {
    throw new Error('unknown material')
  }
  const relightKeys = ['exposure', 'fogDensity', 'keyIntensity', 'fillIntensity', 'rimIntensity'] as const
  for (const key of relightKeys) {
    if (!isFiniteNumber(relight[key])) {
      throw new Error(`relight.${key} must be a finite number`)
    }
  }

  return {
    schemaVersion: 1,
    sceneId: parsed.sceneId as SceneId,
    clouds: {
      sunElevation: clouds.sunElevation as number,
      sunAzimuth: clouds.sunAzimuth as number,
      cloudCoverage: clouds.cloudCoverage as number,
      cloudDensity: clouds.cloudDensity as number,
      windSpeed: clouds.windSpeed as number,
      cloudAltitude: clouds.cloudAltitude as number,
    },
    water: {
      waveAmplitude: water.waveAmplitude as number,
      waveChoppiness: water.waveChoppiness as number,
      waveSpeed: water.waveSpeed as number,
      foamThreshold: water.foamThreshold as number,
      waterClarity: water.waterClarity as number,
      causticsIntensity: water.causticsIntensity as number,
    },
    vfx: {
      preset: vfx.preset as VfxId,
      emissionRate: vfx.emissionRate as number,
      speed: vfx.speed as number,
      turbulence: vfx.turbulence as number,
      particleSize: vfx.particleSize as number,
      lifetime: vfx.lifetime as number,
      colorStart: vfx.colorStart as string,
      colorEnd: vfx.colorEnd as string,
      blendMode: vfx.blendMode as BlendMode,
    },
    relight: {
      material: relight.material as MaterialId,
      exposure: relight.exposure as number,
      fogDensity: relight.fogDensity as number,
      keyIntensity: relight.keyIntensity as number,
      fillIntensity: relight.fillIntensity as number,
      rimIntensity: relight.rimIntensity as number,
    },
  }
}

export function snapshotFileName(sceneId: SceneId): string {
  return `vfx-studio-${sceneId}.png`
}

export function presetFileName(sceneId: SceneId): string {
  return `vfx-studio-${sceneId}.json`
}
