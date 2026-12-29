import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { AgentRun, AgentStepKind } from '@/engine/agent'

function kindLabel(kind: AgentStepKind): string {
  switch (kind) {
    case 'plan':
      return 'План'
    case 'tool':
      return 'Инструмент'
    case 'observation':
      return 'Наблюдение'
    case 'decision':
      return 'Решение'
    case 'hitl':
      return 'Человек'
    default: {
      const exhaustive: never = kind
      return exhaustive
    }
  }
}

export function TracePanel({
  run,
  onApprove,
  onReject,
}: {
  run: AgentRun | null
  onApprove: () => void
  onReject: () => void
}) {
  return (
    <Card className="h-full min-w-0">
      <CardHeader>
        <CardTitle>Журнал агента</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!run ? (
          <p className="text-sm text-muted-foreground">Запустите агента, чтобы увидеть шаги.</p>
        ) : (
          <>
            <ol className="space-y-2">
              {run.steps.map((step) => (
                <li key={step.id} className="rounded-lg border border-border bg-muted/40 p-2.5">
                  <div className="mb-1 flex items-center gap-2">
                    <Badge variant="outline">{kindLabel(step.kind)}</Badge>
                    <span className="text-sm font-medium">{step.title}</span>
                  </div>
                  <p className="break-words text-xs leading-5 text-muted-foreground">{step.detail}</p>
                </li>
              ))}
            </ol>
            {run.gate?.status === 'pending' ? (
              <div className="flex gap-2">
                <Button onClick={onApprove}>Утвердить</Button>
                <Button variant="outline" onClick={onReject}>
                  Отклонить
                </Button>
              </div>
            ) : run.gate ? (
              <p className="text-sm">
                Решение человека: {run.gate.status === 'approved' ? 'утверждено' : 'отклонено'}
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
