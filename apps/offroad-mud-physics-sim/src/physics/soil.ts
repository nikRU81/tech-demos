import { clamp } from './math.ts'
import type { Biome, WeatherId } from './types.ts'

export interface SoilSpec {
  mu: number
  kc: number
  kphi: number
  n: number
  sinkScale: number
  rolling: number
}

export const SOIL: Record<Biome, SoilSpec> = {
  dry: { mu: 0.74, kc: 22, kphi: 1200, n: 0.82, sinkScale: 0.32, rolling: 0.045 },
  clay: { mu: 0.5, kc: 13, kphi: 720, n: 1.02, sinkScale: 0.78, rolling: 0.09 },
  mud: { mu: 0.29, kc: 5.2, kphi: 260, n: 1.22, sinkScale: 1.55, rolling: 0.18 },
  rock: { mu: 0.92, kc: 90, kphi: 4200, n: 0.48, sinkScale: 0.04, rolling: 0.022 },
  ford: { mu: 0.23, kc: 4.1, kphi: 190, n: 1.28, sinkScale: 1.72, rolling: 0.22 },
}

export const WEATHER_WETNESS: Record<WeatherId, number> = {
  clear: 0.06,
  rain: 0.48,
  storm: 0.9,
  dusk: 0.18,
}

export interface ContactInput {
  biome: Biome
  pressureBar: number
  loadN: number
  wetness: number
  slip: number
  slipAngle: number
}

export interface ContactResult {
  sinkageM: number
  mu: number
  tractionN: number
  lateralN: number
  rollingN: number
  patchWidthM: number
}

export function weatherWetness(weather: WeatherId): number {
  return WEATHER_WETNESS[weather]
}

export function effectiveMu(biome: Biome, wetness: number): number {
  const base = SOIL[biome].mu
  return base * (1 - 0.52 * clamp(wetness, 0, 1))
}

export function patchWidthM(pressureBar: number): number {
  const p = clamp(pressureBar, 0.8, 2.6)
  return 0.2 * (1.8 / p) ** 0.38
}

export function pressureGrip(biome: Biome, pressureBar: number): number {
  const p = clamp(pressureBar, 0.8, 2.6)
  switch (biome) {
    case 'mud':
    case 'ford':
    case 'clay':
      return 0.78 + 0.34 * ((2.6 - p) / 1.8)
    case 'dry':
      return 0.92 + 0.1 * ((2.2 - Math.abs(p - 1.7)) / 1.4)
    case 'rock':
      return 0.9 + 0.12 * ((p - 0.8) / 1.8)
    default: {
      const exhaustive: never = biome
      return exhaustive
    }
  }
}

export function sinkageM(
  biome: Biome,
  pressureBar: number,
  loadN: number,
  wetness: number,
): number {
  const soil = SOIL[biome]
  const width = patchWidthM(pressureBar)
  const length = 0.28 * (1.8 / clamp(pressureBar, 0.8, 2.6)) ** 0.22
  const area = Math.max(0.02, width * length)
  const groundKpa = loadN / area / 1000
  const modulus = soil.kc / width + soil.kphi
  const raw = (groundKpa / Math.max(modulus, 1)) ** (1 / soil.n)
  const wet = 1 + 0.62 * clamp(wetness, 0, 1)
  return clamp(soil.sinkScale * raw * wet * 0.085, 0.002, 0.42)
}

export function slipTractionFactor(slip: number): number {
  const s = Math.abs(slip)
  const rise = s / (s + 0.11)
  const fall = 1 - 0.28 * Math.max(0, s - 0.38)
  return clamp(rise * fall, 0, 1)
}

export function evaluateContact(input: ContactInput): ContactResult {
  const load = Math.max(0, input.loadN)
  const mu = effectiveMu(input.biome, input.wetness) * pressureGrip(input.biome, input.pressureBar)
  const sink = sinkageM(input.biome, input.pressureBar, Math.max(load, 800), input.wetness)
  const long = mu * load * slipTractionFactor(input.slip) * Math.sign(input.slip || 1)
  const latMu = mu * load * clamp(Math.abs(input.slipAngle) / 0.18, 0, 1)
  const budget = mu * load
  const longAbs = Math.min(Math.abs(long), budget)
  const latAbs = Math.min(latMu, Math.sqrt(Math.max(0, budget * budget - longAbs * longAbs)))
  const rolling = SOIL[input.biome].rolling * load * (1 + sink * 4.2)
  return {
    sinkageM: sink,
    mu,
    tractionN: longAbs * Math.sign(input.slip || 1),
    lateralN: latAbs * Math.sign(input.slipAngle || 1),
    rollingN: rolling,
    patchWidthM: patchWidthM(input.pressureBar),
  }
}
