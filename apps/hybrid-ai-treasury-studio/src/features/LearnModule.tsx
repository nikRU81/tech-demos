import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import type { SessionMetrics, TreasurySession } from "../domain/types"
import { isEscalated } from "../engine/hitl"
import { formatPct, formatRub } from "../lib/format"
import { reasonLabel, statusLabel } from "../lib/labels"
import type { SessionAction } from "../state/session"

export function LearnModule({
  session,
  metrics,
  dispatch,
}: {
  session: TreasurySession
  metrics: SessionMetrics
  dispatch: (action: SessionAction) => void
}) {
  const queue = session.invoices.filter(isEscalated)
  const selected = queue.find((item) => item.id === session.selectedInvoiceId) ?? queue[0]

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]" data-testid="module-learn">
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Очередь эскалаций</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {queue.length === 0 ? <p className="text-sm">Открытых эскалаций нет.</p> : null}
            {queue.map((invoice) => (
              <button
                key={invoice.id}
                type="button"
                data-testid={`escalation-${invoice.id}`}
                onClick={() => dispatch({ type: "select_invoice", invoiceId: invoice.id })}
                className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                  selected?.id === invoice.id ? "border-primary bg-muted" : "border-border"
                }`}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{invoice.number}</span>
                  <span>{statusLabel(invoice.status)}</span>
                </div>
                <div className="text-xs text-muted-foreground">{reasonLabel(invoice.escalationReason)}</div>
              </button>
            ))}
            {selected ? (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button data-testid="hitl-approve" onClick={() => dispatch({ type: "approve", invoiceId: selected.id })}>
                  Утвердить
                </Button>
                <Button data-testid="hitl-retrain" onClick={() => dispatch({ type: "retrain", invoiceId: selected.id })}>
                  Исправить и добавить правило в базу
                </Button>
                <Button variant="destructive" data-testid="hitl-reject" onClick={() => dispatch({ type: "reject", invoiceId: selected.id })}>
                  Отклонить
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Словарь правил и журнал аудита</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {session.rules.length === 0 ? <p>Правил пока нет. Контролёр добавляет их из очереди.</p> : null}
            {session.rules.map((rule) => (
              <div key={rule.id} className="rounded-md border p-2">
                <div className="font-medium">{rule.kind}</div>
                <div className="text-xs text-muted-foreground">{rule.action}</div>
              </div>
            ))}
            <ul className="space-y-1 text-xs text-muted-foreground" data-testid="audit-log">
              {session.audit.map((entry) => (
                <li key={entry.id}>
                  {entry.at}: {entry.message}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Guardrails</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <Label>Минимальный confidence для автооплаты: {formatPct(session.guardrails.minConfidence * 100, 0)}</Label>
            <Slider
              data-testid="slider-confidence"
              min={70}
              max={98}
              step={1}
              value={[Math.round(session.guardrails.minConfidence * 100)]}
              onValueChange={(value) =>
                dispatch({ type: "set_guardrails", guardrails: { minConfidence: (value[0] ?? 86) / 100 } })
              }
            />
          </div>
          <div>
            <Label>Лимит суммы без подписи: {formatRub(session.guardrails.unsignedLimitRub)}</Label>
            <Slider
              min={200000}
              max={5000000}
              step={50000}
              value={[session.guardrails.unsignedLimitRub]}
              onValueChange={(value) =>
                dispatch({ type: "set_guardrails", guardrails: { unsignedLimitRub: value[0] ?? 2_000_000 } })
              }
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant={session.guardrails.maskStrictness === "standard" ? "default" : "outline"}
              onClick={() => dispatch({ type: "set_guardrails", guardrails: { maskStrictness: "standard" } })}
            >
              Стандартное маскирование
            </Button>
            <Button
              data-testid="mask-strict"
              variant={session.guardrails.maskStrictness === "strict" ? "default" : "outline"}
              onClick={() => dispatch({ type: "set_guardrails", guardrails: { maskStrictness: "strict" } })}
            >
              Строгий контур
            </Button>
          </div>
          <div className="space-y-1 text-sm">
            <div>STP: {formatPct(metrics.stpPct)}</div>
            <div>Точность: {formatPct(metrics.accuracyPct)}</div>
            <div>Открытых эскалаций: {metrics.openEscalations}</div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
