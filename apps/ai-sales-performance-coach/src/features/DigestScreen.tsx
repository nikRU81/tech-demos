import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { AgentRun, Digest } from "@/engine/types"

export function DigestScreen({ digest, run }: { digest: Digest; run: AgentRun | null }) {
  const approved = new Set(run?.recommendations.filter((item) => item.status === "approved").map((item) => item.id) ?? [])
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{digest.headline}</CardTitle>
          <CardDescription>
            {digest.weekStart} — {digest.weekEnd}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="leading-relaxed">{digest.narrative}</p>
        </CardContent>
      </Card>
      <div className="grid gap-3 md:grid-cols-4">
        {digest.kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl bg-card p-3 ring-1 ring-foreground/10">
            <div className="text-xs text-muted-foreground">{kpi.label}</div>
            <div className="font-medium">{kpi.value}</div>
            <div className="text-xs text-muted-foreground">{kpi.delta}</div>
          </div>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Действия недели</CardTitle>
          <CardDescription>Приоритет ставит агент. В список недели попадает только утверждённое действие.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {digest.actions.map((action) => (
            <div key={action.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>P{action.priority}</Badge>
                <span className="font-medium">{action.title}</span>
                {approved.has(action.id) ? <Badge variant="secondary">утверждено</Badge> : null}
              </div>
              <p className="mt-1 text-muted-foreground">{action.rationale}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {action.ownerHint} · {action.citations.join(", ")}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
