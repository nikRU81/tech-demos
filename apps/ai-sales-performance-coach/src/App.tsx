import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { decideRecommendation, runPerformanceAgent } from "@/engine/agent"
import { generateWorkspace } from "@/engine/dataset"
import { buildDigest } from "@/engine/digest"
import type { AgentRun } from "@/engine/types"
import { AgentTrace } from "@/features/AgentTrace"
import { CoachScreen } from "@/features/CoachScreen"
import { DigestScreen } from "@/features/DigestScreen"
import { FunnelScreen } from "@/features/FunnelScreen"
import { SellerScreen } from "@/features/SellerScreen"
import { loadNlpEngine } from "@/nlp/client"

type Screen = "funnel" | "sellers" | "digest" | "coach" | "trace"

const NAV: { id: Screen; label: string }[] = [
  { id: "funnel", label: "Воронка" },
  { id: "sellers", label: "Продавцы" },
  { id: "digest", label: "Дайджест" },
  { id: "coach", label: "Тренажёр" },
  { id: "trace", label: "Трасса агента" },
]

export default function App() {
  const workspace = useMemo(() => generateWorkspace(), [])
  const digest = useMemo(() => buildDigest(workspace), [workspace])
  const [screen, setScreen] = useState<Screen>("funnel")
  const [sellerId, setSellerId] = useState(workspace.sellers[0]!.id)
  const [run, setRun] = useState<AgentRun | null>(null)
  const [engine, setEngine] = useState<"embeddings" | "bm25">("bm25")
  const [engineDetail, setEngineDetail] = useState("BM25")

  useEffect(() => {
    let cancelled = false
    loadNlpEngine().then((status) => {
      if (cancelled) return
      setEngine(status.engine)
      setEngineDetail(status.detail)
    })
    return () => {
      cancelled = true
    }
  }, [])

  function startRun() {
    setRun(runPerformanceAgent(workspace))
    setScreen("funnel")
  }

  function decide(id: string, decision: "approved" | "rejected") {
    setRun((current) => (current ? decideRecommendation(current, id, decision) : current))
  }

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs tracking-wide text-muted-foreground uppercase">
                {workspace.companyName} · срез {workspace.asOf}
              </p>
              <h1 className="text-xl font-semibold">Пульт эффективности продаж и ИИ-тренер</h1>
              <p className="text-sm text-muted-foreground">
                Этап 5 · Каждый раз одинаково · виртуальный ассистент эффективности и умный тренер
              </p>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              <div>Сопоставление ответов: {engine === "embeddings" ? "MiniLM" : "BM25"}</div>
              <div>{engineDetail}</div>
            </div>
          </div>
          <nav className="flex flex-wrap gap-2">
            {NAV.map((item) => (
              <Button
                key={item.id}
                data-testid={`nav-${item.id}`}
                variant={screen === item.id ? "default" : "outline"}
                onClick={() => setScreen(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto grid max-w-[1440px] gap-4 px-4 py-4 xl:grid-cols-[1fr_360px]">
        <section>
          {screen === "funnel" ? (
            <FunnelScreen
              workspace={workspace}
              onOpenSeller={(id) => {
                setSellerId(id)
                setScreen("sellers")
              }}
            />
          ) : null}
          {screen === "sellers" ? (
            <SellerScreen workspace={workspace} sellerId={sellerId} onSelectSeller={setSellerId} />
          ) : null}
          {screen === "digest" ? <DigestScreen digest={digest} run={run} /> : null}
          {screen === "coach" ? <CoachScreen engine={engine} /> : null}
          {screen === "trace" ? <AgentTrace run={run} onRun={startRun} onDecide={decide} /> : null}
        </section>
        {screen !== "trace" ? (
          <aside>
            <AgentTrace run={run} onRun={startRun} onDecide={decide} compact />
          </aside>
        ) : null}
      </main>
    </div>
  )
}
