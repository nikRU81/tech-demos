import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { AgentRun } from "@/engine/agent"
import { formatRub } from "@/lib/format"

const KIND_LABEL: Record<string, string> = {
  plan: "План",
  tool: "Инструмент",
  observation: "Наблюдение",
  decision: "Решение",
  hitl: "Решение менеджера",
}

export function AgentTrace({
  run,
  onApprove,
  onReject,
}: {
  run: AgentRun | undefined
  onApprove: (actionId: string) => void
  onReject: (actionId: string) => void
}) {
  if (!run) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Трасса агента</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">Запустите разбор клиента, чтобы увидеть шаги плана, инструментов и решения.</CardContent>
      </Card>
    )
  }

  return (
    <Card data-testid="agent-trace">
      <CardHeader>
        <CardTitle>Трасса агента</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <h3 className="font-medium">Рекомендации</h3>
          {run.actions.map((action) => (
            <div key={action.id} className="rounded-lg border px-3 py-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-medium">{action.title}</div>
                  <p className="text-muted-foreground">{action.rationale}</p>
                  <p className="mt-1 tabular-nums">Ожидаемая ценность {formatRub(action.expectedValueRub)}</p>
                </div>
                <Badge variant={action.status === "approved" ? "default" : action.status === "rejected" ? "destructive" : "secondary"}>
                  {action.status === "approved" ? "утверждено" : action.status === "rejected" ? "отклонено" : "ждёт решения"}
                </Badge>
              </div>
              {action.status === "proposed" ? (
                <div className="mt-2 flex gap-2">
                  <Button size="sm" data-testid={`approve-${action.id}`} onClick={() => onApprove(action.id)}>
                    Утвердить
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => onReject(action.id)}>
                    Отклонить
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
        <ol className="max-h-48 space-y-2 overflow-auto">
          {run.steps.map((step) => (
            <li key={step.id} className="rounded-lg bg-muted/50 px-3 py-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{KIND_LABEL[step.kind] ?? step.kind}</Badge>
                <span className="font-medium">{step.title}</span>
              </div>
              <p className="mt-1 text-muted-foreground">{step.detail}</p>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}
