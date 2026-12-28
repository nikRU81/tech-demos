import { useMemo, useReducer } from "react"
import { Button } from "@/components/ui/button"
import { buildForecast } from "./engine/cashflow"
import { sessionMetrics } from "./engine/hitl"
import { computeRoi } from "./engine/roi"
import { ArModule } from "./features/ArModule"
import { LearnModule } from "./features/LearnModule"
import { NeuroModule } from "./features/NeuroModule"
import { RoiModule } from "./features/RoiModule"
import { formatMln, formatPct } from "./lib/format"
import { createInitialSession, sessionReducer } from "./state/session"
import type { ModuleId } from "./domain/types"

const MODULES: { id: ModuleId; label: string }[] = [
  { id: "neuro", label: "Нейроказначей" },
  { id: "ar", label: "ИИ-специалист по ДЗ" },
  { id: "learn", label: "Обучение и контроль" },
  { id: "roi", label: "Экономика внедрения" },
]

export default function App() {
  const [session, dispatch] = useReducer(sessionReducer, undefined, createInitialSession)
  const forecast = useMemo(() => buildForecast(session), [session])
  const metrics = useMemo(() => sessionMetrics(session), [session])
  const roi = useMemo(() => computeRoi(session.roi), [session.roi])

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs tracking-wide text-muted-foreground uppercase">{session.holdingName}</p>
              <h1 className="text-xl font-semibold">Гибридное казначейство · Нейроказначей и ИИ-ДЗ</h1>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
              <Kpi label="Остаток горизонта" value={formatMln(forecast.minClosingRub)} />
              <Kpi label="STP" value={formatPct(metrics.stpPct)} />
              <Kpi label="Точность" value={formatPct(metrics.accuracyPct)} />
              <Kpi label="Эскалации" value={String(metrics.openEscalations)} />
            </div>
          </div>
          <nav className="flex flex-wrap gap-2">
            {MODULES.map((item) => (
              <Button
                key={item.id}
                data-testid={`nav-${item.id}`}
                variant={session.activeModule === item.id ? "default" : "outline"}
                onClick={() => dispatch({ type: "select_module", module: item.id })}
              >
                {item.label}
              </Button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-4">
        {session.activeModule === "neuro" ? (
          <NeuroModule session={session} forecast={forecast} dispatch={dispatch} />
        ) : null}
        {session.activeModule === "ar" ? <ArModule session={session} dispatch={dispatch} /> : null}
        {session.activeModule === "learn" ? (
          <LearnModule session={session} metrics={metrics} dispatch={dispatch} />
        ) : null}
        {session.activeModule === "roi" ? <RoiModule session={session} result={roi} dispatch={dispatch} /> : null}
      </main>
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="tabular-money font-medium">{value}</div>
    </div>
  )
}
