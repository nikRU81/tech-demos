import { useEffect, useMemo, useRef, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import {
  INDUSTRY_LABEL,
  PRODUCT_BY_ID,
  REGION_LABEL,
  SIGNAL_KIND_LABEL,
  SIZE_LABEL,
  TRIGGER_LABEL,
} from '@/engine/catalog'
import { buildBm25Index } from '@/engine/signals'
import { buildSemanticIndex, startEmbeddingWorker, type SemanticReady } from '@/ml/semantic'
import {
  approveAll,
  approveAssignment,
  createSession,
  reassignLead,
  rejectAssignment,
  runSessionAgent,
  selectOpportunity,
  type RadarSession,
} from '@/state/session'

const STATUS_LABEL = {
  idle: 'Лента загружена',
  running: 'Агент разбирает сигналы',
  review: 'Ждёт решения руководителя',
  committed: 'Назначения утверждены',
} as const

const ASSIGNMENT_LABEL = {
  pending: 'ожидает',
  approved: 'утверждено',
  rejected: 'отклонено',
  reassigned: 'переназначено',
} as const

function money(value: number): string {
  return `${Math.round(value).toLocaleString('ru-RU')} млн`
}

export default function App() {
  const [session, setSession] = useState<RadarSession>(() => createSession())
  const [semantic, setSemantic] = useState<SemanticReady | null>(null)
  const [sorting, setSorting] = useState<SortingState>([{ id: 'score', desc: true }])
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    let cancelled = false
    const { worker, ready } = startEmbeddingWorker((detail) => {
      if (!cancelled) {
        setSession((current) => ({ ...current, engineDetail: detail }))
      }
    })
    workerRef.current = worker
    ready
      .then(async () => {
        const index = await buildSemanticIndex(worker, session.dataset.signals)
        if (cancelled) return
        setSemantic(index)
        setSession((current) => ({
          ...current,
          engine: 'minilm',
          engineLabel: index.modelLabel,
          engineDetail: 'Семантический контур готов',
        }))
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'модель недоступна'
        setSession((current) => ({
          ...current,
          engine: 'bm25',
          engineLabel: 'BM25',
          engineDetail: `Запасной контур: ${message}`,
        }))
      })
    return () => {
      cancelled = true
      worker.terminate()
    }
  }, [session.dataset.signals])

  const companies = session.artifacts?.companies ?? session.dataset.companies
  const companyById = useMemo(() => new Map(companies.map((company) => [company.id, company])), [companies])
  const selected = session.artifacts?.opportunities.find((item) => item.id === session.selectedOpportunityId)
    ?? session.artifacts?.opportunities[0]
  const selectedCompany = selected ? companyById.get(selected.companyId) : undefined
  const selectedCard = session.artifacts?.battlecards.find((card) => card.opportunityId === selected?.id)
  const selectedAssignment = session.artifacts?.assignments.find((item) => item.opportunityId === selected?.id)
  const bm25 = useMemo(() => buildBm25Index(session.dataset.signals), [session.dataset.signals])
  const searchHits = session.query.trim() ? bm25.search(session.query, 6) : []

  const rows = useMemo(() => {
    const source = session.artifacts?.opportunities.slice(0, 24) ?? []
    return source.map((opportunity) => {
      const company = companyById.get(opportunity.companyId)
      return {
        ...opportunity,
        companyName: company?.name ?? opportunity.companyId,
        industry: company ? INDUSTRY_LABEL[company.industry] : '',
        region: company ? REGION_LABEL[company.region] : '',
        product: PRODUCT_BY_ID[opportunity.productId].name,
      }
    })
  }, [companyById, session.artifacts])

  const columns = useMemo<ColumnDef<(typeof rows)[number]>[]>(
    () => [
      { accessorKey: 'companyName', header: 'Аккаунт' },
      { accessorKey: 'product', header: 'Продукт' },
      { accessorKey: 'region', header: 'Регион' },
      {
        accessorKey: 'score',
        header: 'Балл',
        cell: (info) => <span className="tabular font-semibold">{info.getValue<number>()}</span>,
      },
      {
        accessorKey: 'estimatedMln',
        header: 'Сделка',
        cell: (info) => <span className="tabular">{info.getValue<number>()} млн</span>,
      },
    ],
    [],
  )

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const funnel = session.artifacts?.funnel ?? { tamMln: 0, samMln: 0, somMln: 0 }
  const funnelData = [
    { name: 'TAM', value: funnel.tamMln },
    { name: 'SAM', value: funnel.samMln },
    { name: 'SOM', value: funnel.somMln },
  ]
  const maxHot = Math.max(1, ...(session.artifacts?.cells.map((cell) => cell.hot) ?? [1]))

  async function onRun() {
    setSession((current) => ({ ...current, status: 'running', steps: [] }))
    const next = await runSessionAgent(session, semantic, (steps) => {
      setSession((current) => ({ ...current, steps, status: 'running' }))
    })
    setSession(next)
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="border-b border-[var(--color-line)] bg-[var(--color-pine)] text-[#f6f1e8]">
        <div className="mx-auto flex max-w-[1440px] items-end justify-between gap-6 px-5 py-3">
          <div>
            <p className="text-xs tracking-[0.18em] text-[#d7e6e1] uppercase">КонтурПром · коммерческий контур</p>
            <h1 className="mt-1 text-xl font-semibold">Радар возможностей</h1>
            <p className="mt-1 text-sm text-[#d7e6e1]">Этап 1 · Выход на нужные возможности</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-md border border-white/15 bg-white/5 px-3 py-2 text-right text-xs">
              <div>Контур разбора: {session.engineLabel}</div>
              <div className="text-[#d7e6e1]">{session.engineDetail}</div>
            </div>
            <button
              data-testid="run-agent"
              className="rounded-md bg-[var(--color-copper)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-copper-dark)] disabled:opacity-60"
              onClick={() => void onRun()}
              disabled={session.status === 'running'}
            >
              {session.status === 'running' ? 'Идёт разбор…' : 'Запустить разбор ленты'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid min-h-0 w-full max-w-[1440px] flex-1 grid-rows-[auto_minmax(0,1.35fr)_minmax(0,0.85fr)] gap-2 px-4 py-2">
        <section className="grid grid-cols-4 gap-3">
          {[
            ['Аккаунты', String(session.dataset.companies.length)],
            ['Сигналы', String(session.dataset.signals.length)],
            ['SOM', session.artifacts ? money(funnel.somMln) : '—'],
            ['Статус', STATUS_LABEL[session.status]],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] px-3 py-2">
              <div className="text-xs text-[var(--color-muted)]">{label}</div>
              <div className="mt-0.5 text-base font-semibold">{value}</div>
            </div>
          ))}
        </section>

        <section className="grid min-h-0 grid-cols-[1.15fr_1.35fr_1fr] gap-2 overflow-hidden">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-3">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Карта рынка</h2>
              <span className="text-xs text-[var(--color-muted)]">сегмент × регион</span>
            </div>
            <div className="h-24 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnelData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#eadfce" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} width={42} />
                  <Tooltip formatter={(value) => money(Number(value))} />
                  <Bar dataKey="value" fill="#1f4d45" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 overflow-auto">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th className="p-1 text-left font-medium">Сегмент</th>
                    {(['cfo', 'szfo', 'yufo', 'pfo', 'urfo', 'sfo', 'dfo', 'skfo'] as const).map((region) => (
                      <th key={region} className="p-1 text-center font-medium">
                        {REGION_LABEL[region]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(['construction', 'energy', 'manufacturing', 'logistics'] as const).map((industry) => (
                    <tr key={industry}>
                      <td className="p-1">{INDUSTRY_LABEL[industry]}</td>
                      {(['cfo', 'szfo', 'yufo', 'pfo', 'urfo', 'sfo', 'dfo', 'skfo'] as const).map((region) => {
                        const cell = session.artifacts?.cells.find(
                          (item) => item.industry === industry && item.region === region,
                        )
                        const hot = cell?.hot ?? 0
                        const alpha = 0.12 + (hot / maxHot) * 0.7
                        return (
                          <td key={region} className="p-1 text-center">
                            <div
                              className="rounded px-1 py-1 tabular"
                              style={{ background: `rgba(184, 92, 56, ${session.artifacts ? alpha : 0.08})` }}
                              title={cell ? `SOM ${cell.somMln} млн` : 'Запустите разбор'}
                            >
                              {session.artifacts ? hot : '·'}
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Приоритетные возможности</h2>
              <input
                value={session.query}
                onChange={(event) => setSession((current) => ({ ...current, query: event.target.value }))}
                placeholder="Поиск по ленте сигналов"
                className="w-52 rounded border border-[var(--color-line)] bg-white px-2 py-1 text-xs"
              />
            </div>
            {searchHits.length > 0 && (
              <ul className="mb-3 space-y-1 text-xs text-[var(--color-muted)]">
                {searchHits.map((hit) => {
                  const signal = session.dataset.signals.find((item) => item.id === hit.id)
                  return (
                    <li key={hit.id}>
                      {signal ? `${SIGNAL_KIND_LABEL[signal.kind]} · ${signal.title}` : hit.id}
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="min-h-0 flex-1 overflow-auto" data-testid="opportunity-table">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[var(--color-panel)]">
                  {table.getHeaderGroups().map((group) => (
                    <tr key={group.id} className="border-b border-[var(--color-line)]">
                      {group.headers.map((header) => (
                        <th
                          key={header.id}
                          className="cursor-pointer px-2 py-2 font-medium"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.length === 0 && (
                    <tr>
                      <td className="px-2 py-6 text-[var(--color-muted)]" colSpan={5}>
                        Запустите разбор ленты, чтобы получить ранжированный список.
                      </td>
                    </tr>
                  )}
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className={`cursor-pointer border-b border-[var(--color-line)]/70 ${
                        row.original.id === selected?.id ? 'bg-[var(--color-pine-soft)]' : ''
                      }`}
                      onClick={() => setSession((current) => selectOpportunity(current, row.original.id))}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-2 py-2">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {selected && (
              <div className="mt-2 grid shrink-0 grid-cols-4 gap-1">
                {selected.factors.map((factor) => (
                  <div key={factor.key} className="rounded border border-[var(--color-line)] px-2 py-1">
                    <div className="flex justify-between text-[11px]">
                      <span>{factor.label}</span>
                      <span className="tabular font-semibold">{factor.score}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex min-h-0 flex-col overflow-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-3" data-testid="battlecard">
            <h2 className="text-sm font-semibold">Карточка касания</h2>
            {!selectedCard || !selectedCompany || !selected ? (
              <p className="mt-4 text-sm text-[var(--color-muted)]">Карточка появится после разбора выбранного лида.</p>
            ) : (
              <div className="mt-2 space-y-1.5 text-xs leading-5">
                <p><span className="font-semibold">Кто. </span>{selectedCard.who}</p>
                <p><span className="font-semibold">Что. </span>{selectedCard.what}</p>
                <p><span className="font-semibold">Почему. </span>{selectedCard.why}</p>
                <p><span className="font-semibold">Ход. </span>{selectedCard.play}</p>
                <p><span className="font-semibold">Угол. </span>{selectedCard.angle}</p>
                <p className="rounded bg-[var(--color-pine-soft)] p-2">{selectedCard.firstMessage}</p>
                <div>
                  <div className="font-semibold">Цитаты сигналов</div>
                  <ul className="mt-1 space-y-1 text-[var(--color-muted)]">
                    {selectedCard.citations.map((citation) => (
                      <li key={citation.signalId}>
                        {citation.source}: {citation.quote}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-[var(--color-muted)]">
                  {SIZE_LABEL[selectedCompany.size]} · {TRIGGER_LABEL[selected.trigger]} ·{' '}
                  {format(parseISO(session.dataset.asOf), 'd MMMM yyyy', { locale: ru })}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="grid min-h-0 grid-cols-[1.1fr_1fr] gap-2 overflow-hidden">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-3" data-testid="agent-trace">
            <h2 className="text-sm font-semibold">След агента</h2>
            <ol className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-auto text-xs">
              {session.steps.length === 0 && (
                <li className="text-[var(--color-muted)]">След появится после запуска разбора.</li>
              )}
              {session.steps.map((step) => (
                <li key={step.id} className="rounded border border-[var(--color-line)] px-3 py-2">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{step.title}</span>
                    <span className="uppercase tracking-wide text-[10px] text-[var(--color-copper)]">{step.phase}</span>
                  </div>
                  <p className="mt-1 text-[var(--color-muted)]">{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-3" data-testid="routing-board">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Маршрутизация</h2>
              <button
                data-testid="approve-all"
                className="rounded border border-[var(--color-pine)] px-2 py-1 text-xs text-[var(--color-pine)] disabled:opacity-40"
                disabled={!session.artifacts}
                onClick={() => setSession((current) => approveAll(current))}
              >
                Утвердить все
              </button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-4 gap-2 overflow-auto">
              {session.dataset.sellers.map((seller) => {
                const leads = (session.artifacts?.assignments ?? []).filter((item) => item.sellerId === seller.id)
                return (
                  <div key={seller.id} className="rounded border border-[var(--color-line)] p-2 text-xs">
                    <div className="font-medium">{seller.name}</div>
                    <div className="text-[var(--color-muted)]">
                      {REGION_LABEL[seller.territory]} · {leads.length}/{seller.capacity}
                    </div>
                    <ul className="mt-1 space-y-1">
                      {leads.slice(0, 3).map((assignment) => {
                        const opportunity = session.artifacts?.opportunities.find(
                          (item) => item.id === assignment.opportunityId,
                        )
                        const company = opportunity ? companyById.get(opportunity.companyId) : undefined
                        return (
                          <li key={assignment.opportunityId} className="flex items-center justify-between gap-2">
                            <button
                              className="truncate text-left"
                              onClick={() =>
                                opportunity && setSession((current) => selectOpportunity(current, opportunity.id))
                              }
                            >
                              {company?.name ?? assignment.opportunityId}
                            </button>
                            <span className="text-[10px] text-[var(--color-muted)]">{ASSIGNMENT_LABEL[assignment.status]}</span>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )
              })}
            </div>
            {selected && selectedAssignment && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <button
                  data-testid="approve-assignment"
                  className="rounded bg-[var(--color-pine)] px-3 py-1.5 text-white"
                  onClick={() => setSession((current) => approveAssignment(current, selected.id))}
                >
                  Утвердить
                </button>
                <button
                  data-testid="reject-assignment"
                  className="rounded border border-[var(--color-line)] px-3 py-1.5"
                  onClick={() => setSession((current) => rejectAssignment(current, selected.id))}
                >
                  Отклонить
                </button>
                <select
                  data-testid="reassign-seller"
                  className="rounded border border-[var(--color-line)] px-2 py-1.5"
                  value={selectedAssignment.sellerId}
                  onChange={(event) =>
                    setSession((current) => reassignLead(current, selected.id, event.target.value))
                  }
                >
                  {session.dataset.sellers.map((seller) => (
                    <option key={seller.id} value={seller.id}>
                      {seller.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
