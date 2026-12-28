import type { AbLane, RoiInputs, RoiResult, RoiPreset } from "../domain/types"
import { defaultRoi, retailRoi } from "../domain/seed"

export function presetInputs(preset: RoiPreset, current: RoiInputs): RoiInputs {
  switch (preset) {
    case "production":
      return { ...defaultRoi }
    case "retail":
      return { ...retailRoi }
    case "custom":
      return { ...current, preset: "custom" }
    default: {
      const exhaustive: never = preset
      return exhaustive
    }
  }
}

export function computeRoi(inputs: RoiInputs): RoiResult {
  const fotSavingsYearRub = (inputs.staffBefore - inputs.staffAfter) * inputs.avgSalaryRub * 12
  const hoursSavedMonth = Number(
    ((inputs.invoicesPerMonth * (6 - 10 / 60)) / 60).toFixed(1),
  )
  const workingCapitalReleasedRub = Math.round(
    (inputs.arTurnoverRub * (inputs.dsoBefore - inputs.dsoAfter)) / 365,
  )
  const overnightIncomeYearRub = Math.round(inputs.avgFreeCashRub * inputs.overnightRate)
  const opexYearRub = inputs.monthlyLlmCostRub * 12
  const totalEffect12mRub =
    fotSavingsYearRub + workingCapitalReleasedRub + overnightIncomeYearRub - opexYearRub
  const monthlyBenefit =
    fotSavingsYearRub / 12 + overnightIncomeYearRub / 12 + workingCapitalReleasedRub / 12 - inputs.monthlyLlmCostRub
  const paybackMonths =
    monthlyBenefit <= 0 ? 99 : Number((inputs.implementationCostRub / monthlyBenefit).toFixed(1))
  const invested = inputs.implementationCostRub + opexYearRub
  const roiPct = invested <= 0 ? 0 : Number((((totalEffect12mRub - inputs.implementationCostRub) / invested) * 100).toFixed(1))

  return {
    fotSavingsYearRub,
    hoursSavedMonth,
    workingCapitalReleasedRub,
    overnightIncomeYearRub,
    opexYearRub,
    totalEffect12mRub,
    paybackMonths,
    roiPct,
    waterfall: [
      { name: "Экономия ФОТ", value: fotSavingsYearRub },
      { name: "Оборотный капитал", value: workingCapitalReleasedRub },
      { name: "Овернайт", value: overnightIncomeYearRub },
      { name: "Эксплуатация LLM", value: -opexYearRub },
      { name: "Внедрение", value: -inputs.implementationCostRub },
    ],
  }
}

export function abLanes(inputs: RoiInputs): { pilot: AbLane; control: AbLane } {
  return {
    pilot: {
      name: "Пилотный контур",
      handleSeconds: 10,
      forecastAccuracyPct: 98,
      dsoDays: inputs.dsoAfter,
    },
    control: {
      name: "Контрольная группа",
      handleSeconds: 360,
      forecastAccuracyPct: 86,
      dsoDays: inputs.dsoBefore,
    },
  }
}

export function exportRoiMarkdown(inputs: RoiInputs, result: RoiResult): string {
  const lanes = abLanes(inputs)
  return [
    `# Сводный отчёт гибридного казначейства`,
    ``,
    `Штат: ${inputs.staffBefore} → ${inputs.staffAfter}`,
    `Счетов в месяц: ${inputs.invoicesPerMonth}`,
    `Экономия ФОТ: ${result.fotSavingsYearRub} руб./год`,
    `Высвобожденные часы: ${result.hoursSavedMonth} ч/мес`,
    `Оборотный капитал от снижения DSO: ${result.workingCapitalReleasedRub} руб.`,
    `Доход овернайт: ${result.overnightIncomeYearRub} руб./год`,
    `Совокупный эффект 12 мес: ${result.totalEffect12mRub} руб.`,
    `Payback: ${result.paybackMonths} мес`,
    `ROI: ${result.roiPct}%`,
    ``,
    `## A/B-контроль`,
    `${lanes.pilot.name}: ${lanes.pilot.handleSeconds} с, точность ${lanes.pilot.forecastAccuracyPct}%, DSO ${lanes.pilot.dsoDays}`,
    `${lanes.control.name}: ${lanes.control.handleSeconds} с, точность ${lanes.control.forecastAccuracyPct}%, DSO ${lanes.control.dsoDays}`,
  ].join("\n")
}

export function exportRoiJson(inputs: RoiInputs, result: RoiResult): string {
  return JSON.stringify({ inputs, result, ab: abLanes(inputs) }, null, 2)
}

export function exportRoiHtml(inputs: RoiInputs, result: RoiResult): string {
  const md = exportRoiMarkdown(inputs, result)
    .split("\n")
    .map((line) => `<p>${line.replace(/^#+\s*/, "")}</p>`)
    .join("")
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Отчёт казначейства</title></head><body>${md}</body></html>`
}
