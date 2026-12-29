import type { Account360 } from "./account360"
import { buildAccount360 } from "./account360"
import type { Catalog } from "./schemas"
import { createIntelIndex, searchIntelBm25, type RankedIntel, type SearchEngineName } from "./retrieval"
import { buildMeetingBrief, type MeetingBrief } from "./brief"
import type { LLMProvider } from "./llm"
import { offlineLLM } from "./llm"

export type AgentPhase =
  | "idle"
  | "planning"
  | "running_tools"
  | "observing"
  | "deciding"
  | "awaiting_hitl"
  | "applied"
  | "rejected"

export type AgentStepKind = "plan" | "tool" | "observation" | "decision" | "hitl"

export type AgentStep = {
  id: string
  kind: AgentStepKind
  title: string
  detail: string
  citations: string[]
}

export type RankedAction = {
  id: string
  title: string
  rationale: string
  expectedValueRub: number
  citations: string[]
  status: "proposed" | "approved" | "rejected"
}

export type AgentRun = {
  id: string
  accountId: string
  phase: AgentPhase
  searchEngine: SearchEngineName
  steps: AgentStep[]
  actions: RankedAction[]
  brief: MeetingBrief | null
  view: Account360
}

function step(id: string, kind: AgentStepKind, title: string, detail: string, citations: string[] = []): AgentStep {
  return { id, kind, title, detail, citations }
}

