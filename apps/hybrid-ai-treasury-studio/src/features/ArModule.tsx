import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { TreasurySession } from "../domain/types"
import { agingTotals, bucketOf, debtorBalance } from "../engine/ar"
import { formatRub } from "../lib/format"
import { bucketLabel } from "../lib/labels"
import type { SessionAction } from "../state/session"
import { AgingChart } from "./charts"

export function ArModule({
  session,
  dispatch,
}: {
  session: TreasurySession
  dispatch: (action: SessionAction) => void
}) {
  const totals = agingTotals(session.debtors)
  const debtor = session.debtors.find((item) => item.id === session.selectedDebtorId) ?? session.debtors[0]
  const payment = session.incomingPayments.find((item) => item.id === session.selectedPaymentId) ?? session.incomingPayments[0]

  return (
    <div className="space-y-4" data-testid="module-ar">
      <Card>
        <CardHeader>
          <CardTitle>Бакеты просрочки портфеля</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <AgingChart totals={totals} />
          <div className="grid grid-cols-2 gap-2 text-xs md:grid-cols-5" data-testid="aging-totals">
            {(Object.keys(totals) as Array<keyof typeof totals>).map((bucket) => (
              <div key={bucket} className="rounded-md border px-2 py-1">
                <div className="text-muted-foreground">{bucketLabel(bucket)}</div>
                <div className="tabular-money font-medium">{formatRub(totals[bucket])}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Портфель дилеров</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {session.debtors.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`debtor-${item.id}`}
                onClick={() => dispatch({ type: "select_debtor", debtorId: item.id })}
                className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                  item.id === debtor.id ? "border-primary bg-muted" : "border-border"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{item.name}</span>
                  <span className="tabular-money">{formatRub(debtorBalance(item))}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1 text-xs text-muted-foreground">
                  <span>скоринг {item.internalScore}</span>
                  <span>KYC {item.kycScore}</span>
                  <span>иски {item.lawsuits}</span>
                  {item.taxRisk ? <Badge variant="destructive">налоговый риск</Badge> : null}
                  {item.stopShipment ? <Badge variant="outline">стоп-отгрузка</Badge> : null}
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{debtor.name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Договор {debtor.contractNo} · ожидаемый сбор на неделе {debtor.expectedCollectionWeek + 1} · вероятность{" "}
              {(debtor.collectionRate * 100).toFixed(0)}%
            </p>
            <ul className="space-y-1 text-sm">
              {debtor.invoices.map((invoice) => (
                <li key={invoice.id} className="flex justify-between gap-2 border-b py-1">
                  <span>
                    {invoice.number} · {bucketLabel(bucketOf(invoice.daysOverdue))} · {invoice.daysOverdue} дн.
                  </span>
                  <span className="tabular-money">{formatRub(invoice.amountRub - invoice.paidRub)}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button data-testid="letter-reminder" onClick={() => dispatch({ type: "letter", kind: "reminder" })}>
                Письмо-напоминание
              </Button>
              <Button variant="outline" data-testid="letter-claim" onClick={() => dispatch({ type: "letter", kind: "claim" })}>
                Досудебная претензия
              </Button>
              <Button variant="outline" data-testid="toggle-stop" onClick={() => dispatch({ type: "toggle_stop", debtorId: debtor.id })}>
                Стоп-отгрузка
              </Button>
              <Button variant="secondary" data-testid="boost-collection" onClick={() => dispatch({ type: "boost_collection", debtorId: debtor.id })}>
                Ускорить сбор в прогноз
              </Button>
            </div>
            {session.lastLetter ? (
              <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap" data-testid="letter-preview">
                {session.lastLetter}
              </pre>
            ) : null}
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm font-medium">Сверка частичной оплаты</p>
              <p className="text-xs text-muted-foreground">{payment.purpose}</p>
              <div className="flex flex-wrap gap-2">
                {session.incomingPayments.map((item) => (
                  <Button
                    key={item.id}
                    size="sm"
                    variant={item.id === payment.id ? "default" : "outline"}
                    onClick={() => dispatch({ type: "select_payment", paymentId: item.id })}
                  >
                    {item.id}
                    {session.matchedPaymentIds.includes(item.id) ? " · разнесено" : ""}
                  </Button>
                ))}
              </div>
              <div className="flex gap-2">
                <Button
                  data-testid="match-fifo"
                  disabled={session.matchedPaymentIds.includes(payment.id)}
                  onClick={() => dispatch({ type: "match_payment", strategy: "fifo" })}
                >
                  Разнести FIFO
                </Button>
                <Button
                  variant="outline"
                  data-testid="match-contract"
                  disabled={session.matchedPaymentIds.includes(payment.id)}
                  onClick={() => dispatch({ type: "match_payment", strategy: "contract" })}
                >
                  Разнести по договору
                </Button>
              </div>
              {session.lastMatch ? (
                <ul className="text-sm" data-testid="match-result">
                  {session.lastMatch.allocations.map((item) => (
                    <li key={item.invoiceId}>
                      {item.invoiceNumber}: {formatRub(item.allocatedRub)}
                    </li>
                  ))}
                  <li>Неразнесённый остаток: {formatRub(session.lastMatch.unmatchedRub)}</li>
                </ul>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
