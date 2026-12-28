import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineSegments,
  NormalBlending,
  Points,
  ShaderMaterial,
} from 'three'
import { clamp, hash11, hexToRgb, lerp } from './math.ts'
import type { BlendMode, Particle, SceneId, Vec3, VfxId, VfxUniforms, WeatherKind } from './types.ts'

export const MAX_PARTICLES = 3200

export type VfxPreset = {
  id: VfxId
  title: string
  origin: Vec3
  gravity: number
  buoyancy: number
  spawnRadius: number
  weather: WeatherKind | null
  lightning: boolean
}

export const VFX_PRESETS: Record<VfxId, VfxPreset> = {
  fire: {
    id: 'fire',
    title: 'Пламя и искры',
    origin: { x: 0, y: 0.45, z: 3.8 },
    gravity: -1.4,
    buoyancy: 3.6,
    spawnRadius: 0.55,
    weather: null,
    lightning: false,
  },
  smoke: {
    id: 'smoke',
    title: 'Объёмный дым',
    origin: { x: 0, y: 0.6, z: 0 },
    gravity: -0.2,
    buoyancy: 1.4,
    spawnRadius: 0.9,
    weather: null,
    lightning: false,
  },
  lightning: {
    id: 'lightning',
    title: 'Разряд молнии',
    origin: { x: 0, y: 0.2, z: 0 },
    gravity: 2.4,
    buoyancy: 0.2,
    spawnRadius: 0.35,
    weather: null,
    lightning: true,
  },
  plume: {
    id: 'plume',
    title: 'Ракетный факел',
    origin: { x: 0, y: 3.35, z: 0 },
    gravity: 1.6,
    buoyancy: -0.1,
    spawnRadius: 0.7,
    weather: null,
    lightning: false,
  },
  weather: {
    id: 'weather',
    title: 'Дождь и снег',
    origin: { x: 0, y: 12, z: 0 },
    gravity: 9.2,
    buoyancy: 0,
    spawnRadius: 11,
    weather: 'rain',
    lightning: false,
  },
}

export function sampleTurbulence(x: number, y: number, z: number, time: number): Vec3 {
  const n1 = Math.sin(x * 0.37 + time * 0.7) + Math.cos(z * 0.29 - time * 0.5)
  const n2 = Math.sin(y * 0.41 - time * 0.6) + Math.cos(x * 0.23 + time * 0.4)
  const n3 = Math.sin(z * 0.33 + time * 0.55) + Math.cos(y * 0.27 - time * 0.35)
  return {
    x: n2 - n3,
    y: n3 - n1,
    z: n1 - n2,
  }
}

function spawnParticle(preset: VfxPreset, uniforms: VfxUniforms, index: number, time: number): Particle {
  const seed = hash11(index * 17.13 + time * 0.01)
  const angle = seed * Math.PI * 2
  const radius = hash11(index * 9.7 + 3.1) * preset.spawnRadius
  const weather = preset.weather
  const yJitter = weather ? hash11(index * 4.2) * 5 : hash11(index * 5.5) * 0.4
  const speed = uniforms.speed
  let vx = Math.cos(angle) * speed * 0.25
  let vy = speed
  let vz = Math.sin(angle) * speed * 0.25

  switch (preset.id) {
    case 'fire':
      vy = speed * (0.8 + seed * 0.6)
      vx *= 0.6
      vz *= 0.6
      break
    case 'smoke':
      vy = speed * 0.45
      vx = Math.cos(angle) * speed * 0.2 + 0.35
      vz = Math.sin(angle) * speed * 0.2
      break
    case 'lightning':
      vy = speed * (0.2 + seed)
      vx = (seed - 0.5) * speed * 1.4
      vz = (hash11(index + 8) - 0.5) * speed * 1.4
      break
    case 'plume':
      if (seed > 0.7) {
        vy = speed * 0.28
        vx = Math.cos(angle) * speed * 0.7
        vz = Math.sin(angle) * speed * 0.7
      } else {
        vy = -speed * (0.85 + seed * 0.35)
        vx = Math.cos(angle) * speed * 0.12
        vz = Math.sin(angle) * speed * 0.12
      }
      break
    case 'weather':
      vy = -speed * (weather === 'snow' ? 0.35 : 1.3)
      vx = 0.8 + seed * 0.4
      vz = (seed - 0.5) * 0.4
      break
    default: {
      const exhaustive: never = preset.id
      throw new Error(`unknown vfx preset: ${exhaustive}`)
    }
  }

  return {
    x: preset.origin.x + Math.cos(angle) * radius,
    y: preset.id === 'plume' && seed > 0.7 ? 0.28 + yJitter : preset.origin.y + yJitter,
    z: preset.origin.z + Math.sin(angle) * radius,
    vx,
    vy,
    vz,
    age: 0,
    life: Math.max(0.2, uniforms.lifetime * (0.65 + seed * 0.7)),
    seed,
  }
}

