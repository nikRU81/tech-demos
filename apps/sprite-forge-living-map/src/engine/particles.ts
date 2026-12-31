export type ParticleKind = 'dust' | 'flag' | 'water' | 'steam'

export type Particle = {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  phase: number
}

export type ParticleField = {
  items: Particle[]
  seed: number
}

function next(seed: number): [number, number] {
  const value = (seed * 1664525 + 1013904223) >>> 0
  return [value, value / 0xffffffff]
}

function spawn(kind: ParticleKind, seed: number, pads: { x: number; y: number }[]): [Particle, number] {
  let s = seed
  let r = 0
  ;[s, r] = next(s)
  const a = r
  ;[s, r] = next(s)
  const b = r
  switch (kind) {
    case 'dust':
      return [{ kind, x: a * 1280, y: 300 + b * 220, vx: 18 + a * 22, vy: -4 + b * 8, life: 2.4, maxLife: 2.4, size: 1.5 + a * 2, phase: a * 6 }, s]
    case 'flag':
      return [{ kind, x: a < 0.5 ? 86 : 1204, y: 448, vx: 0, vy: 0, life: 8, maxLife: 8, size: 10, phase: a * 6 }, s]
    case 'water':
      return [{ kind, x: 60 + a * 1160, y: 580 + b * 110, vx: 8, vy: 0, life: 1.6, maxLife: 1.6, size: 2 + a * 3, phase: b * 6 }, s]
    case 'steam': {
      const pad = pads[Math.floor(a * pads.length)] ?? { x: 700, y: 470 }
      return [{ kind, x: pad.x + (b - 0.5) * 20, y: pad.y - 8, vx: (b - 0.5) * 8, vy: -16 - a * 10, life: 1.8, maxLife: 1.8, size: 3 + a * 4, phase: a }, s]
    }
    default: {
      const neverKind: never = kind
      throw new Error(`unknown particle ${String(neverKind)}`)
    }
  }
}

export function createParticles(pads: { x: number; y: number }[]): ParticleField {
  let seed = 11
  const items: Particle[] = []
  const counts: Record<ParticleKind, number> = { dust: 48, flag: 2, water: 36, steam: 28 }
  for (const kind of Object.keys(counts) as ParticleKind[]) {
    for (let i = 0; i < counts[kind]; i += 1) {
      const [particle, nextSeed] = spawn(kind, seed, pads)
      seed = nextSeed
      particle.life = particle.maxLife * ((i + 1) / counts[kind])
      items.push(particle)
    }
  }
  return { items, seed }
}

export function stepParticles(field: ParticleField, dt: number, wind: number, pads: { x: number; y: number }[]): ParticleField {
  let seed = field.seed
  const items = field.items.map((particle) => {
    const life = particle.life - dt
    if (life <= 0) {
      const [fresh, nextSeed] = spawn(particle.kind, seed, pads)
      seed = nextSeed
      return fresh
    }
    const phase = particle.phase + dt * 4
    switch (particle.kind) {
      case 'dust':
        return { ...particle, x: particle.x + (particle.vx + wind * 30) * dt, y: particle.y + particle.vy * dt, life, phase }
      case 'flag':
        return { ...particle, life, phase }
      case 'water':
        return { ...particle, x: particle.x + Math.sin(phase) * 6 * dt, life, phase }
      case 'steam':
        return { ...particle, x: particle.x + particle.vx * dt, y: particle.y + particle.vy * dt, life, phase, size: particle.size + dt * 2 }
      default: {
        const neverKind: never = particle.kind
        throw new Error(`unknown particle ${String(neverKind)}`)
      }
    }
  })
  return { items, seed }
}
