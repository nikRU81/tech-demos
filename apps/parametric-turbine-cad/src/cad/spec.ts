import type { AssemblyModel, TurbineSpec } from './types'

export function formatSpecJson(spec: TurbineSpec): string {
  return JSON.stringify(
    {
      изделие: 'ГТУ-42 «Альтаир»',
      мощность_МВт: 42,
      параметры: {
        ступени_компрессора: spec.compressorStages,
        лопатки_на_ступень: spec.bladesPerStage,
        ступени_турбины: spec.turbineStages,
        диаметр_ротора_м: Number(spec.rotorDiameterM.toFixed(3)),
        обороты_об_мин: spec.rpm,
      },
    },
    null,
    2,
  )
}

export function formatSpecCode(model: AssemblyModel): string {
  const { spec, totals } = model
  return `// ГТУ-42 «Альтаир» · сборка как код
export const spec = {
  compressorStages: ${spec.compressorStages},
  bladesPerStage: ${spec.bladesPerStage},
  turbineStages: ${spec.turbineStages},
  rotorDiameterM: ${spec.rotorDiameterM.toFixed(3)},
  rpm: ${spec.rpm},
} as const

export const bom = {
  solids: ${totals.solidCount},
  parts: ${totals.partCount},
  rotorBlades: ${totals.rotorBladeCount},
  massKg: ${totals.massKg.toFixed(1)},
} as const
`
}