export function stepParticleEmitter(
  particles: Particle[],
  dt: number,
  time: number,
  uniforms: VfxUniforms,
  weatherKind: WeatherKind | null = null,
): Particle[] {
  const preset = VFX_PRESETS[uniforms.preset]
  const next: Particle[] = []
  const spawnBudget = Math.max(0, Math.round(uniforms.emissionRate * dt))
  let spawned = 0

  for (const particle of particles) {
    const age = particle.age + dt
    if (age >= particle.life) {
      continue
    }
    const turb = sampleTurbulence(particle.x, particle.y, particle.z, time)
    const wind = preset.id === 'smoke' || preset.id === 'weather' ? 0.55 : 0.12
    const gravity = preset.weather ? (weatherKind === 'snow' ? 1.6 : preset.gravity) : preset.gravity
    next.push({
      ...particle,
      x: particle.x + (particle.vx + turb.x * uniforms.turbulence + wind) * dt,
      y: particle.y + (particle.vy + turb.y * uniforms.turbulence + preset.buoyancy - gravity) * dt,
      z: particle.z + (particle.vz + turb.z * uniforms.turbulence) * dt,
      age,
    })
  }

  while (spawned < spawnBudget && next.length < MAX_PARTICLES) {
    next.push(spawnParticle(preset, uniforms, next.length + spawned + Math.floor(time * 60), time))
    spawned += 1
  }

  return next
}

export function generateLightningPath(
  start: Vec3,
  end: Vec3,
  seed: number,
  segments = 14,
): Vec3[] {
  const points: Vec3[] = [start]
  for (let i = 1; i < segments; i++) {
    const t = i / segments
    const jitter = (1 - Math.abs(t - 0.5) * 1.2) * 1.8
    points.push({
      x: lerp(start.x, end.x, t) + (hash11(seed + i * 3.1) - 0.5) * jitter,
      y: lerp(start.y, end.y, t),
      z: lerp(start.z, end.z, t) + (hash11(seed + i * 7.7) - 0.5) * jitter,
    })
  }
  points.push(end)
  return points
}

