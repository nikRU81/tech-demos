import { useMemo, useReducer } from 'react'
import { AgentStatusRow } from '@/features/agents/AgentStatusRow'
import { CashFlowChart } from '@/features/chart/CashFlowChart'
import { downloadCsv, exportApprovedPaymentsCsv } from '@/features/export/csv'
import { PaymentDetailSheet } from '@/features/payments/PaymentDetailSheet'
import { PaymentQueue } from '@/features/payments/PaymentQueue'
import { PolicyMemoryPanel } from '@/features/policy/PolicyMemoryPanel'
import { GROUP_TITLE } from '@/domain/plants'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { createInitialState, treasuryReducer } from '@/state/treasuryReducer'

export default function App() {
  const [state, dispatch] = useReducer(treasuryReducer, undefined, createInitialState)

  const selectedPayment = useMemo(
    () => state.payments.find((p) => p.invoice.id === state.selectedPaymentId) ?? null,
    [state.payments, state.selectedPaymentId],
  )
  const selectedEvaluation = state.selectedPaymentId
    ? state.evaluations[state.selectedPaymentId]
    : null

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card px-6 py-4">
        <p className="text-xs font-medium tracking-wide text-primary uppercase">
          Казначейский контур
        </p>
        <h1 className="text-xl font-semibold">{GROUP_TITLE}</h1>
        <p className="text-sm text-muted-foreground">
          Nod-команда: три агента задачи, общая память правил, обязательное согласование платежей
        </p>
      </header>

      <main className="mx-auto flex w-full max-w-[1920px] min-w-0 flex-col gap-4 p-4">
        <AgentStatusRow evaluations={state.evaluations} />

        <div className="grid min-w-0 gap-4 lg:grid-cols-12">
          <section className="flex min-w-0 flex-col gap-4 lg:col-span-4">
            <PolicyMemoryPanel
              rules={state.rules}
              onToggle={(id) => dispatch({ type: 'toggle_rule', ruleId: id })}
              onAdd={(rule) => dispatch({ type: 'add_rule', rule })}
            />
            <Card>
              <CardHeader>
                <CardTitle>Журнал решений</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-40 px-4 pb-4">
                  <ul className="space-y-2 text-xs">
                    {state.auditLog.map((entry) => (
                      <li key={entry.id} className="border-b border-border/60 pb-2">
                        <span className="text-muted-foreground">{entry.at}</span>
                        <p>{entry.message}</p>
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </CardContent>
            </Card>
          </section>

          <section className="min-w-0 lg:col-span-8">
            <CashFlowChart forecast={state.forecast} />
          </section>
        </div>

        <section className="min-w-0 w-full" data-testid="payment-queue-section">
          <PaymentQueue
            payments={state.payments}
            evaluations={state.evaluations}
            rules={state.rules}
            plantFilter={state.plantFilter}
            selectedId={state.selectedPaymentId}
            onSelect={(id) => dispatch({ type: 'select_payment', paymentId: id })}
            onFilter={(plantId) => dispatch({ type: 'set_plant_filter', plantId })}
            onApprove={(id) => dispatch({ type: 'approve', paymentId: id })}
            onHold={(id) => dispatch({ type: 'hold', paymentId: id })}
            onShift={(id, week) => dispatch({ type: 'shift', paymentId: id, week })}
            onExport={() =>
              downloadCsv(
                'severmash-approved-payments.csv',
                exportApprovedPaymentsCsv(state.payments, state.rules),
              )
            }
          />
        </section>
      </main>

      <PaymentDetailSheet
        open={state.selectedPaymentId != null}
        payment={selectedPayment}
        evaluation={selectedEvaluation}
        onClose={() => dispatch({ type: 'select_payment', paymentId: null })}
      />
    </div>
  )
}