import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { RoiInputs, RoiResult, TreasurySession } from "../domain/types"
import { abLanes, exportRoiHtml, exportRoiJson, exportRoiMarkdown } from "../engine/roi"
import { formatMln, formatNum, formatPct } from "../lib/format"
import type { SessionAction } from "../state/session"
import { RoiWaterfall } from "./charts"

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export function RoiModule({
  session,
  result,
  dispatch,
}: {
  session: TreasurySession
  result: RoiResult
  dispatch: (action: SessionAction) => void
}) {
  const inputs = session.roi
  const lanes = abLanes(inputs)
  const set = (patch: Partial<RoiInputs>) => dispatch({ type: "set_roi", patch })

  return (
    <div className="space-y-4" data-testid="module-roi">
      <div className="flex flex-wrap gap-2">
        <Button data-testid="preset-production" onClick={() => dispatch({ type: "set_preset", preset: "production" })}>
          Средний производственный холдинг
        </Button>
        <Button variant="outline" data-testid="preset-retail" onClick={() => dispatch({ type: "set_preset", preset: "retail" })}>
          Федеральный ритейл-холдинг
        </Button>
        <Button variant="outline" data-testid="preset-custom" onClick={() => dispatch({ type: "set_preset", preset: "custom" })}>
          Свой расчёт
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Параметры модели</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <Field label="Штат до" value={inputs.staffBefore} onChange={(staffBefore) => set({ staffBefore })} />
            <Field label="Штат после" value={inputs.staffAfter} onChange={(staffAfter) => set({ staffAfter })} />
            <Field label="Счетов в месяц" value={inputs.invoicesPerMonth} onChange={(invoicesPerMonth) => set({ invoicesPerMonth })} />
            <Field label="Оборот ДЗ, ₽" value={inputs.arTurnoverRub} onChange={(arTurnoverRub) => set({ arTurnoverRub })} />
            <Field label="DSO до, дни" value={inputs.dsoBefore} onChange={(dsoBefore) => set({ dsoBefore })} />
            <Field label="DSO после, дни" value={inputs.dsoAfter} onChange={(dsoAfter) => set({ dsoAfter })} />
            <Field
              label="Ставка овернайт, %"
              value={Number((inputs.overnightRate * 100).toFixed(2))}
              onChange={(value) => set({ overnightRate: value / 100 })}
            />
            <Field label="Внедрение, ₽" value={inputs.implementationCostRub} onChange={(implementationCostRub) => set({ implementationCostRub })} />
            <Field label="Эксплуатация LLM, ₽/мес" value={inputs.monthlyLlmCostRub} onChange={(monthlyLlmCostRub) => set({ monthlyLlmCostRub })} />
            <Field label="Средняя зарплата, ₽" value={inputs.avgSalaryRub} onChange={(avgSalaryRub) => set({ avgSalaryRub })} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Эффект за 12 месяцев</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Metric label="Экономия ФОТ" value={formatMln(result.fotSavingsYearRub)} />
            <Metric label="Высвобожденные часы" value={`${formatNum(result.hoursSavedMonth, 1)} ч/мес`} />
            <Metric label="Оборотный капитал от DSO" value={formatMln(result.workingCapitalReleasedRub)} />
            <Metric label="Доход овернайт" value={formatMln(result.overnightIncomeYearRub)} />
            <Metric label="Совокупный эффект" value={formatMln(result.totalEffect12mRub)} />
            <Metric label="Payback" value={`${formatNum(result.paybackMonths, 1)} мес`} />
            <Metric label="ROI" value={formatPct(result.roiPct)} />
            <RoiWaterfall result={result} />
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>A/B-контроль пилота</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 text-sm" data-testid="ab-panel">
          <div className="rounded-md border p-3">
            <div className="font-medium">{lanes.pilot.name}</div>
            <div>Время обработки: {lanes.pilot.handleSeconds} сек</div>
            <div>Точность прогноза: {lanes.pilot.forecastAccuracyPct}%</div>
            <div>DSO: {lanes.pilot.dsoDays} дн.</div>
          </div>
          <div className="rounded-md border p-3">
            <div className="font-medium">{lanes.control.name}</div>
            <div>Время обработки: {lanes.control.handleSeconds} сек</div>
            <div>Точность прогноза: {lanes.control.forecastAccuracyPct}%</div>
            <div>DSO: {lanes.control.dsoDays} дн.</div>
          </div>
        </CardContent>
      </Card>
      <div className="flex flex-wrap gap-2">
        <Button
          data-testid="export-md"
          variant="outline"
          onClick={() => download("treasury-report.md", exportRoiMarkdown(inputs, result), "text/markdown")}
        >
          Экспорт Markdown
        </Button>
        <Button
          data-testid="export-json"
          variant="outline"
          onClick={() => download("treasury-report.json", exportRoiJson(inputs, result), "application/json")}
        >
          Экспорт JSON
        </Button>
        <Button
          data-testid="export-html"
          variant="outline"
          onClick={() => download("treasury-report.html", exportRoiHtml(inputs, result), "text/html")}
        >
          Печатный HTML
        </Button>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="space-y-1 text-sm">
      <Label>{label}</Label>
      <Input type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-money font-medium">{value}</span>
    </div>
  )
}
