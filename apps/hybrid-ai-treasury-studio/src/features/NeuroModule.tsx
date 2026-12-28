import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import type { CashForecast, TreasurySession } from "../domain/types"
import { formatMln, formatRub } from "../lib/format"
import { reasonLabel, statusLabel } from "../lib/labels"
import type { SessionAction } from "../state/session"
import { CashflowChart } from "./charts"

export function NeuroModule({
  session,
  forecast,
  dispatch,
}: {
  session: TreasurySession
  forecast: CashForecast
  dispatch: (action: SessionAction) => void
}) {
  const selected = session.invoices.find((item) => item.id === session.selectedInvoiceId) ?? session.invoices[0]
  const pipeline = session.lastPipeline
  const party = session.counterparties.find((item) => item.id === selected.counterpartyId)

  return (
    <div className="grid gap-4 xl:grid-cols-[320px_1fr]" data-testid="module-neuro">
      <Card>
        <CardHeader>
          <CardTitle>Входящие счета</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {session.invoices.map((invoice) => (
            <button
              key={invoice.id}
              type="button"
              data-testid={`invoice-${invoice.id}`}
              onClick={() => dispatch({ type: "select_invoice", invoiceId: invoice.id })}
              className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                invoice.id === selected.id ? "border-primary bg-muted" : "border-border"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{invoice.number}</span>
                <Badge variant="outline">{statusLabel(invoice.status)}</Badge>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {formatRub(invoice.amountRub)} · {invoice.cfoCode}
              </div>
            </button>
          ))}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Пайплайн нейроказначея · {selected.number}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {party?.name} · {reasonLabel(selected.escalationReason)} · confidence{" "}
              {(selected.confidence * 100).toFixed(0)}%
            </p>
            <Textarea
              data-testid="custom-invoice-text"
              value={session.customDocumentText}
              placeholder="Вставьте текст счёта или назначения платежа"
              onChange={(event) => dispatch({ type: "set_custom_text", text: event.target.value })}
            />
            <div className="flex flex-wrap gap-2">
              <Button data-testid="run-pipeline" onClick={() => dispatch({ type: "run_selected_pipeline" })}>
                Прогнать выбранный счёт
              </Button>
              <Button variant="outline" data-testid="run-custom-pipeline" onClick={() => dispatch({ type: "run_custom_pipeline" })}>
                Разобрать вставленный текст
              </Button>
            </div>
            {pipeline ? (
              <div className="grid gap-3 lg:grid-cols-3" data-testid="mask-diff">
                <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
                  {pipeline.sourceText}
                </pre>
                <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
                  {pipeline.mask.masked}
                </pre>
                <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
                  {pipeline.restoredRequest}
                </pre>
              </div>
            ) : null}
            {pipeline ? (
              <ol className="grid gap-2 text-sm md:grid-cols-4">
                <li className="rounded-md border p-2">1. Маскирование · {pipeline.mask.tokens.length} токенов</li>
                <li className="rounded-md border p-2">2. Поля · {(pipeline.confidence * 100).toFixed(0)}%</li>
                <li className="rounded-md border p-2">3. KYC {pipeline.kycScore} · лимит {formatRub(pipeline.remainingLimitRub)}</li>
                <li className="rounded-md border p-2">4. {statusLabel(pipeline.route)}</li>
              </ol>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Ручной разбор 6 мин, контур около 10 сек. Diff: исходный документ, обезличенный payload, восстановленная заявка.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Платёжный календарь и прогноз на 13 недель</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <CashflowChart forecast={forecast} />
            <div className="grid gap-2 text-sm md:grid-cols-4">
              <div>Минимум остатка: {formatMln(forecast.minClosingRub)}</div>
              <div>Кассовый разрыв: {forecast.firstGapWeek === null ? "нет" : `неделя ${forecast.firstGapWeek + 1}`}</div>
              <div>Свободная ликвидность: {formatMln(forecast.freeLiquidityRub)}</div>
              <div>Доход овернайт: {formatRub(forecast.overnightYieldRub)}</div>
            </div>
            <Button data-testid="place-overnight" onClick={() => dispatch({ type: "place_overnight" })}>
              Разместить свободный остаток в овернайт
            </Button>
            {session.placements.length > 0 ? (
              <p className="text-sm">
                Размещено {formatRub(session.placements.reduce((sum, item) => sum + item.amountRub, 0))}, начисленный
                доход {formatRub(session.placements.reduce((sum, item) => sum + item.yieldRub, 0))}.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
