import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { AgentRun, AgentStep } from "@/engine/types"

export function AgentTrace({
  run,
  onRun,
  onDecide,
  compact = false,
}: {
  run: AgentRun | null
  onRun: () => void
  onDecide: (id: string, decision: "approved" | "rejected") => void
  compact?: boolean
}) {
  return (
    <Card data-testid="agent-trace">
      <CardHeader>
        <CardTitle>Трасса агента</CardTitle>
        <CardDescription>План, инструменты, наблюдения, решение и шлюз руководителя</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Button data-testid="run-agent" onClick={onRun}>
          Запустить недельный разбор
        </Button>
        {run ? (
          <>
            <div className={`grid gap-2 ${compact ? "max-h-[420px] overflow-auto" : ""}`}>
              {run.steps.map((step) => (
                <StepRow key={step.id} step={step} />
              ))}
            </div>
            <div className="grid gap-2">
              {run.recommendations.map((item) => (
                <div key={item.id} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{item.title}</span>
                    <Badge variant="outline">{statusLabel(item.status)}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{item.rationale}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.citations.join(", ")}</p>
                  {item.status === "pending" ? (
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="sm"
                        data-testid={`approve-${item.id}`}
                        onClick={() => onDecide(item.id, "approved")}
                      >
                        Утвердить
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onDecide(item.id, "rejected")}>
                        Отклонить
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Запустите разбор, чтобы увидеть шаги агента по воронке.</p>
        )}
      </CardContent>
    </Card>
  )
}

function StepRow({ step }: { step: AgentStep }) {
  return (
    <div className="rounded-lg bg-muted/50 p-2">
      <div className="flex items-center gap-2">
        <Badge variant="secondary">{kindLabel(step.kind)}</Badge>
        <span className="text-sm font-medium">{step.title}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{step.detail}</p>
      {step.citations.length > 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">{step.citations.join(", ")}</p>
      ) : null}
    </div>
  )
}

function kindLabel(kind: AgentStep["kind"]): string {
  switch (kind) {
    case "plan":
      return "план"
    case "tool":
      return "инструмент"
    case "observation":
      return "наблюдение"
    case "decision":
      return "решение"
    case "gate":
      return "шлюз"
    default: {
      const exhaustive: never = kind
      return exhaustive
    }
  }
}

function statusLabel(status: "pending" | "approved" | "rejected"): string {
  switch (status) {
    case "pending":
      return "ждёт решения"
    case "approved":
      return "утверждено"
    case "rejected":
      return "отклонено"
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}
