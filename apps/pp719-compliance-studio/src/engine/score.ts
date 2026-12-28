import type { BomLine, CompiledGroup, OriginMark, ScoreResult, ScoredItem } from "@/data/types"

export function pointsForItem(item: ScoredItem, actYear: number): number | null {
  if (item.schedule) {
    return actYear < item.schedule.untilYearExclusive ? item.schedule.beforePoints : item.schedule.fromPoints
  }
  return item.points
}

export function bomFromGroup(group: CompiledGroup, actYear: number, origin: OriginMark = "rf_rrpp"): BomLine[] {
  return group.scoredItems
    .map((item) => {
      const points = pointsForItem(item, actYear)
      if (points === null || points <= 0) return null
      return {
        id: item.id,
        text: item.text,
        points,
        origin,
        costShare: 0,
      } satisfies BomLine
    })
    .filter((line): line is BomLine => line !== null)
}

export function scoreBom(lines: BomLine[]): ScoreResult {
  let rfPoints = 0
  let importedPoints = 0
  let maxPossible = 0
  for (const line of lines) {
    maxPossible += line.points
    if (line.origin === "rf_rrpp") rfPoints += line.points
    else importedPoints += line.points
  }
  return {
    earned: rfPoints,
    maxPossible,
    importedPoints,
    rfPoints,
  }
}

export function toggleOrigin(lines: BomLine[], id: string, origin: OriginMark): BomLine[] {
  return lines.map((line) => (line.id === id ? { ...line, origin } : line))
}

export function evaluatePointsAgainstThreshold(input: {
  earned: number
  maxPossible: number
  thresholdValue: number
  unit: "points" | "percent_of_max"
}): { pass: boolean; margin: number; required: number } {
  const required =
    input.unit === "percent_of_max"
      ? (input.maxPossible * input.thresholdValue) / 100
      : input.thresholdValue
  const margin = input.earned - required
  return { pass: margin >= 0, margin, required }
}

export type St1Check = {
  hsHeadingChanged: boolean
  foreignSharePercent: number
  listAdValoremLimit: number | null
  cisOriginMaterials: boolean
}

export function evaluateSt1(check: St1Check): { pass: boolean; reasons: string[] } {
  const reasons: string[] = []
  if (check.hsHeadingChanged) {
    reasons.push(
      "Основное условие п. 2.4 Соглашения 2009 года выполнено: изменена товарная позиция ТН ВЭД на уровне хотя бы одного из первых четырёх знаков.",
    )
  } else {
    reasons.push(
      "Смена товарной позиции на уровне первых четырёх знаков не подтверждена. Для товаров Перечня могут действовать операции и/или адвалорная доля.",
    )
  }
  if (check.listAdValoremLimit !== null) {
    if (check.foreignSharePercent <= check.listAdValoremLimit) {
      reasons.push(
        `Адвалорная доля иностранных материалов ${check.foreignSharePercent}% не превышает предел позиции Перечня ${check.listAdValoremLimit}%. Универсального правила «не более 50%» в п. 2.4 нет.`,
      )
    } else {
      reasons.push(
        `Адвалорная доля иностранных материалов ${check.foreignSharePercent}% превышает введённый предел позиции Перечня ${check.listAdValoremLimit}%.`,
      )
    }
  } else {
    reasons.push(
      "Предел адвалорной доли не задан. Правило адвалорной доли применяется, только если оно включено в Перечень приложения 1 к Соглашению.",
    )
  }
  if (check.cisOriginMaterials) {
    reasons.push(
      "Материалы происхождения государств — участников Соглашения рассматриваются как происходящие из страны окончательного производства (п. 2.5).",
    )
  }
  const adValoremOk =
    check.listAdValoremLimit === null ? true : check.foreignSharePercent <= check.listAdValoremLimit
  return {
    pass: check.hsHeadingChanged && adValoremOk,
    reasons,
  }
}
