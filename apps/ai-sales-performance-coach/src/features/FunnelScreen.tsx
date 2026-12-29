import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { detectAnomalies } from "@/engine/anomaly"
import { computeFunnel } from "@/engine/funnel"
import { STAGE_LABEL, type Anomaly, type Workspace } from "@/engine/types"
import { formatMln, formatPct } from "@/lib/format"
import { DealsTable, toDealRows } from "./DealsTable"

export function FunnelScreen({
  workspace,
  onOpenSeller,
}: {
  workspace: Workspace
  onOpenSeller: (sellerId: string) => void
}) {
  const funnel = computeFunnel(workspace)
  const anomalies = detectAnomalies(workspace)
  const sellers = new Map(workspace.sellers.map((seller) => [seller.id, seller.name]))
  const flaggedIds = new Set(anomalies.flatMap((item) => item.opportunityIds))
  const flagged = workspace.opportunities.filter((opp) => flaggedIds.has(opp.id)).slice(0, 18)

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Win rate" value={formatPct(funnel.winRate)} />
        <Kpi label="Покрытие плана" value={`${funnel.coverage.toFixed(2)}×`} />
        <Kpi label="Открытая воронка" value={formatMln(funnel.pipelineRub)} />
        <Kpi label="Средний чек" value={formatMln(funnel.avgDealRub)} />
        <Kpi label="Факт года" value={formatMln(funnel.actualRub)} />
        <Kpi label="Прогноз" value={formatMln(funnel.forecastRub)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>Конверсия стадий</CardTitle>
            <CardDescription>Доля сделок, которые дошли до следующей стадии</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnel.stages.map((stage) => ({ name: STAGE_LABEL[stage.stage], conversion: Math.round(stage.conversion * 100), days: Math.round(stage.medianDays) }))}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="conversion" name="Конверсия, %" fill="oklch(0.45 0.08 250)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Win rate по неделям</CardTitle>
            <CardDescription>Сезонный ряд для флагов z-score</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={funnel.weekly
                .filter((point) => point.wins + point.losses >= 8)
                .map((point) => ({
                  week: point.weekStart.slice(5),
                  win: Math.round(point.winRate * 100),
                }))}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="week" hide />
                <YAxis domain={[0, 80]} />
                <Tooltip />
                <Line type="monotone" dataKey="win" name="Win rate, %" stroke="oklch(0.55 0.16 25)" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Флаги аномалий</CardTitle>
          <CardDescription>Сезонный z-score, IQR, застрявшие сделки, пропуск стадии, рост скидки</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {anomalies.map((anomaly) => (
            <AnomalyRow key={anomaly.id} anomaly={anomaly} onOpenSeller={onOpenSeller} />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Сделки под флагами</CardTitle>
          <CardDescription>Записи CRM, на которые ссылается разбор</CardDescription>
        </CardHeader>
        <CardContent>
          <DealsTable rows={toDealRows(flagged, (id) => sellers.get(id) ?? id)} />
        </CardContent>
      </Card>
    </div>
  )
}

function AnomalyRow({
  anomaly,
  onOpenSeller,
}: {
  anomaly: Anomaly
  onOpenSeller: (sellerId: string) => void
}) {
  const seller = anomaly.bySeller[0]
  return (
    <div className="rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={anomaly.severity === "high" ? "destructive" : "secondary"}>{severityLabel(anomaly.severity)}</Badge>
        <span className="font-medium">{anomaly.title}</span>
      </div>
      <p className="mt-1 text-muted-foreground">{anomaly.detail}</p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        {anomaly.bySeller.slice(0, 3).map((item) => (
          <button
            key={item.key}
            type="button"
            className="rounded-full bg-muted px-2 py-1"
            onClick={() => onOpenSeller(item.key)}
          >
            {item.label} · {Math.round(item.share * 100)}%
          </button>
        ))}
        {anomaly.bySegment.slice(0, 2).map((item) => (
          <span key={item.key} className="rounded-full bg-muted px-2 py-1">
            {item.label}
          </span>
        ))}
      </div>
      {seller ? <p className="mt-2 text-xs text-muted-foreground">Источники: {anomaly.opportunityIds.slice(0, 4).join(", ")}</p> : null}
    </div>
  )
}

function severityLabel(severity: Anomaly["severity"]): string {
  switch (severity) {
    case "high":
      return "высокий"
    case "medium":
      return "средний"
    case "low":
      return "низкий"
    default: {
      const exhaustive: never = severity
      return exhaustive
    }
  }
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-card p-3 ring-1 ring-foreground/10">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="tabular-money text-lg font-medium">{value}</div>
    </div>
  )
}
