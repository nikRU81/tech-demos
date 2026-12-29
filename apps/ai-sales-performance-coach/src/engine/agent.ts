import { detectAnomalies, drillDown } from "./anomaly"
import { buildDigest } from "./digest"
import { computeFunnel } from "./funnel"
import type { AgentRun, AgentStep, Recommendation, Workspace } from "./types"

function step(id: string, kind: AgentStep["kind"], title: string, detail: string, citations: string[] = []): AgentStep {
  return { id, kind, title, detail, citations }
}

export function runPerformanceAgent(workspace: Workspace): AgentRun {
  const steps: AgentStep[] = []
  steps.push(
    step(
      "plan-1",
      "plan",
      "План недельного разбора",
      "Считать воронку на дату среза, найти аномалии, разобрать вклад продавцов и сегментов, собрать действия для руководителя.",
    ),
  )

  const funnel = computeFunnel(workspace)
  steps.push(
    step(
      "tool-funnel",
      "tool",
      "Инструмент computeFunnel",
      `Сделок ${funnel.opportunityCount}, открыто ${funnel.openCount}, win rate ${(funnel.winRate * 100).toFixed(1)}%, покрытие ${funnel.coverage.toFixed(2)}×.`,
    ),
  )
  steps.push(
    step(
      "obs-funnel",
      "observation",
      "Наблюдение по воронке",
      `Факт ${Math.round(funnel.actualRub / 1_000_000)} млн ₽, прогноз ${Math.round(funnel.forecastRub / 1_000_000)} млн ₽, средний чек ${Math.round(funnel.avgDealRub / 1_000_000)} млн ₽.`,
    ),
  )

  const anomalies = detectAnomalies(workspace)
  steps.push(
    step(
      "tool-anomaly",
      "tool",
      "Инструмент detectAnomalies",
      `Найдено флагов: ${anomalies.length}. Методы: сезонный z-score, IQR, возраст стадии, пропуск стадии, рост скидки.`,
      anomalies.flatMap((item) => item.opportunityIds.slice(0, 2)),
    ),
  )
  for (const anomaly of anomalies.slice(0, 4)) {
    const drilled = drillDown(workspace, anomaly)
    steps.push(
      step(
        `obs-${anomaly.id}`,
        "observation",
        anomaly.title,
        `${anomaly.detail} Главный продавец: ${drilled.sellers[0]?.label ?? "нет данных"}. Сегмент: ${drilled.segments[0]?.label ?? "нет данных"}.`,
        anomaly.opportunityIds.slice(0, 4),
      ),
    )
  }

  const digest = buildDigest(workspace)
  steps.push(
    step(
      "tool-digest",
      "tool",
      "Инструмент buildDigest",
      digest.headline,
      digest.actions.flatMap((action) => action.citations.slice(0, 2)),
    ),
  )

  const recommendations: Recommendation[] = digest.actions.map((action) => ({
    id: action.id,
    title: action.title,
    rationale: action.rationale,
    citations: action.citations,
    status: "pending",
  }))
  steps.push(
    step(
      "decision-1",
      "decision",
      "Решение агента",
      recommendations.map((item, index) => `${index + 1}. ${item.title}`).join(" "),
      recommendations.flatMap((item) => item.citations.slice(0, 1)),
    ),
  )
  steps.push(
    step(
      "gate-1",
      "gate",
      "Шлюз руководителя",
      "Рекомендации ждут утверждения. Без решения действие не попадает в принятый список недели.",
    ),
  )

  return {
    id: `run-${workspace.asOf}`,
    status: "awaiting_approval",
    steps,
    recommendations,
    digest,
  }
}

export function decideRecommendation(
  run: AgentRun,
  recommendationId: string,
  decision: "approved" | "rejected",
): AgentRun {
  const recommendations = run.recommendations.map((item) =>
    item.id === recommendationId ? { ...item, status: decision } : item,
  )
  const pending = recommendations.some((item) => item.status === "pending")
  const approved = recommendations.filter((item) => item.status === "approved")
  const rejected = recommendations.filter((item) => item.status === "rejected")
  const status = pending ? "awaiting_approval" : approved.length > 0 ? "approved" : "rejected"
  const gateDetail =
    decision === "approved"
      ? `Руководитель утвердил действие ${recommendationId}. Принято ${approved.length}, отклонено ${rejected.length}.`
      : `Руководитель отклонил действие ${recommendationId}. Принято ${approved.length}, отклонено ${rejected.length}.`
  return {
    ...run,
    status,
    recommendations,
    steps: [
      ...run.steps,
      step(`gate-${recommendationId}-${decision}`, "gate", "Решение по рекомендации", gateDetail, [recommendationId]),
    ],
  }
}

export function decideAll(run: AgentRun, decision: "approved" | "rejected"): AgentRun {
  return run.recommendations.reduce((current, item) => {
    if (item.status !== "pending") return current
    return decideRecommendation(current, item.id, decision)
  }, run)
}
