import type { SceneId, StudioDocument, VfxId, VfxUniforms, WeatherKind } from './types.ts'

export type ScenePreset = {
  id: SceneId
  title: string
  showcase: string
  weather: WeatherKind | null
  document: StudioDocument
}

export const SCENE_ORDER: SceneId[] = ['ocean', 'stage', 'starship', 'storm']

export const VFX_ORDER: VfxId[] = ['fire', 'smoke', 'lightning', 'plume', 'weather']

export const SCENE_PRESETS: Record<SceneId, ScenePreset> = {
  ocean: {
    id: 'ocean',
    title: 'Океан и закатные облака',
    showcase: '3d-studio/showcases/ocean',
    weather: null,
    document: {
      schemaVersion: 1,
      sceneId: 'ocean',
      clouds: {
        sunElevation: 6,
        sunAzimuth: 242,
        cloudCoverage: 0.52,
        cloudDensity: 0.78,
        windSpeed: 0.45,
        cloudAltitude: 46,
      },
      water: {
        waveAmplitude: 1.05,
        waveChoppiness: 0.9,
        waveSpeed: 0.85,
        foamThreshold: 0.24,
        waterClarity: 0.62,
        causticsIntensity: 0.8,
      },
      vfx: {
        preset: 'smoke',
        emissionRate: 18,
        speed: 0.7,
        turbulence: 0.35,
        particleSize: 1.8,
        lifetime: 3.4,
        colorStart: '#d9c2a0',
        colorEnd: '#6d6258',
        blendMode: 'alpha',
      },
      relight: {
        material: 'basalt',
        exposure: 1.05,
        fogDensity: 0.012,
        keyIntensity: 1.15,
        fillIntensity: 0.55,
        rimIntensity: 0.4,
      },
    },
  },
  stage: {
    id: 'stage',
    title: 'Сцена VFX: молнии и пламя',
    showcase: '3d-studio/showcases/stage',
    weather: null,
    document: {
      schemaVersion: 1,
      sceneId: 'stage',
      clouds: {
        sunElevation: 18,
        sunAzimuth: 40,
        cloudCoverage: 0.28,
        cloudDensity: 0.45,
        windSpeed: 0.2,
        cloudAltitude: 52,
      },
      water: {
        waveAmplitude: 0.15,
        waveChoppiness: 0.2,
        waveSpeed: 0.3,
        foamThreshold: 0.4,
        waterClarity: 0.3,
        causticsIntensity: 0.15,
      },
      vfx: {
        preset: 'fire',
        emissionRate: 180,
        speed: 2.2,
        turbulence: 0.55,
        particleSize: 3.4,
        lifetime: 1.8,
        colorStart: '#ffb347',
        colorEnd: '#ff3b12',
        blendMode: 'additive',
      },
      relight: {
        material: 'metal',
        exposure: 0.92,
        fogDensity: 0.018,
        keyIntensity: 0.7,
        fillIntensity: 0.28,
        rimIntensity: 0.85,
      },
    },
  },
  starship: {
    id: 'starship',
    title: 'Стартовая площадка: факел',
    showcase: '3d-studio/showcases/starship',
    weather: null,
    document: {
      schemaVersion: 1,
      sceneId: 'starship',
      clouds: {
        sunElevation: 28,
        sunAzimuth: 160,
        cloudCoverage: 0.34,
        cloudDensity: 0.55,
        windSpeed: 0.3,
        cloudAltitude: 58,
      },
      water: {
        waveAmplitude: 0.2,
        waveChoppiness: 0.25,
        waveSpeed: 0.4,
        foamThreshold: 0.5,
        waterClarity: 0.25,
        causticsIntensity: 0.1,
      },
      vfx: {
        preset: 'plume',
        emissionRate: 240,
        speed: 5.4,
        turbulence: 0.7,
        particleSize: 2.4,
        lifetime: 1.4,
        colorStart: '#fff1b0',
        colorEnd: '#ff5a12',
        blendMode: 'additive',
      },
      relight: {
        material: 'concrete',
        exposure: 0.98,
        fogDensity: 0.01,
        keyIntensity: 1.25,
        fillIntensity: 0.5,
        rimIntensity: 0.35,
      },
    },
  },
  storm: {
    id: 'storm',
    title: 'Ночной шторм и дождь',
    showcase: '3d-studio/showcases/ocean',
    weather: 'rain',
    document: {
      schemaVersion: 1,
      sceneId: 'storm',
      clouds: {
        sunElevation: -5,
        sunAzimuth: 300,
        cloudCoverage: 0.82,
        cloudDensity: 1.15,
        windSpeed: 0.9,
        cloudAltitude: 38,
      },
      water: {
        waveAmplitude: 1.45,
        waveChoppiness: 1.2,
        waveSpeed: 1.25,
        foamThreshold: 0.16,
        waterClarity: 0.28,
        causticsIntensity: 0.25,
      },
      vfx: {
        preset: 'weather',
        emissionRate: 220,
        speed: 8.2,
        turbulence: 0.35,
        particleSize: 1.7,
        lifetime: 1.8,
        colorStart: '#f4f8ff',
        colorEnd: '#c5d6ea',
        blendMode: 'alpha',
      },
      relight: {
        material: 'glass',
        exposure: 0.78,
        fogDensity: 0.028,
        keyIntensity: 0.45,
        fillIntensity: 0.22,
        rimIntensity: 0.7,
      },
    },
  },
}

export const VFX_LOOKS: Record<VfxId, VfxUniforms> = {
  fire: {
    preset: 'fire',
    emissionRate: 180,
    speed: 2.2,
    turbulence: 0.55,
    particleSize: 3.4,
    lifetime: 1.8,
    colorStart: '#ffb347',
    colorEnd: '#ff3b12',
    blendMode: 'additive',
  },
  smoke: {
    preset: 'smoke',
    emissionRate: 90,
    speed: 1.1,
    turbulence: 0.7,
    particleSize: 3.2,
    lifetime: 3.6,
    colorStart: '#d9c2a0',
    colorEnd: '#6d6258',
    blendMode: 'alpha',
  },
  lightning: {
    preset: 'lightning',
    emissionRate: 140,
    speed: 2.4,
    turbulence: 0.8,
    particleSize: 1.6,
    lifetime: 0.7,
    colorStart: '#d7ecff',
    colorEnd: '#6a7cff',
    blendMode: 'additive',
  },
  plume: {
    preset: 'plume',
    emissionRate: 240,
    speed: 5.4,
    turbulence: 0.7,
    particleSize: 2.4,
    lifetime: 1.4,
    colorStart: '#fff1b0',
    colorEnd: '#ff5a12',
    blendMode: 'additive',
  },
  weather: {
    preset: 'weather',
    emissionRate: 220,
    speed: 8.2,
    turbulence: 0.35,
    particleSize: 1.7,
    lifetime: 1.8,
    colorStart: '#f4f8ff',
    colorEnd: '#c5d6ea',
    blendMode: 'alpha',
  },
}

export function cloneDocument(document: StudioDocument): StudioDocument {
  return structuredClone(document)
}

export function documentForScene(sceneId: SceneId): StudioDocument {
  return cloneDocument(SCENE_PRESETS[sceneId].document)
}
