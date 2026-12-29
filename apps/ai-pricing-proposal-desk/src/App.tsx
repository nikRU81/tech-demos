import { useEffect, useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { applyHitl, phaseLabel, runPricingAgent, runProposalAgent, type AgentRun } from '@/engine/agent'
import { APPROVAL_MATRIX } from '@/engine/approval'
import { COMPANY_NAME } from '@/engine/catalog'
import { INCOMING_PACKAGES, KNOWLEDGE_BASE, type IncomingFormat, type IncomingPackage } from '@/engine/corpus'
import { buildHistory, buildOpenDeals } from '@/engine/dataset'
import { createWorkerEmbedder } from '@/engine/embedClient'
import { buildResponseDocx } from '@/engine/exportResponse'
import { parseIncoming } from '@/engine/parseIncoming'
import { setAnswerStatus, type AnswerDraft } from '@/engine/rfpAnswer'
import type { OpenDeal } from '@/engine/schemas'
import { fitWinModel } from '@/engine/winProbability'
import { bpsPct, day, money, pct } from '@/ui/format'

type Screen = 'desk' | 'matrix' | 'proposal' | 'trace'
type EngineStatus = 'bm25' | 'loading' | 'hybrid' | 'bm25-fallback'

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

function formatFromName(name: string): IncomingFormat | null {
  const lower = name.toLowerCase()
  if (lower.endsWith('.docx')) return 'docx'
  if (lower.endsWith('.pdf')) return 'pdf'
  if (lower.endsWith('.txt')) return 'txt'
  return null
}

export default function App() {
  const history = useMemo(() => buildHistory(), [])
  const model = useMemo(() => fitWinModel(history), [history])
  const deals = useMemo(() => buildOpenDeals(), [])

  const [screen, setScreen] = useState<Screen>('desk')
  const [selectedId, setSelectedId] = useState(deals[0]!.id)
  const [pricingRun, setPricingRun] = useState<AgentRun | null>(null)
  const [packageId, setPackageId] = useState(INCOMING_PACKAGES[0]!.id)
  const [proposalRun, setProposalRun] = useState<AgentRun | null>(null)
  const [proposalBusy, setProposalBusy] = useState(false)
  const [proposalError, setProposalError] = useState<string | null>(null)
  const [engineStatus, setEngineStatus] = useState<EngineStatus>('bm25')
  const [chunkVectors, setChunkVectors] = useState<Map<string, number[]> | null>(null)
  const [embedder, setEmbedder] = useState<ReturnType<typeof createWorkerEmbedder> | null>(null)

  const selected = deals.find((deal) => deal.id === selectedId) ?? deals[0]!
  const pack = INCOMING_PACKAGES.find((item) => item.id === packageId) ?? INCOMING_PACKAGES[0]!

  useEffect(() => {
    setPricingRun(runPricingAgent(selected, history, model))
  }, [selected, history, model])

  useEffect(() => {
    let cancelled = false
    const worker = createWorkerEmbedder()
    setEmbedder(worker)
    setEngineStatus('loading')
    worker
      .embed(KNOWLEDGE_BASE.map((chunk) => chunk.text))
      .then((vectors) => {
        if (cancelled) return
        const map = new Map<string, number[]>()
        KNOWLEDGE_BASE.forEach((chunk, index) => {
          const vector = vectors[index]
          if (vector) map.set(chunk.id, vector)
        })
        setChunkVectors(map)
        setEngineStatus('hybrid')
      })
      .catch(() => {
        if (!cancelled) setEngineStatus('bm25-fallback')
      })
    return () => {
      cancelled = true
      worker.dispose()
    }
  }, [])

  const guidance = pricingRun?.result?.kind === 'pricing' ? pricingRun.result.guidance : null
  const proposal = proposalRun?.result?.kind === 'proposal' ? proposalRun.result : null

  const dealColumns = useMemo<ColumnDef<OpenDeal>[]>(
    () => [
      { accessorKey: 'id', header: 'Сделка' },
      { accessorKey: 'account', header: 'Заказчик' },
      { accessorKey: 'segment', header: 'Сегмент' },
      { accessorKey: 'region', header: 'Регион' },
      {
        accessorKey: 'listKopecks',
        header: 'Прайс',
        cell: ({ row }) => <span className="tabular-money">{money(row.original.listKopecks)}</span>,
      },
      {
        accessorKey: 'invoiceDiscountBps',
        header: 'Скидка',
        cell: ({ row }) => bpsPct(row.original.invoiceDiscountBps),
      },
    ],
    [],
  )

  const table = useReactTable({
    data: deals,
    columns: dealColumns,
    getCoreRowModel: getCoreRowModel(),
  })

  const bandChart = guidance
    ? [
        { name: 'P10', value: guidance.band.p10 / 100 },
        { name: 'P25', value: guidance.band.p25 / 100 },
        { name: 'P50', value: guidance.band.p50 / 100 },
        { name: 'P75', value: guidance.band.p75 / 100 },
        { name: 'P90', value: guidance.band.p90 / 100 },
        { name: 'Сделка', value: guidance.waterfall.pocketKopecks / 100 },
      ]
    : []

  const curveChart = guidance
    ? guidance.curve.map((point) => ({
        discount: point.discountBps / 100,
        win: Math.round(point.winProbability * 1000) / 10,
        expected: point.expectedMarginKopecks / 100,
      }))
    : []

  async function analyzePackage(target: IncomingPackage, bytes?: ArrayBuffer, format?: IncomingFormat) {
    setProposalBusy(true)
    setProposalError(null)
    try {
      let text = target.text
      const useFormat = format ?? target.format
      if (bytes) {
        text = await parseIncoming(useFormat, bytes)
      } else {
        const response = await fetch(`${import.meta.env.BASE_URL}documents/${target.fileName}`)
        if (!response.ok) throw new Error('не удалось открыть пакет')
        text = await parseIncoming(target.format, await response.arrayBuffer())
      }
      const run = await runProposalAgent(target, text, {
        embedder: engineStatus === 'hybrid' ? embedder : null,
        chunkVectors: engineStatus === 'hybrid' ? chunkVectors : null,
      })
      setProposalRun(run)
      setScreen('proposal')
    } catch (error) {
      setProposalError(error instanceof Error ? error.message : 'разбор пакета не выполнен')
    } finally {
      setProposalBusy(false)
    }
  }

  function updateAnswer(clauseId: string, status: AnswerDraft['status']) {
    if (!proposalRun || proposalRun.result?.kind !== 'proposal') return
    setProposalRun({
      ...proposalRun,
      result: {
        ...proposalRun.result,
        answers: setAnswerStatus(proposalRun.result.answers, clauseId, status),
      },
    })
  }

  async function exportAnswers() {
    if (!proposal) return
    const blob = await buildResponseDocx({
      pack,
      clauses: proposal.clauses,
      answers: proposal.answers,
      discrepancies: proposal.discrepancies,
    })
    downloadBlob(blob, `otvet-${pack.id}.docx`)
  }

  const activeRun = screen === 'proposal' ? proposalRun : pricingRun
  const engineLabel =
    engineStatus === 'hybrid'
      ? 'BM25 и эмбеддинги'
      : engineStatus === 'loading'
        ? 'BM25, модель эмбеддингов загружается'
        : engineStatus === 'bm25-fallback'
          ? 'BM25, эмбеддинги недоступны'
          : 'BM25'

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-6 py-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs tracking-wide text-muted-foreground uppercase">{COMPANY_NAME}</p>
              <h1 className="text-2xl font-semibold">Ценовой штаб и ответы на запросы предложений</h1>
              <p className="text-sm text-muted-foreground">Этап 4 · По нужной цене</p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge variant="secondary">История: {history.length} сделок</Badge>
              <Badge variant="outline">Поиск: {engineLabel}</Badge>
              <Badge variant="outline">Модель победы: {(model.accuracy * 100).toFixed(1).replace('.', ',')}%</Badge>
            </div>
          </div>
          <Tabs value={screen} onValueChange={(value) => setScreen(value as Screen)}>
            <TabsList>
              <TabsTrigger value="desk">Сделки</TabsTrigger>
              <TabsTrigger value="matrix">Матрица согласования</TabsTrigger>
              <TabsTrigger value="proposal">Ответ на запрос</TabsTrigger>
              <TabsTrigger value="trace">Журнал агента</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-4 px-6 py-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0">
          {screen === 'desk' && guidance && (
            <div className="grid gap-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Открытые сделки</CardTitle>
                  <Button
                    data-testid="run-pricing"
                    onClick={() => setPricingRun(runPricingAgent(selected, history, model))}
                  >
                    Разобрать сделку
                  </Button>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      {table.getHeaderGroups().map((group) => (
                        <TableRow key={group.id}>
                          {group.headers.map((header) => (
                            <TableHead key={header.id}>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </TableHead>
                          ))}
                        </TableRow>
                      ))}
                    </TableHeader>
                    <TableBody>
                      {table.getRowModel().rows.map((row) => (
                        <TableRow
                          key={row.id}
                          data-state={row.original.id === selected.id ? 'selected' : undefined}
                          className="cursor-pointer"
                          onClick={() => setSelectedId(row.original.id)}
                        >
                          {row.getVisibleCells().map((cell) => (
                            <TableCell key={cell.id}>
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <div className="grid gap-4 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {selected.id} · {selected.account}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-2 text-sm">
                    <p>
                      {selected.offering}. {selected.family}, {selected.region}. Открыта {day(selected.openedOn)}.
                      Ведёт {selected.owner}.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <Metric label="Карманная цена" value={money(guidance.waterfall.pocketKopecks)} />
                      <Metric label="Маржа" value={pct(guidance.waterfall.marginRate)} />
                      <Metric label="Шанс победы" value={pct(guidance.score.winProbability)} />
                      <Metric label="Риск" value={guidance.score.risk} />
                      <Metric label="Сводный балл" value={guidance.score.composite.toFixed(0)} />
                      <Metric label="Положение" value={guidance.position} />
                    </div>
                    <ol className="mt-2 grid gap-1">
                      {guidance.waterfall.steps.map((step) => (
                        <li key={step.id} className="flex justify-between border-b py-1">
                          <span>{step.label}</span>
                          <span className="tabular-money">{money(step.amountKopecks)}</span>
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Коридор карманной цены</CardTitle>
                  </CardHeader>
                  <CardContent className="h-64">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 520, height: 256 }}>
                      <ComposedChart data={bandChart}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis tickFormatter={(value: number) => `${(value / 1_000_000).toFixed(1)} млн`} width={64} />
                        <Tooltip formatter={(value) => money(Math.round(Number(value) * 100))} />
                        <Line type="monotone" dataKey="value" stroke="#1f4e79" name="Карманная цена, ₽" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Вероятность победы и скидка</CardTitle>
                  </CardHeader>
                  <CardContent className="h-64">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 520, height: 256 }}>
                      <ComposedChart data={curveChart}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="discount" unit="%" interval={3} />
                        <YAxis />
                        <Tooltip />
                        <ReferenceArea
                          x1={guidance.recommendedDiscountBps / 100}
                          x2={guidance.recommendedDiscountBps / 100}
                          stroke="#1f4e79"
                        />
                        <Line type="monotone" dataKey="win" stroke="#1f4e79" name="Шанс победы, %" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Рекомендация по цене</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 text-sm">
                    <p>{guidance.rationale}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Metric label="Целевая скидка" value={bpsPct(guidance.recommendedDiscountBps)} />
                      <Metric label="Целевая карманная цена" value={money(guidance.recommendedPocketKopecks)} />
                      <Metric label="Цена выхода" value={money(guidance.walkAwayPocketKopecks)} />
                      <Metric label="Согласует" value={guidance.approver.role} />
                    </div>
                    <div>
                      <p className="mb-1 font-medium">Обмен уступками</p>
                      <ul className="grid gap-1">
                        {guidance.trades.map((trade) => (
                          <li key={trade.give}>
                            Отдать: {trade.give}. Получить: {trade.get}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        data-testid="approve-guidance"
                        disabled={pricingRun?.phase !== 'awaiting_hitl'}
                        onClick={() => pricingRun && setPricingRun(applyHitl(pricingRun, 'approved'))}
                      >
                        Утвердить рекомендацию
                      </Button>
                      <Button
                        variant="outline"
                        disabled={pricingRun?.phase !== 'awaiting_hitl'}
                        onClick={() => pricingRun && setPricingRun(applyHitl(pricingRun, 'rejected'))}
                      >
                        Отклонить
                      </Button>
                      {pricingRun && pricingRun.phase !== 'awaiting_hitl' && (
                        <Badge>{phaseLabel(pricingRun.phase)}</Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {screen === 'matrix' && (
            <Card>
              <CardHeader>
                <CardTitle>Матрица согласования скидки</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Потолок скидки</TableHead>
                      <TableHead>Роль</TableHead>
                      <TableHead>Правило</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {APPROVAL_MATRIX.map((rule) => (
                      <TableRow key={rule.role}>
                        <TableCell>до {bpsPct(rule.maxDiscountBps)}</TableCell>
                        <TableCell>{rule.role}</TableCell>
                        <TableCell className="whitespace-normal">{rule.note}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {guidance && (
                  <p className="mt-4 text-sm">
                    По выбранной сделке {selected.id} рекомендуемая скидка {bpsPct(guidance.recommendedDiscountBps)}{' '}
                    требует роль «{guidance.approver.role}».
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {screen === 'proposal' && (
            <div className="grid gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Входящий пакет</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <div className="flex flex-wrap gap-2">
                    {INCOMING_PACKAGES.map((item) => (
                      <Button
                        key={item.id}
                        variant={item.id === pack.id ? 'default' : 'outline'}
                        onClick={() => setPackageId(item.id)}
                      >
                        {item.id} · {item.format.toUpperCase()}
                      </Button>
                    ))}
                  </div>
                  <p className="text-sm">
                    {pack.title}. {pack.counterparty}. {pack.kind}.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      data-testid="run-proposal"
                      disabled={proposalBusy}
                      onClick={() => analyzePackage(pack)}
                    >
                      Разобрать пакет
                    </Button>
                    <Input
                      type="file"
                      accept=".docx,.pdf,.txt"
                      onChange={async (event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        const format = formatFromName(file.name)
                        if (!format) {
                          setProposalError('нужен файл DOCX, PDF или TXT')
                          return
                        }
                        await analyzePackage(pack, await file.arrayBuffer(), format)
                      }}
                    />
                  </div>
                  {proposalError && <p className="text-sm text-destructive">{proposalError}</p>}
                </CardContent>
              </Card>

              {proposal && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle>Пункты и ответы</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-3">
                      {proposal.clauses.map((clause) => {
                        const answer = proposal.answers.find((item) => item.clauseId === clause.id)
                        return (
                          <div key={clause.id} className="rounded-lg border p-3 text-sm">
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              <Badge variant="outline">{clause.id}</Badge>
                              <span className="font-medium">{clause.title}</span>
                              {answer && <Badge variant="secondary">{answer.status}</Badge>}
                            </div>
                            <p className="text-muted-foreground">{clause.text}</p>
                            {answer && (
                              <>
                                <p className="mt-2">{answer.text}</p>
                                <ul className="mt-2 grid gap-1 text-xs text-muted-foreground">
                                  {answer.citations.map((citation) => (
                                    <li key={citation.chunkId}>
                                      {citation.proposalId}, {citation.year}: {citation.excerpt}
                                    </li>
                                  ))}
                                </ul>
                                <div className="mt-2 flex gap-2">
                                  <Button size="sm" onClick={() => updateAnswer(clause.id, 'утверждён')}>
                                    Утвердить ответ
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => updateAnswer(clause.id, 'отклонён')}
                                  >
                                    Отклонить
                                  </Button>
                                </div>
                              </>
                            )}
                          </div>
                        )
                      })}
                      <Button
                        data-testid="export-docx"
                        disabled={!proposal.answers.some((answer) => answer.status === 'утверждён')}
                        onClick={exportAnswers}
                      >
                        Выгрузить ответ в DOCX
                      </Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Расхождения с условиями компании</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Условие</TableHead>
                            <TableHead>В пакете</TableHead>
                            <TableHead>Стандарт</TableHead>
                            <TableHead>Серьёзность</TableHead>
                            <TableHead>Правка</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {proposal.discrepancies.map((row) => (
                            <TableRow key={row.term}>
                              <TableCell>{row.label}</TableCell>
                              <TableCell className="whitespace-normal">{row.incoming}</TableCell>
                              <TableCell className="whitespace-normal">{row.standard}</TableCell>
                              <TableCell>{row.severity}</TableCell>
                              <TableCell className="max-w-xs whitespace-normal">{row.redline}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          )}

          {screen === 'trace' && <TraceList run={activeRun} />}
        </section>

        <aside data-testid="agent-trace">
          <TraceList run={activeRun} compact />
        </aside>
      </main>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  )
}

function TraceList({ run, compact = false }: { run: AgentRun | null; compact?: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{compact ? 'Журнал агента' : 'Полный журнал агента'}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {!run && <p className="text-muted-foreground">Запустите разбор сделки или пакета.</p>}
        {run && (
          <>
            <p>
              {run.id}. Состояние: {phaseLabel(run.phase)}.
            </p>
            <ol className="grid gap-2">
              {run.steps.map((step) => (
                <li key={step.id} className="rounded-md border px-2 py-1.5">
                  <p className="font-medium">
                    {step.title}
                    {step.tool ? ` · ${step.tool}` : ''}
                  </p>
                  <p className="text-muted-foreground">{step.detail}</p>
                </li>
              ))}
            </ol>
          </>
        )}
      </CardContent>
    </Card>
  )
}