export const PARTICLE_VERTEX_SHADER = /* glsl */ `
attribute float aAge;
attribute float aLife;
attribute float aSeed;
uniform float uSize;
uniform float uStretch;
varying float vAge;
varying float vLife;
varying float vSeed;
varying float vStretch;
void main() {
  vAge = aAge;
  vLife = aLife;
  vSeed = aSeed;
  vStretch = uStretch;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float lifeT = clamp(aAge / max(aLife, 0.001), 0.0, 1.0);
  float size = uSize * mix(1.0, 0.25, lifeT) * (0.7 + aSeed * 0.6);
  float point = size * (220.0 / max(-mv.z, 1.0));
  if (uStretch > 1.5) {
    point = min(point * 1.8, 26.0);
  }
  gl_PointSize = point;
  gl_Position = projectionMatrix * mv;
}
`

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform vec3 uColorStart;
uniform vec3 uColorEnd;
uniform float uSoft;
varying float vAge;
varying float vLife;
varying float vSeed;
varying float vStretch;
void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float weather = step(1.5, vStretch);
  float r = weather > 0.5 ? abs(uv.x) * 4.2 + abs(uv.y) * 0.42 : dot(uv, uv);
  if (r > 1.0) discard;
  float lifeT = clamp(vAge / max(vLife, 0.001), 0.0, 1.0);
  float glow = pow(1.0 - r, uSoft);
  vec3 color = mix(uColorStart, uColorEnd, lifeT);
  float fade = mix(1.0 - lifeT, 0.92 - lifeT * 0.25, weather);
  float alpha = glow * fade * mix(0.55 + vSeed * 0.45, 0.78, weather);
  gl_FragColor = vec4(color, alpha);
}
`

export type VfxSystem = {
  points: Points
  lightning: LineSegments
  plumeCore: Points
  material: ShaderMaterial
  particleCount: () => number
  setUniforms: (uniforms: VfxUniforms, weatherKind: WeatherKind | null, sceneId: SceneId) => void
  step: (dt: number, time: number) => void
  dispose: () => void
}

export function createVfxSystem(): VfxSystem {
  const geometry = new BufferGeometry()
  const positions = new Float32Array(MAX_PARTICLES * 3)
  const ages = new Float32Array(MAX_PARTICLES)
  const lifes = new Float32Array(MAX_PARTICLES)
  const seeds = new Float32Array(MAX_PARTICLES)
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aAge', new BufferAttribute(ages, 1))
  geometry.setAttribute('aLife', new BufferAttribute(lifes, 1))
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 1))
  geometry.setDrawRange(0, 0)

  const material = new ShaderMaterial({
    vertexShader: PARTICLE_VERTEX_SHADER,
    fragmentShader: PARTICLE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uSize: { value: 1.4 },
      uStretch: { value: 1 },
      uColorStart: { value: new Color(1, 0.55, 0.12) },
      uColorEnd: { value: new Color(0.4, 0.05, 0.02) },
      uSoft: { value: 1.6 },
    },
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.name = 'vfx-particles'

  const lightningGeometry = new BufferGeometry()
  const lightningPositions = new Float32Array(512 * 3)
  lightningGeometry.setAttribute('position', new BufferAttribute(lightningPositions, 3))
  lightningGeometry.setDrawRange(0, 0)
  const lightningMaterial = new LineBasicMaterial({
    color: 0xb9d7ff,
    transparent: true,
    opacity: 0.95,
    blending: AdditiveBlending,
  })
  const lightning = new LineSegments(lightningGeometry, lightningMaterial)
  lightning.frustumCulled = false
  lightning.name = 'vfx-lightning'
  lightning.visible = false

  const plumeCore = new Points(
    new BufferGeometry(),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uColor: { value: new Color(1, 0.62, 0.18) },
      },
      vertexShader: /* glsl */ `
        attribute float aT;
        varying float vT;
        void main() {
          vT = aT;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float size = mix(12.0, 4.5, aT);
          gl_PointSize = size * (118.0 / max(-mv.z, 0.1));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vT;
        void main() {
          vec2 uv = gl_PointCoord * 2.0 - 1.0;
          uv.x *= 2.6;
          uv.y *= 0.42;
          float r = dot(uv, uv);
          if (r > 1.0) discard;
          float glow = pow(1.0 - r, 1.7);
          float diamond = 0.7 + 0.3 * abs(sin(vT * 26.0));
          vec3 hot = mix(vec3(1.0, 0.94, 0.72), uColor, min(1.0, vT * 1.15)) * diamond;
          gl_FragColor = vec4(hot, glow * (1.0 - vT * 0.18));
        }
      `,
    }),
  )
  const plumeCount = 46
  const plumePositions = new Float32Array(plumeCount * 3)
  const plumeT = new Float32Array(plumeCount)
  for (let i = 0; i < plumeCount; i++) {
    const t = i / (plumeCount - 1)
    plumeT[i] = t
    plumePositions[i * 3] = 0
    plumePositions[i * 3 + 1] = 3.4 - t * 3.55
    plumePositions[i * 3 + 2] = 0
  }
  plumeCore.geometry.setAttribute('position', new BufferAttribute(plumePositions, 3))
  plumeCore.geometry.setAttribute('aT', new BufferAttribute(plumeT, 1))
  plumeCore.visible = false
  plumeCore.frustumCulled = false
  plumeCore.name = 'vfx-plume-core'

  let particles: Particle[] = []
  let current: VfxUniforms | null = null
  let weatherKind: WeatherKind | null = null
  let sceneId: SceneId = 'ocean'

  function applyBlend(mode: BlendMode) {
    material.blending = mode === 'additive' ? AdditiveBlending : NormalBlending
    material.needsUpdate = true
  }

  function writeBuffers() {
    const count = Math.min(particles.length, MAX_PARTICLES)
    for (let i = 0; i < count; i++) {
      const p = particles[i]
      positions[i * 3] = p.x
      positions[i * 3 + 1] = p.y
      positions[i * 3 + 2] = p.z
      ages[i] = p.age
      lifes[i] = p.life
      seeds[i] = p.seed
    }
    geometry.setDrawRange(0, count)
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.aAge.needsUpdate = true
    geometry.attributes.aLife.needsUpdate = true
    geometry.attributes.aSeed.needsUpdate = true
  }

  function rebuildLightning(time: number) {
    const showLightning = Boolean(current && (current.preset === 'lightning' || sceneId === 'stage'))
    if (!showLightning) {
      lightning.visible = false
      lightningGeometry.setDrawRange(0, 0)
      return
    }
    lightning.visible = true
    const flicker = Math.floor(time * 12)
    let cursor = 0
    const bolts = 3
    for (let b = 0; b < bolts; b++) {
      const path = generateLightningPath(
        { x: (b - 1) * 1.4, y: 11 + b, z: (b - 1) * 0.6 },
        { x: (hash11(flicker + b) - 0.5) * 2, y: 0.2, z: (hash11(flicker + b + 4) - 0.5) * 2 },
        flicker * 13 + b * 9,
        12,
      )
      for (let i = 0; i < path.length - 1 && cursor < 500; i++) {
        const a = path[i]
        const c = path[i + 1]
        lightningPositions[cursor * 3] = a.x
        lightningPositions[cursor * 3 + 1] = a.y
        lightningPositions[cursor * 3 + 2] = a.z
        cursor += 1
        lightningPositions[cursor * 3] = c.x
        lightningPositions[cursor * 3 + 1] = c.y
        lightningPositions[cursor * 3 + 2] = c.z
        cursor += 1
      }
    }
    lightningGeometry.setDrawRange(0, cursor)
    lightningGeometry.attributes.position.needsUpdate = true
    lightningMaterial.opacity = 0.45 + 0.55 * hash11(flicker * 1.7)
  }

  return {
    points,
    lightning,
    plumeCore,
    material,
    particleCount() {
      return particles.length
    },
    setUniforms(uniforms, nextWeather, nextScene) {
      const presetChanged = current?.preset !== uniforms.preset
      current = uniforms
      weatherKind = nextWeather
      sceneId = nextScene
      plumeCore.visible = uniforms.preset === 'plume'
      const start = hexToRgb(uniforms.colorStart)
      const end = hexToRgb(uniforms.colorEnd)
      material.uniforms.uSize.value = uniforms.particleSize
      material.uniforms.uStretch.value = uniforms.preset === 'weather' ? 2.8 : 1
      material.uniforms.uColorStart.value.setRGB(start.r, start.g, start.b)
      material.uniforms.uColorEnd.value.setRGB(end.r, end.g, end.b)
      material.uniforms.uSoft.value = uniforms.preset === 'smoke' ? 1.15 : uniforms.preset === 'weather' ? 0.85 : 1.7
      applyBlend(uniforms.blendMode)
      if (presetChanged) {
        particles = []
        for (let i = 0; i < 28; i++) {
          particles = stepParticleEmitter(particles, 0.05, i * 0.05, uniforms, nextWeather)
        }
      }
    },
    step(dt, time) {
      if (!current) {
        return
      }
      const clamped = clamp(dt, 0, 0.05)
      particles = stepParticleEmitter(particles, clamped, time, current, weatherKind)
      writeBuffers()
      rebuildLightning(time)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      lightningGeometry.dispose()
      lightningMaterial.dispose()
      plumeCore.geometry.dispose()
      ;(plumeCore.material as ShaderMaterial).dispose()
    },
  }
}
