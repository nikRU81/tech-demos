import { addDays, formatISO, parseISO, startOfWeek } from "date-fns"
import { detectAnomalies } from "./anomaly"
import { computeFunnel } from "./funnel"
import { disabledLLM, phraseWithFallback } from "./llm"
import type { Anomaly, Digest, DigestAction, LLMProvider, Workspace } from "./types"

function iso(date: Date): string {
  return formatISO(date, { representation: "date" })
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

function mln(value: number): string {
  return `${(value / 1_000_000).toFixed(1)} млн ₽`
}

function actionFromAnomaly(anomaly: Anomaly, index: number): DigestAction {
  const citations = anomaly.opportunityIds.slice(0, 4)
  const topSeller = anomaly.bySeller[0]
  switch (anomaly.kind) {
    case "stalled":
      return {
        id: `act-${anomaly.id}`,
        priority: 1,
        title: "Разобрать застрявшие сделки на планёрке",
        rationale: `${anomaly.title}. Основной вклад: ${topSeller?.label ?? "несколько продавцов"}.`,
        citations,
        ownerHint: topSeller?.label ?? "Руководитель группы",
      }
    case "discount_growth":
      return {
        id: `act-${anomaly.id}`,
        priority: 1,
        title: "Вернуть скидку в коридор прайса",
        rationale: anomaly.detail,
        citations,
        ownerHint: "Коммерческий директор",
      }
    case "stage_skip":
      return {
        id: `act-${anomaly.id}`,
        priority: 2,
        title: "Вернуть обязательную квалификацию до КП",
        rationale: anomaly.detail,
        citations,
        ownerHint: topSeller?.label ?? "Руководитель продаж",
      }
    case "seasonal_z":
    case "iqr":
      return {
        id: `act-${anomaly.id}`,
        priority: index < 2 ? 1 : 2,
        title: `Проверить ряд «${anomaly.metric}» за неделю ${anomaly.weekStart ?? ""}`.trim(),
        rationale: anomaly.detail,
        citations,
        ownerHint: topSeller?.label ?? "Аналитик продаж",
      }
    default: {
      const exhaustive: never = anomaly.kind
      throw new Error(`Неизвестный вид аномалии: ${exhaustive}`)
    }
  }
}

export function buildDigest(workspace: Workspace): Digest {
  const funnel = computeFunnel(workspace)
  const anomalies = detectAnomalies(workspace).slice(0, 6)
  const weekStartDate = startOfWeek(parseISO(workspace.asOf), { weekStartsOn: 1 })
  const weekStart = iso(weekStartDate)
  const weekEnd = iso(addDays(weekStartDate, 6))
  const last = funnel.weekly.at(-1)
  const prev = funnel.weekly.at(-2)
  const winDelta = last && prev ? last.winRate - prev.winRate : 0
  const actions = anomalies.slice(0, 5).map((anomaly, index) => actionFromAnomaly(anomaly, index))
  if (funnel.coverage < 2.2) {
    actions.push({
      id: "act-coverage",
      priority: 2,
      title: "Довести покрытие плана открытой воронкой",
      rationale: `Покрытие ${funnel.coverage.toFixed(2)}× при ориентире 2,5×.`,
      citations: workspace.opportunities.filter((opp) => opp.stage === "proposal").slice(0, 3).map((opp) => opp.id),
      ownerHint: "Руководитель продаж",
    })
  }
  const narrativeFallback = [
    `На ${workspace.asOf} открытая воронка ${mln(funnel.pipelineRub)}, покрытие плана ${funnel.coverage.toFixed(2)}×.`,
    `Win rate ${pct(funnel.winRate)}, средний чек ${mln(funnel.avgDealRub)}.`,
    `Факт года ${mln(funnel.actualRub)}, прогноз с открытыми сделками ${mln(funnel.forecastRub)}.`,
    anomalies[0] ? `Главный флаг: ${anomalies[0].title}.` : "Критических флагов нет.",
  ].join(" ")

  return {
    weekStart,
    weekEnd,
    headline: `Неделя ${weekStart}: ${anomalies.length} флагов по воронке`,
    kpis: [
      { label: "Win rate", value: pct(funnel.winRate), delta: `${winDelta >= 0 ? "+" : ""}${(winDelta * 100).toFixed(1)} п.п. к прошлой неделе` },
      { label: "Покрытие плана", value: `${funnel.coverage.toFixed(2)}×`, delta: `план ${mln(funnel.quotaRub)}` },
      { label: "Прогноз / факт", value: `${mln(funnel.forecastRub)} / ${mln(funnel.actualRub)}`, delta: `точность закрытия ${pct(funnel.forecastAccuracy)}` },
      { label: "Средний чек", value: mln(funnel.avgDealRub), delta: `${funnel.wonCount} выигранных сделок` },
    ],
    anomalies,
    actions: actions.sort((a, b) => a.priority - b.priority).slice(0, 5),
    narrative: narrativeFallback,
  }
}

export async function buildDigestNarrative(
  workspace: Workspace,
  provider: LLMProvider = disabledLLM,
): Promise<Digest> {
  const digest = buildDigest(workspace)
  const prompt = [
    digest.narrative,
    ...digest.anomalies.map((item) => `${item.title}. ${item.detail} Источники: ${item.opportunityIds.slice(0, 3).join(", ")}`),
  ].join("\n")
  const phrased = await phraseWithFallback(provider, prompt, digest.narrative)
  return { ...digest, narrative: phrased.text }
}
