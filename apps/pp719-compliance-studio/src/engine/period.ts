import type { SubmissionPeriod } from "@/data/types"

export type RequirementYears = {
  years: number[]
  rule: string
  postContrast: string
}

export function requirementYears(period: SubmissionPeriod): RequirementYears {
  if (period.quarter === 4) {
    return {
      years: [period.year, period.year + 1],
      rule: "Правила реестра, п. 4: для заявок IV квартала, если изменения требований вступают в силу с 1 января следующего года, записи формируются по требованиям и текущего, и следующего календарного года.",
      postContrast:
        "Формулировка поста о «годе рассмотрения в Минпромторге» в п. 4 дословно не найдена. Официальная привязка — квартал подачи заявки.",
    }
  }
  return {
    years: [period.year],
    rule: "Правила реестра, п. 4: для заявок I–III кварталов реестровые записи формируются по требованиям календарного года подачи заявки.",
    postContrast:
      "Формулировка поста о «годе рассмотрения в Минпромторге» в п. 4 дословно не найдена. Официальная привязка — квартал подачи заявки.",
  }
}

export function parsePercent(label: string | null): number | null {
  if (!label) return null
  const match = label.match(/(\d+)/)
  return match ? Number(match[1]) : null
}

export function parsePointsLabel(label: string): number | null {
  const match = label.match(/(\d+)/)
  return match ? Number(match[1]) : null
}

export function pickDatedThreshold(
  thresholds: Record<string, string>,
  year: number,
  month = 1,
  day = 1,
): { key: string; label: string } | null {
  const target = year * 10000 + month * 100 + day
  const dated = Object.entries(thresholds)
    .map(([key, label]) => {
      const match = key.match(/^from_(\d{4})-(\d{2})-(\d{2})$/)
      if (!match) return null
      const stamp = Number(match[1]) * 10000 + Number(match[2]) * 100 + Number(match[3])
      return { key, label, stamp }
    })
    .filter((row): row is { key: string; label: string; stamp: number } => row !== null)
    .sort((a, b) => a.stamp - b.stamp)

  let chosen: { key: string; label: string } | null = null
  for (const row of dated) {
    if (row.stamp <= target) chosen = { key: row.key, label: row.label }
  }
  return chosen
}
