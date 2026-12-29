import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import {
  SCENARIOS,
  getNode,
  getScenario,
  matchIntentBm25,
  matchIntentEmbeddings,
  scoreReply,
} from "@/engine/coachRubric"
import type { CoachScenarioId, IntentMatch, RubricScore } from "@/engine/types"
import { embedTexts, recordMicrophone, transcribeAudio } from "@/nlp/client"
import { formatScore } from "@/lib/format"

type Turn = {
  seller: string
  buyer: string
  match: IntentMatch
  score: RubricScore
}

export function CoachScreen({ engine }: { engine: "embeddings" | "bm25" }) {
  const [scenarioId, setScenarioId] = useState<CoachScenarioId>("discount")
  const scenario = useMemo(() => getScenario(scenarioId), [scenarioId])
  const [nodeId, setNodeId] = useState(scenario.openingNodeId)
  const [draft, setDraft] = useState("")
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const [voiceNote, setVoiceNote] = useState("")
  const node = getNode(scenario, nodeId)
  const finished = turns.length > 0 && node.intents.every((intent) => intent.nextNodeId === null) && turns.at(-1)?.match.nextNodeId === null

  function reset(nextId: CoachScenarioId) {
    const next = getScenario(nextId)
    setScenarioId(nextId)
    setNodeId(next.openingNodeId)
    setDraft("")
    setTurns([])
    setVoiceNote("")
  }

  async function submit(text: string) {
    const reply = text.trim()
    if (!reply || busy) return
    setBusy(true)
    try {
      let match = matchIntentBm25(node, reply)
      if (engine === "embeddings") {
        const exemplars = node.intents.flatMap((intent) => intent.exemplars)
        const packed = await embedTexts([reply, ...exemplars])
        if (packed.engine === "embeddings" && packed.vectors.length === exemplars.length + 1) {
          const replyVec = packed.vectors[0]!
          const map: Record<string, number[][]> = {}
          let cursor = 1
          for (const intent of node.intents) {
            map[intent.id] = packed.vectors.slice(cursor, cursor + intent.exemplars.length)
            cursor += intent.exemplars.length
          }
          match = matchIntentEmbeddings(node, replyVec, map)
        }
      }
      const score = scoreReply(reply, match)
      setTurns((prev) => [...prev, { seller: reply, buyer: match.buyerReply, match, score }])
      setDraft("")
      if (match.nextNodeId) setNodeId(match.nextNodeId)
    } finally {
      setBusy(false)
    }
  }

  async function speak() {
    setBusy(true)
    setVoiceNote("Идёт запись 6 секунд…")
    try {
      const audio = await recordMicrophone(6)
      const result = await transcribeAudio(audio)
      if (result.engine === "unavailable" || !result.text) {
        setVoiceNote("Распознавание недоступно. Напишите ответ текстом.")
        return
      }
      setDraft(result.text)
      setVoiceNote(`Распознано: ${result.text}`)
    } catch {
      setVoiceNote("Микрофон недоступен. Напишите ответ текстом.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Сценарии</CardTitle>
          <CardDescription>Репетиция до встречи с заказчиком</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2">
          {SCENARIOS.map((item) => (
            <Button
              key={item.id}
              variant={item.id === scenarioId ? "default" : "outline"}
              className="justify-start"
              onClick={() => reset(item.id)}
            >
              {item.title}
            </Button>
          ))}
        </CardContent>
      </Card>
      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{scenario.title}</CardTitle>
            <CardDescription>
              {scenario.persona}, {scenario.role}. Цель: {scenario.goal}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="rounded-lg bg-muted/60 p-3">
              <div className="text-xs text-muted-foreground">Заказчик</div>
              <p>{turns.length === 0 ? node.buyerLine : turns.at(-1)?.buyer}</p>
            </div>
            {turns.map((turn, index) => (
              <div key={`${turn.seller}-${index}`} className="grid gap-2 rounded-lg border p-3">
                <div>
                  <div className="text-xs text-muted-foreground">Менеджер</div>
                  <p>{turn.seller}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">{turn.match.label}</Badge>
                  <Badge variant="outline">{turn.match.engine === "embeddings" ? "MiniLM" : "BM25"}</Badge>
                  <Badge>итог {formatScore(turn.score.total)}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
                  <span>Квалификация {formatScore(turn.score.discovery)}</span>
                  <span>Ценность {formatScore(turn.score.value)}</span>
                  <span>Возражение {formatScore(turn.score.objection)}</span>
                  <span>Следующий шаг {formatScore(turn.score.nextStep)}</span>
                </div>
                <ul className="list-disc pl-4 text-sm text-muted-foreground">
                  {turn.score.feedback.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ))}
            {!finished ? (
              <div className="grid gap-2">
                <Textarea
                  data-testid="coach-reply"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Ответ менеджера"
                  rows={4}
                />
                <div className="flex flex-wrap gap-2">
                  <Button data-testid="coach-send" disabled={busy} onClick={() => submit(draft)}>
                    Ответить
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={speak}>
                    Сказать в микрофон
                  </Button>
                </div>
                {voiceNote ? <p className="text-xs text-muted-foreground">{voiceNote}</p> : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Сценарий закрыт. Выберите другой или начните этот заново.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