export function runAccountAgent(
  catalog: Catalog,
  accountId: string,
  options?: {
    searchEngine?: SearchEngineName
    intelHits?: RankedIntel[]
    llm?: LLMProvider
  },
): AgentRun {
  const llm = options?.llm ?? offlineLLM
  const searchEngine = options?.searchEngine ?? "bm25"
  const view = buildAccount360(catalog, accountId)
  const meeting = catalog.meetings.find((item) => item.accountId === accountId && item.status === "planned")
  const index = createIntelIndex(catalog.intel.filter((event) => event.accountId === accountId))
  const query = `${view.account.name} инвестиц насос сервис закуп`
  const intelHits = options?.intelHits ?? searchIntelBm25(index, query, accountId)

  const steps: AgentStep[] = []
  steps.push(
    step(
      "plan-1",
      "plan",
      "План разбора клиента",
      `Собрать 360° по ${view.account.name}, проверить кросс-селл, отток, цену и внешние сигналы, затем ранжировать действия.`,
    ),
  )
  steps.push(
    step(
      "tool-360",
      "tool",
      "Инструмент: клиент 360°",
      `Выручка 24м ${Math.round(view.revenue24mRub).toLocaleString("ru-RU")} ₽, маржа ${Math.round(view.margin24mRub).toLocaleString("ru-RU")} ₽, здоровье ${view.healthScore}.`,
      [`account:${view.account.id}`],
    ),
  )
  steps.push(
    step(
      "tool-xsell",
      "tool",
      "Инструмент: кросс-селл",
      view.crossSell.length === 0
        ? "Правила ассоциаций не дали устойчивых кандидатов."
        : view.crossSell.map((hit) => `${hit.productName} lift ${hit.lift.toFixed(2)}`).join("; "),
      view.crossSell.map((hit) => `xsell-${hit.productId}`),
    ),
  )
  steps.push(
    step(
      "tool-churn",
      "tool",
      "Инструмент: отток и потеря объёма",
      view.churn.length === 0 ? "Падения объёма выше порога нет." : view.churn.map((signal) => signal.reason).join(" "),
      view.churn.map((signal) => `churn-${signal.kind}`),
    ),
  )
  steps.push(
    step(
      "tool-intel",
      "tool",
      `Инструмент: поиск сигналов (${searchEngine === "hybrid-embeddings" ? "BM25 + эмбеддинги" : "BM25"})`,
      intelHits.slice(0, 3).map((hit) => hit.title).join("; ") || "Сигналы не найдены.",
      intelHits.slice(0, 3).map((hit) => hit.id),
    ),
  )
  steps.push(
    step(
      "obs-1",
      "observation",
      "Наблюдение",
      [
        view.churn[0]?.reason ?? "Отток не подтверждён.",
        view.crossSell[0]?.reason ?? "Кросс-селл пуст.",
        intelHits[0] ? `Сильный сигнал: ${intelHits[0].title}.` : "Внешний сигнал слабый.",
        llm.enabled ? `Модель ${llm.name} доступна.` : "Текст собирается шаблоном по фактам, внешняя модель выключена.",
      ].join(" "),
    ),
  )

  const actions: RankedAction[] = []
  const winBack = view.churn.find((signal) => signal.flagWinBack)
  if (winBack) {
    actions.push({
      id: "act-winback",
      title: "Вернуть потерянный объём",
      rationale: winBack.reason,
      expectedValueRub: Math.round(winBack.lostMarginRub * 0.55),
      citations: [`churn-${winBack.kind}`],
      status: "proposed",
    })
  }
  for (const hit of view.crossSell.slice(0, 2)) {
    actions.push({
      id: `act-xsell-${hit.productId}`,
      title: `Предложить ${hit.productName}`,
      rationale: hit.reason,
      expectedValueRub: hit.expectedMarginRub,
      citations: [`xsell-${hit.productId}`],
      status: "proposed",
    })
  }
  const cheap = view.prices.find((price) => price.vsPeer < -0.04)
  if (cheap) {
    actions.push({
      id: `act-price-${cheap.productId}`,
      title: `Пересмотреть цену ${cheap.productName}`,
      rationale: `ASP ниже медианы отрасли на ${Math.abs(cheap.vsPeer * 100).toFixed(1)}%.`,
      expectedValueRub: Math.round(Math.abs(cheap.vsPeer) * cheap.accountAspRub * 12),
      citations: [`price-${cheap.productId}`],
      status: "proposed",
    })
  }
  if (intelHits[0]) {
    actions.push({
      id: "act-intel",
      title: "Включить внешний сигнал в питч",
      rationale: intelHits[0].title,
      expectedValueRub: Math.round(view.margin24mRub * 0.03),
      citations: [intelHits[0].id],
      status: "proposed",
    })
  }
  actions.sort((a, b) => b.expectedValueRub - a.expectedValueRub)

  steps.push(
    step(
      "dec-1",
      "decision",
      "Решение агента",
      actions.length === 0
        ? "Срочных действий нет."
        : actions.map((action, index) => `${index + 1}. ${action.title} · ${action.expectedValueRub.toLocaleString("ru-RU")} ₽`).join(" "),
      actions.flatMap((action) => action.citations),
    ),
  )
  steps.push(
    step(
      "hitl-1",
      "hitl",
      "Шлюз менеджера",
      "Рекомендации ждут утверждения или отклонения. План клиента меняется только после решения человека.",
    ),
  )

  const brief = meeting ? buildMeetingBrief(view, meeting, intelHits) : null

  return {
    id: `run-${accountId}`,
    accountId,
    phase: "awaiting_hitl",
    searchEngine,
    steps,
    actions,
    brief,
    view,
  }
}

export function applyHitl(run: AgentRun, actionId: string, decision: "approved" | "rejected"): AgentRun {
  if (run.phase !== "awaiting_hitl" && run.phase !== "applied") {
    throw new Error(`HITL is closed in phase ${run.phase}`)
  }
  const actions = run.actions.map((action) => (action.id === actionId ? { ...action, status: decision } : action))
  const pending = actions.some((action) => action.status === "proposed")
  const anyApproved = actions.some((action) => action.status === "approved")
  const phase: AgentPhase = pending ? "awaiting_hitl" : anyApproved ? "applied" : "rejected"
  return {
    ...run,
    actions,
    phase,
    steps: [
      ...run.steps,
      step(
        `hitl-${actionId}-${decision}`,
        "hitl",
        decision === "approved" ? "Менеджер утвердил действие" : "Менеджер отклонил действие",
        actionId,
      ),
    ],
  }
}
