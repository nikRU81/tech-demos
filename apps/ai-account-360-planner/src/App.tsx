import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { buildAccount360, listAccountHealth } from "@/engine/account360"
import { SAMPLE_MEETING_TRANSCRIPT } from "@/engine/meetingExtract"
import { createIntelIndex, rerankWithEmbeddings, searchIntelBm25 } from "@/engine/retrieval"
import {
  approveCapture,
  createSession,
  decideAction,
  rejectCapture,
  runAgentForSelected,
  selectAccount,
  setSearchEngine,
  startCapture,
  type WorkspaceSession,
} from "@/engine/session"
import { capturePhaseLabel, formatPct, formatRub, healthLabel, industryLabel, intelKindLabel } from "@/lib/format"
import { decodeToMono16k, embedTexts, transcribeAudio } from "@/nlp/client"
import { AccountTable } from "@/ui/AccountTable"
import { AgentTrace } from "@/ui/AgentTrace"
import { VolumeChart } from "@/ui/VolumeChart"

type Screen = "list" | "account" | "brief" | "voice"

export default function App() {
  const [session, setSession] = useState<WorkspaceSession>(() => {
    const initial = createSession()
    return runAgentForSelected(initial)
  })
  const [screen, setScreen] = useState<Screen>("list")
  const [engineNote, setEngineNote] = useState("Поиск сигналов: BM25")
  const [voiceStatus, setVoiceStatus] = useState("Можно записать встречу, загрузить файл или открыть готовый протокол.")
  const [draftTranscript, setDraftTranscript] = useState("")

  const rows = useMemo(() => listAccountHealth(session.catalog), [session.catalog])
  const view = useMemo(
    () => buildAccount360(session.catalog, session.selectedAccountId),
    [session.catalog, session.selectedAccountId],
  )
  const run = session.runs[session.selectedAccountId]
  const meeting = session.catalog.meetings.find((item) => item.accountId === session.selectedAccountId)
  const plans = session.plans.filter((plan) => plan.accountId === session.selectedAccountId)

  useEffect(() => {
    let cancelled = false
    const events = session.catalog.intel.filter((event) => event.accountId === session.selectedAccountId)
    const texts = events.map((event) => `${event.title}. ${event.body}`)
    embedTexts(["инвестиции насос сервис", ...texts])
      .then((result) => {
        if (cancelled) return
        const queryVec = result.vectors[0]
        if (!queryVec) return
        const docVecs = new Map(events.map((event, index) => [event.id, result.vectors[index + 1] ?? []]))
        const index = createIntelIndex(events)
        const bm25 = searchIntelBm25(index, "инвестиции насос сервис", session.selectedAccountId)
        rerankWithEmbeddings(bm25, queryVec, docVecs)
        setSession((current) => setSearchEngine(current, "hybrid-embeddings"))
        setEngineNote(`Поиск сигналов: BM25 + эмбеддинги ${result.model}`)
      })
      .catch(() => {
        if (cancelled) return
        setSession((current) => setSearchEngine(current, "bm25"))
        setEngineNote("Поиск сигналов: BM25, модель эмбеддингов недоступна")
      })
    return () => {
      cancelled = true
    }
  }, [session.catalog, session.selectedAccountId])

  function openAccount(id: string) {
    setSession((current) => runAgentForSelected(selectAccount(current, id)))
    setScreen("account")
  }

  async function handleRecord() {
    try {
      setVoiceStatus("Идёт запись. Остановите её повторным нажатием, когда встреча закончится.")
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      const chunks: BlobPart[] = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      const stopped = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }))
      })
      recorder.start()
      window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop()
        stream.getTracks().forEach((track) => track.stop())
      }, 8000)
      const blob = await stopped
      await transcribeBlob(blob)
    } catch {
      setVoiceStatus("Микрофон недоступен. Загрузите файл или откройте готовый протокол.")
    }
  }

  async function transcribeBlob(blob: Blob) {
    setVoiceStatus("Расшифровка на устройстве...")
    try {
      const audio = await decodeToMono16k(await blob.arrayBuffer())
      const result = await transcribeAudio(audio)
      setDraftTranscript(result.text)
      setSession((current) => startCapture(current, result.text, "whisper"))
      setVoiceStatus(`Расшифровка Whisper ${result.model}`)
    } catch {
      setDraftTranscript(SAMPLE_MEETING_TRANSCRIPT)
      setSession((current) => startCapture(current, SAMPLE_MEETING_TRANSCRIPT, "sample"))
      setVoiceStatus("Модель Whisper не загрузилась. Открыт сохранённый протокол встречи.")
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900">
      <header className="border-b bg-[#0f2744] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-6 py-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs tracking-[0.18em] text-sky-200 uppercase">ВекторПром · ключевые клиенты</p>
            <h1 className="text-2xl font-semibold">Клиент 360° и подготовка встреч</h1>
            <p className="text-sm text-sky-100">Этап 3 · С правильным предложением и питчем</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["list", "Реестр"],
                ["account", "Карточка 360°"],
                ["brief", "Бриф встречи"],
                ["voice", "Протокол встречи"],
              ] as const
            ).map(([id, label]) => (
              <Button
                key={id}
                variant={screen === id ? "secondary" : "outline"}
                className={screen === id ? "" : "border-white/50 !bg-transparent !text-white hover:!bg-white/10 hover:!text-white"}
                onClick={() => setScreen(id)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-4 px-6 py-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
        <section className="space-y-4">
          {screen === "list" ? (
            <Card>
              <CardHeader>
                <CardTitle>Реестр ключевых клиентов</CardTitle>
              </CardHeader>
              <CardContent>
                <AccountTable rows={rows} selectedId={session.selectedAccountId} onSelect={openAccount} />
              </CardContent>
            </Card>
          ) : null}

          {screen === "account" ? (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>{view.account.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Badge>{industryLabel(view.account.industry)}</Badge>
                    <Badge variant="secondary">{view.account.region}</Badge>
                    <Badge variant="secondary">{view.account.owner}</Badge>
                    <Badge variant={view.healthBand === "risk" ? "destructive" : "outline"}>
                      {healthLabel(view.healthBand)} · {view.healthScore}
                    </Badge>
                  </div>
                  <p>
                    Выручка 24 месяцев {formatRub(view.revenue24mRub)}, маржа {formatRub(view.margin24mRub)}. Последний заказ{" "}
                    {view.lastOrderMonth ?? "нет"}.
                  </p>
                  <VolumeChart series={view.series} />
                </CardContent>
              </Card>

              <Tabs defaultValue="intel">
                <TabsList>
                  <TabsTrigger value="intel">Сигналы</TabsTrigger>
                  <TabsTrigger value="xsell">Кросс-селл</TabsTrigger>
                  <TabsTrigger value="churn">Отток</TabsTrigger>
                  <TabsTrigger value="price">Цена и маржа</TabsTrigger>
                </TabsList>
                <TabsContent value="intel">
                  <Card>
                    <CardContent className="space-y-3 pt-4">
                      {view.timeline.map((event) => (
                        <article key={event.id} className="rounded-lg border px-3 py-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{intelKindLabel(event.kind)}</Badge>
                            <span className="text-muted-foreground">{event.date}</span>
                          </div>
                          <h3 className="mt-1 font-medium">{event.title}</h3>
                          <p className="text-muted-foreground">{event.body}</p>
                          <p className="text-xs text-muted-foreground">Источник: {event.source}</p>
                        </article>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>
                <TabsContent value="xsell">
                  <Card>
                    <CardContent className="space-y-3 pt-4">
                      {view.crossSell.map((hit) => (
                        <article key={hit.productId} className="rounded-lg border px-3 py-2">
                          <h3 className="font-medium">{hit.productName}</h3>
                          <p className="text-muted-foreground">{hit.reason}</p>
                          <p>
                            Lift {hit.lift.toFixed(2)}, уверенность {formatPct(hit.confidence)}, маржа {formatRub(hit.expectedMarginRub)}
                          </p>
                        </article>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>
                <TabsContent value="churn">
                  <Card>
                    <CardContent className="space-y-3 pt-4">
                      {view.churn.length === 0 ? <p>Падения объёма выше порога нет.</p> : null}
                      {view.churn.map((signal) => (
                        <article key={`${signal.kind}-${signal.productId ?? "all"}`} className="rounded-lg border px-3 py-2">
                          <h3 className="font-medium">{signal.kind === "win_back" ? "Возврат объёма" : signal.productName ?? "Весь портфель"}</h3>
                          <p className="text-muted-foreground">{signal.reason}</p>
                          <p>Потерянная маржа за 6 месяцев {formatRub(signal.lostMarginRub)}</p>
                        </article>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>
                <TabsContent value="price">
                  <Card>
                    <CardContent className="overflow-auto pt-4">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left">
                            <th className="py-2">Позиция</th>
                            <th>ASP клиента</th>
                            <th>Медиана отрасли</th>
                            <th>К прайсу</th>
                            <th>Маржа</th>
                          </tr>
                        </thead>
                        <tbody>
                          {view.prices.map((price) => (
                            <tr key={price.productId} className="border-t">
                              <td className="py-2">{price.productName}</td>
                              <td>{formatRub(price.accountAspRub)}</td>
                              <td>{formatRub(price.peerAspRub)}</td>
                              <td>{formatPct(price.vsList)}</td>
                              <td>{formatPct(price.marginRate)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          ) : null}

          {screen === "brief" ? (
            <Card>
              <CardHeader>
                <CardTitle>{run?.brief?.headline ?? "Бриф встречи"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {meeting ? <p className="text-muted-foreground">{meeting.title} · {meeting.date} · {meeting.attendees.join(", ")}</p> : null}
                <p>{run?.brief?.brief ?? "Запустите разбор клиента, чтобы собрать бриф."}</p>
                <ol className="list-decimal space-y-1 pl-5">
                  {run?.brief?.pitchOutline.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
                <div>
                  <h3 className="font-medium">Опоры на записи</h3>
                  <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                    {run?.brief?.citations.map((citation) => (
                      <li key={citation.recordId}>
                        [{citation.recordId}] {citation.label}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {screen === "voice" ? (
            <Card>
              <CardHeader>
                <CardTitle>Протокол встречи в CRM</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-muted-foreground">{voiceStatus}</p>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => void handleRecord()}>Записать 8 секунд</Button>
                  <label className="inline-flex">
                    <input
                      className="hidden"
                      type="file"
                      accept="audio/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (file) void transcribeBlob(file)
                      }}
                    />
                    <Button variant="outline" type="button" onClick={(event) => {
                      const input = event.currentTarget.parentElement?.querySelector("input")
                      input?.click()
                    }}>
                      Загрузить аудио
                    </Button>
                  </label>
                  <Button
                    variant="secondary"
                    data-testid="open-sample-protocol"
                    onClick={() => {
                      setDraftTranscript(SAMPLE_MEETING_TRANSCRIPT)
                      setSession((current) => startCapture(current, SAMPLE_MEETING_TRANSCRIPT, "sample"))
                      setVoiceStatus("Открыт сохранённый протокол встречи.")
                    }}
                  >
                    Открыть протокол встречи
                  </Button>
                </div>
                <Textarea
                  value={draftTranscript || session.capture?.transcript || ""}
                  onChange={(event) => setDraftTranscript(event.target.value)}
                  placeholder="Текст встречи"
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    const text = draftTranscript.trim()
                    if (!text) return
                    setSession((current) => startCapture(current, text, "manual"))
                  }}
                >
                  Разобрать текст
                </Button>
                {session.capture?.extraction ? (
                  <div className="space-y-2 rounded-lg border p-3" data-testid="crm-diff">
                    <h3 className="font-medium">Поля для CRM</h3>
                    <p>Конкуренты: {session.capture.extraction.competitors.join(", ") || "не названы"}</p>
                    <p>Потребности: {session.capture.extraction.productNeeds.join(", ") || "не выделены"}</p>
                    <p>Возражения: {session.capture.extraction.objections.join(", ") || "нет"}</p>
                    <p>
                      Обязательства:{" "}
                      {session.capture.extraction.commitments
                        .map((item) => (item.dueDate ? `${item.text} (${item.dueDate})` : item.text))
                        .join(" · ") || "нет"}
                    </p>
                    <p>Следующие шаги: {session.capture.extraction.nextSteps.join(" · ") || "нет"}</p>
                    <div className="flex gap-2">
                      <Button data-testid="approve-crm" onClick={() => setSession((current) => approveCapture(current))}>
                        Утвердить в план клиента
                      </Button>
                      <Button variant="outline" onClick={() => setSession((current) => rejectCapture(current))}>
                        Отклонить
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground">Статус: {capturePhaseLabel(session.capture.phase)}</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
        </section>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{view.account.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">{engineNote}</p>
              <Button data-testid="run-agent" onClick={() => setSession((current) => runAgentForSelected(current))}>
                Запустить разбор
              </Button>
              {plans.length > 0 ? (
                <div>
                  <h3 className="font-medium">План клиента</h3>
                  <ul className="mt-1 list-disc pl-5 text-sm">
                    {plans.map((plan, index) => (
                      <li key={`${plan.text}-${index}`}>{plan.text}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">План пополнится после утверждения рекомендации или протокола.</p>
              )}
            </CardContent>
          </Card>
          <AgentTrace
            run={run}
            onApprove={(actionId) => setSession((current) => decideAction(current, actionId, "approved"))}
            onReject={(actionId) => setSession((current) => decideAction(current, actionId, "rejected"))}
          />
        </aside>
      </main>
    </div>
  )
}
