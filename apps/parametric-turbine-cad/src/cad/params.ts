import {
  DEFAULT_SPEC,
  SPEC_LIMITS,
  type TurbineSpec,
} from './types'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function clampInt(value: number, min: number, max: number): number {
  return Math.round(clamp(value, min, max))
}

export function clampSpec(input: Partial<TurbineSpec> | TurbineSpec): TurbineSpec {
  return {
    compressorStages: clampInt(
      input.compressorStages ?? DEFAULT_SPEC.compressorStages,
      SPEC_LIMITS.compressorStages.min,
      SPEC_LIMITS.compressorStages.max,
    ),
    bladesPerStage: clampInt(
      input.bladesPerStage ?? DEFAULT_SPEC.bladesPerStage,
      SPEC_LIMITS.bladesPerStage.min,
      SPEC_LIMITS.bladesPerStage.max,
    ),
    turbineStages: clampInt(
      input.turbineStages ?? DEFAULT_SPEC.turbineStages,
      SPEC_LIMITS.turbineStages.min,
      SPEC_LIMITS.turbineStages.max,
    ),
    rotorDiameterM: clamp(
      input.rotorDiameterM ?? DEFAULT_SPEC.rotorDiameterM,
      SPEC_LIMITS.rotorDiameterM.min,
      SPEC_LIMITS.rotorDiameterM.max,
    ),
    rpm: clampInt(
      input.rpm ?? DEFAULT_SPEC.rpm,
      SPEC_LIMITS.rpm.min,
      SPEC_LIMITS.rpm.max,
    ),
  }
}

export function expectedRotorBlades(spec: TurbineSpec): number {
  return (
    spec.compressorStages * spec.bladesPerStage +
    spec.turbineStages * spec.bladesPerStage
  )
}
