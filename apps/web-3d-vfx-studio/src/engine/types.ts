export type SceneId = 'ocean' | 'stage' | 'starship' | 'storm'

export type VfxId = 'fire' | 'smoke' | 'lightning' | 'plume' | 'weather'

export type MaterialId = 'metal' | 'basalt' | 'glass' | 'concrete'

export type BlendMode = 'additive' | 'alpha'

export type WeatherKind = 'rain' | 'snow'

export type Vec3 = {
  x: number
  y: number
  z: number
}

export type Rgb = {
  r: number
  g: number
  b: number
}

export type CloudUniforms = {
  sunElevation: number
  sunAzimuth: number
  cloudCoverage: number
  cloudDensity: number
  windSpeed: number
  cloudAltitude: number
}

export type WaterUniforms = {
  waveAmplitude: number
  waveChoppiness: number
  waveSpeed: number
  foamThreshold: number
  waterClarity: number
  causticsIntensity: number
}

export type VfxUniforms = {
  preset: VfxId
  emissionRate: number
  speed: number
  turbulence: number
  particleSize: number
  lifetime: number
  colorStart: string
  colorEnd: string
  blendMode: BlendMode
}

export type RelightUniforms = {
  material: MaterialId
  exposure: number
  fogDensity: number
  keyIntensity: number
  fillIntensity: number
  rimIntensity: number
}

export type StudioDocument = {
  schemaVersion: 1
  sceneId: SceneId
  clouds: CloudUniforms
  water: WaterUniforms
  vfx: VfxUniforms
  relight: RelightUniforms
}

export type AtmospherePalette = {
  zenith: Rgb
  horizon: Rgb
  sun: Rgb
  mie: number
  night: number
}

export type RelightingRig = {
  sunDirection: Vec3
  keyColor: Rgb
  keyIntensity: number
  fillSky: Rgb
  fillGround: Rgb
  fillIntensity: number
  rimColor: Rgb
  rimIntensity: number
  vfxColor: Rgb
  vfxIntensity: number
  exposure: number
  fogDensity: number
  fogColor: Rgb
}

export type Particle = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  age: number
  life: number
  seed: number
}

export type GerstnerWave = {
  dirX: number
  dirZ: number
  amplitude: number
  wavelength: number
  steepness: number
  speed: number
}

export type GerstnerSample = {
  x: number
  y: number
  z: number
  nx: number
  ny: number
  nz: number
}
