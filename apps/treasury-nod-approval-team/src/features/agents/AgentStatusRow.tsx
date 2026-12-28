import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PaymentEvaluation } from '@/domain/types'

const AGENT_META = [
  { id: 'primary' as const, title: 'Агент сверки первички', subtitle: 'Дубликаты, цены, акты' },
  { id: 'limits' as const, title: 'Агент лимитов и прогноза', subtitle: '13 недель, кассовый разрыв' },
  { id: 'treasurer' as const, title: 'Агент-казначей', subtitle: 'Реестр и Approval Gate' },
]

function verdictVariant(v: string) {
  if (v === 'block') return 'destructive' as const
  if (v === 'warn') return 'warning' as const
  return 'success' as const
}

function verdictLabel(v: string) {
  if (v === 'block') return 'Блок'
  if (v === 'warn') return 'Внимание'
  return 'Норма'
}

interface Props {
  evaluations: Record<string, PaymentEvaluation>
}

export function AgentStatusRow({ evaluations }: Props) {
  const list = Object.values(evaluations)
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {AGENT_META.map((meta) => {
        const blocked = list.filter((e) => e.agents[meta.id].verdict === 'block').length
        const warn = list.filter((e) => e.agents[meta.id].verdict === 'warn').length
        const pass = list.length - blocked - warn
        return (
          <Card key={meta.id}>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">{meta.title}</CardTitle>
              <p className="text-xs text-muted-foreground">{meta.subtitle}</p>
            </CardHeader>
            <CardContent className="flex gap-2 pt-0">
              <Badge variant="success">{pass} норма</Badge>
              <Badge variant="warning">{warn} внимание</Badge>
              <Badge variant="destructive">{blocked} блок</Badge>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

export function AgentTraceBlock({
  title,
  result,
}: {
  title: string
  result: PaymentEvaluation['agents']['primary']
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{title}</p>
        <Badge variant={verdictVariant(result.verdict)}>{verdictLabel(result.verdict)}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">{result.summary}</p>
      <ol className="space-y-1.5 text-xs">
        {result.steps.map((step) => (
          <li key={step.id} className="rounded-md bg-muted/60 px-2 py-1.5">
            <span className="font-medium">{step.label}.</span> {step.detail}
          </li>
        ))}
      </ol>
      {result.appliedRuleIds.length > 0 && (
        <p className="text-[11px] text-muted-foreground">
          Правила: {result.appliedRuleIds.join(', ')}
        </p>
      )}
    </div>
  )
}