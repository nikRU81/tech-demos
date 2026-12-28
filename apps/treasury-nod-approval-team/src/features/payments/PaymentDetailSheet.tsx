import { AgentTraceBlock } from '@/features/agents/AgentStatusRow'
import { formatRub } from '@/lib/utils'
import { PLANT_LABELS } from '@/domain/plants'
import type { PaymentEvaluation, PaymentState } from '@/domain/types'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'

interface Props {
  open: boolean
  payment: PaymentState | null
  evaluation: PaymentEvaluation | null
  onClose: () => void
}

export function PaymentDetailSheet({ open, payment, evaluation, onClose }: Props) {
  if (!payment || !evaluation) return null
  const inv = payment.invoice
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent aria-describedby={undefined}>
        <SheetHeader>
          <SheetTitle>Инспекция платежа {inv.invoiceNumber}</SheetTitle>
          <p className="text-sm text-muted-foreground">
            {inv.vendor} · {PLANT_LABELS[inv.plantId]}
          </p>
          <p className="tabular-money text-sm font-semibold">{formatRub(inv.amountRub)}</p>
          <p className="text-xs text-muted-foreground">{inv.documentRef}</p>
          <Badge variant="secondary">Приоритет казначея: {evaluation.treasurerPriority}</Badge>
        </SheetHeader>
        <ScrollArea className="flex-1 px-5 pb-6">
          <table className="sr-only" aria-hidden>
            <tbody />
          </table>
          <div className="space-y-3 py-2">
            <AgentTraceBlock title="Агент сверки первички" result={evaluation.agents.primary} />
            <AgentTraceBlock
              title="Агент лимитов и прогноза (13 недель)"
              result={evaluation.agents.limits}
            />
            <AgentTraceBlock title="Агент-казначей" result={evaluation.agents.treasurer} />
            <p className="text-xs text-muted-foreground">
              Рекомендация: {evaluation.recommendation}
            </p>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}