import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { detectAnomalies } from "@/engine/anomaly"
import { computeFunnel } from "@/engine/funnel"
import { STAGE_LABEL, type Workspace } from "@/engine/types"
import { formatMln, formatPct } from "@/lib/format"
import { DealsTable, toDealRows } from "./DealsTable"

export function SellerScreen({
  workspace,
  sellerId,
  onSelectSeller,
}: {
  workspace: Workspace
  sellerId: string
  onSelectSeller: (id: string) => void
}) {
  const seller = workspace.sellers.find((item) => item.id === sellerId) ?? workspace.sellers[0]!
  const funnel = computeFunnel(workspace, { sellerId: seller.id })
  const anomalies = detectAnomalies(workspace, { sellerId: seller.id })
  const deals = workspace.opportunities.filter((opp) => opp.sellerId === seller.id)
  const sellers = new Map(workspace.sellers.map((item) => [item.id, item.name]))

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {workspace.sellers.map((item) => (
          <Button
            key={item.id}
            size="sm"
            variant={item.id === seller.id ? "default" : "outline"}
            onClick={() => onSelectSeller(item.id)}
          >
            {item.name}
          </Button>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{seller.name}</CardTitle>
          <CardDescription>
            {seller.team} · {seller.region} · план {formatMln(seller.quotaRub)}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-4">
          <Metric label="Win rate" value={formatPct(funnel.winRate)} />
          <Metric label="Покрытие" value={`${funnel.coverage.toFixed(2)}×`} />
          <Metric label="Открыто" value={String(funnel.openCount)} />
          <Metric label="Флаги" value={String(anomalies.length)} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Стадии продавца</CardTitle>
        </CardHeader>
        <CardContent className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnel.stages.map((stage) => ({ name: STAGE_LABEL[stage.stage], entered: stage.entered }))}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="entered" name="Вошли" fill="oklch(0.45 0.08 250)" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Сделки {seller.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <DealsTable rows={toDealRows(deals.slice(0, 40), (id) => sellers.get(id) ?? id)} />
        </CardContent>
      </Card>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-medium">{value}</div>
    </div>
  )
}
