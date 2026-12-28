import type { ReadinessVerdict, RouteVerdict, ScoreResult, ThresholdHit } from "@/data/types"

export type ReportInput = {
  enterprise: string
  product: string
  okpd2: string
  route: RouteVerdict | null
  score: ScoreResult | null
  threshold: ThresholdHit | null
  gispPercent: number
  verdict: ReadinessVerdict
  sources: string[]
}

export function buildMarkdownReport(input: ReportInput): string {
  const lines = [
    `# Отчёт о готовности: ${input.enterprise}`,
    "",
    `Продукция: ${input.product}`,
    `ОКПД2: ${input.okpd2}`,
    `Маршрут: ${input.route?.routeLabel ?? "не определён"}`,
    `Критерий: ${input.route ? `«${input.route.criterion}»` : "не определён"}`,
    `Баллы: ${input.score ? `${input.score.earned} из ${input.score.maxPossible}` : "не считались"}`,
    `Порог: ${formatThreshold(input.threshold)}`,
    `Полнота карточки ГИСП: ${input.gispPercent}%`,
    `Вердикт: ${input.verdict.title}`,
    "",
    "## Блокеры",
    ...(input.verdict.blockers.length ? input.verdict.blockers.map((item) => `- ${item}`) : ["- нет"]),
    "",
    "## План действий",
    ...input.verdict.actions.map((item) => `- ${item.title}. Срок: ${item.timeline}`),
    "",
    "## Оговорки",
    ...input.verdict.notes.map((item) => `- ${item}`),
    "",
    "## Источники",
    ...input.sources.map((item) => `- ${item}`),
    "",
  ]
  return lines.join("\n")
}

export function buildJsonReport(input: ReportInput): string {
  return JSON.stringify(input, null, 2)
}

export function buildPrintHtml(input: ReportInput): string {
  const markdown = buildMarkdownReport(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <title>Отчёт ${escapeHtml(input.enterprise)}</title>
  <style>
    body { font-family: "Times New Roman", serif; margin: 24px; color: #111; }
    pre { white-space: pre-wrap; font-family: inherit; font-size: 14px; }
  </style>
</head>
<body>
  <pre>${markdown}</pre>
</body>
</html>`
}

function formatThreshold(threshold: ThresholdHit | null): string {
  if (!threshold) return "не применялся"
  switch (threshold.status) {
    case "found":
      return `${threshold.label} (${threshold.source})`
    case "missing_in_source":
      return threshold.caveat
    case "not_applicable":
      return threshold.reason
    default: {
      const exhaustive: never = threshold
      return exhaustive
    }
  }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}
