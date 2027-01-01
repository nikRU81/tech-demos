import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PdfViewer } from './PdfViewer'
import { AuditLog, timed } from './engine/audit'
import { indexExtractedPages } from './engine/clientIndex'
import { buildContextPack } from './engine/contextPack'
import { parseCorpus } from './engine/corpus'
import { auditCovenants } from './engine/covenants'
import { formatNumber } from './engine/numbers'
import { searchCorpus } from './engine/search'
import type { AuditEntry, BBox, Citation, ContextPack, CorpusIndex, CovenantResult, SearchHit } from './engine/types'
import { extractPages, loadPdf } from './pdf'

type Tab = 'tree' | 'search' | 'covenants' | 'pack' | 'log'
type Highlight = { docId: string; page: number; bbox: BBox; tone: 'hit' | 'row' | 'cell' }

const TABS: { id: Tab; label: string }[] = [
  { id: 'tree', label: 'Разделы' },
  { id: 'search', label: 'Поиск' },
  { id: 'covenants', label: 'Ковенанты' },
  { id: 'pack', label: 'Контекст' },
  { id: 'log', label: 'Журнал' },
]

function asset(path: string) {
  return `${import.meta.env.BASE_URL}${path}`
}

function statusLabel(status: CovenantResult['status']) {
  switch (status) {
    case 'pass':
      return 'соблюдён'
    case 'breach':
      return 'нарушен'
    case 'watch':
      return 'нет данных'
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}

export default function App() {
  const [corpus, setCorpus] = useState<CorpusIndex | null>(null)
  const [baseCorpus, setBaseCorpus] = useState<CorpusIndex | null>(null)
  const [docId, setDocId] = useState<string>('')
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(1)
  const [tab, setTab] = useState<Tab>('covenants')
  const [query, setQuery] = useState('Чистый долг EBITDA')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [searchMs, setSearchMs] = useState<number | null>(null)
  const [budget, setBudget] = useState(700)
  const [pack, setPack] = useState<ContextPack | null>(null)
  const [covenants, setCovenants] = useState<CovenantResult[]>([])
  const [highlights, setHighlights] = useState<Highlight[]>([])
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({})
  const [localSource, setLocalSource] = useState<ArrayBuffer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const logRef = useRef(new AuditLog())
  const [entries, setEntries] = useState<AuditEntry[]>([])

  const bumpLog = () => setEntries(logRef.current.list())

  useEffect(() => {
    const started = performance.now()
    fetch(asset('index/corpus.json'))
      .then((response) => {
        if (!response.ok) throw new Error('Индекс не загрузился')
        return response.json()
      })
      .then((data) => {
        const parsed = parseCorpus(data)
        setCorpus(parsed)
        setBaseCorpus(parsed)
        setDocId(parsed.documents[0]?.id ?? '')
        const checks = auditCovenants(parsed)
        setCovenants(checks)
        logRef.current.record(
          'index.load',
          { documents: parsed.documents.length },
          performance.now() - started,
          parsed.documents.reduce((sum, doc) => sum + doc.pages, 0),
          parsed.units.length,
          0,
        )
        logRef.current.record('covenant.audit', { checks: checks.length }, 0.4, 5, checks.length, 0)
        bumpLog()
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Ошибка загрузки'))
  }, [])

  const document = corpus?.documents.find((item) => item.id === docId) ?? corpus?.documents[0]
  const pdfSource = localSource && document?.slug === 'local' ? localSource : document ? asset(document.file) : null

  const onPages = useCallback((pages: number) => setPageCount(pages), [])

  const jump = (citation: Citation, tone: Highlight['tone'] = 'cell') => {
    setDocId(citation.docId)
    setPage(citation.page)
    setHighlights([{ docId: citation.docId, page: citation.page, bbox: citation.bbox, tone }])
    logRef.current.record('cite.jump', { page: citation.page, blockId: citation.blockId }, 0.2, 1, 1, 0)
    bumpLog()
  }

  const runSearch = () => {
    if (!corpus) return
    const { value, latencyMs } = timed(() => searchCorpus(corpus, query, { k: 12, perPageCap: 2 }))
    setHits(value)
    setSearchMs(latencyMs)
    const pages = new Set(value.map((hit) => `${hit.docId}:${hit.page}`)).size
    logRef.current.record('search', { q: query, hits: value.length }, latencyMs, pages, value.length, value.reduce((sum, hit) => sum + Math.ceil(hit.text.length / 4), 0))
    bumpLog()
    const first = value[0]
    if (first) {
      setDocId(first.docId)
      setPage(first.page)
      setHighlights([{ docId: first.docId, page: first.page, bbox: first.bbox, tone: first.kind === 'row' ? 'row' : 'hit' }])
    }
  }

  const runPack = (nextBudget = budget, writeLog = true) => {
    if (!corpus) return
    const { value, latencyMs } = timed(() => buildContextPack(corpus, query, nextBudget))
    setPack(value)
    if (!writeLog) return
    const pages = new Set(value.sections.flatMap((section) => section.blocks.map((block) => block.page))).size
    const nodes = value.sections.reduce((sum, section) => sum + section.blocks.length, 0)
    logRef.current.record('context_pack', { q: query, budget: nextBudget }, latencyMs, pages, nodes, value.usedTokens)
    bumpLog()
  }

  const runCovenants = () => {
    if (!corpus) return
    const { value, latencyMs } = timed(() => auditCovenants(corpus))
    setCovenants(value)
    const citations = value.flatMap((item) => item.inputs.map((input) => input.citation).filter(Boolean))
    logRef.current.record('covenant.audit', { checks: value.length }, latencyMs, new Set(citations.map((item) => item?.page)).size, citations.length, 0)
    bumpLog()
    setTab('covenants')
  }

  const sections = useMemo(() => {
    if (!corpus || !document) return []
    return corpus.sections.filter((section) => section.docId === document.id)
  }, [corpus, document])

  async function onDrop(file: File) {
    const buffer = await file.arrayBuffer()
    const pdf = await loadPdf(buffer.slice(0))
    const pages = await extractPages(pdf)
    const local = indexExtractedPages(file.name, file.name, pages)
    setLocalSource(buffer)
    setCorpus(local)
    setDocId('local')
    setPage(1)
    setHighlights([])
    setHits([])
    setPack(null)
    setCovenants(auditCovenants(local))
    logRef.current.record('client.index', { file: file.name, pages: pages.length }, 0, pages.length, local.units.length, local.corpusTokens)
    bumpLog()
  }

  if (error) {
    return <main className="grid h-full place-items-center text-red-300">{error}</main>
  }
  if (!corpus || !document) {
    return <main className="grid h-full place-items-center text-slate-300">Загрузка индекса…</main>
  }

  const pageRows = corpus.rows.filter((row) => {
    const block = corpus.blocks.find((item) => item.id === row.blockId)
    return block?.docId === document.id && row.page === page
  })
  const visibleHighlights = [
    ...pageRows.map((row) => ({ docId: document.id, page: row.page, bbox: row.bbox, tone: 'row' as const })),
    ...highlights.filter((item) => item.docId === document.id && item.page === page),
  ]

  return (
    <div
      className="flex h-full flex-col"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        const file = event.dataTransfer.files[0]
        if (file) void onDrop(file)
      }}
    >
      <header className="flex items-center justify-between border-b border-[#2a3544] bg-[#151c26] px-4 py-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#8aa0b8]">АО «УралПромХолдинг»</p>
          <h1 className="text-lg font-semibold">Проверка ковенант и отчётности</h1>
        </div>
        <div className="flex items-center gap-2">
          {corpus.documents.map((item) => (
            <button
              key={item.id}
              className={`rounded px-3 py-1.5 text-sm ${item.id === document.id ? 'bg-[#c9842a] text-[#1a140c]' : 'bg-[#243140] text-slate-200'}`}
              onClick={() => {
                setDocId(item.id)
                setPage(1)
                setHighlights([])
              }}
            >
              {item.title.replace(' УралПромХолдинг', '')}
            </button>
          ))}
          {baseCorpus && corpus !== baseCorpus ? (
            <button
              className="rounded bg-[#243140] px-3 py-1.5 text-sm"
              onClick={() => {
                setCorpus(baseCorpus)
                setLocalSource(null)
                setDocId(baseCorpus.documents[0]?.id ?? '')
                setPage(1)
                setCovenants(auditCovenants(baseCorpus))
                setHighlights([])
                setHits([])
                setPack(null)
              }}
            >
              К пакету холдинга
            </button>
          ) : null}
          <label className="cursor-pointer rounded border border-[#3a4b60] px-3 py-1.5 text-sm text-slate-200">
            Открыть PDF
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void onDrop(file)
              }}
            />
          </label>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.15fr)_minmax(380px,0.85fr)]">
        <section className="flex min-h-0 flex-col border-r border-[#2a3544] bg-[#0d1218]">
          <div className="flex items-center justify-between px-4 py-2 text-sm text-slate-300">
            <span>
              {document.title} · стр. {page} / {pageCount}
            </span>
            <div className="flex gap-2">
              <button className="rounded bg-[#243140] px-2 py-1" onClick={() => setPage((value) => Math.max(1, value - 1))}>
                Назад
              </button>
              <button className="rounded bg-[#243140] px-2 py-1" onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>
                Дальше
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-4">
            <PdfViewer source={pdfSource} page={page} overlays={visibleHighlights} onPages={onPages} />
          </div>
        </section>

        <section className="flex min-h-0 flex-col bg-[#151c26]">
          <nav className="flex gap-1 border-b border-[#2a3544] px-3 py-2">
            {TABS.map((item) => (
              <button
                key={item.id}
                className={`rounded px-3 py-1.5 text-sm ${tab === item.id ? 'bg-[#2d3d50] text-white' : 'text-slate-300'}`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 overflow-auto p-3 text-sm">
            {tab === 'tree' ? (
              <ul className="space-y-1">
                {sections.map((section) => {
                  const open = openSections[section.id] ?? section.level === 1
                  const kids = sections.filter((item) => item.parentId === section.id)
                  if (section.parentId && !(openSections[section.parentId] ?? true) && section.level > 1) {
                    const parent = sections.find((item) => item.id === section.parentId)
                    if (parent && !(openSections[parent.id] ?? parent.level === 1)) return null
                  }
                  return (
                    <li key={section.id} style={{ paddingLeft: (section.level - 1) * 12 }}>
                      <button
                        className="flex w-full items-center justify-between rounded px-2 py-1 text-left hover:bg-[#243140]"
                        onClick={() => {
                          if (kids.length) setOpenSections((current) => ({ ...current, [section.id]: !open }))
                          setPage(section.page)
                          const heading = corpus.blocks.find((block) => block.sectionId === section.id && block.kind === 'heading')
                          if (heading) setHighlights([{ docId: heading.docId, page: heading.page, bbox: heading.bbox, tone: 'hit' }])
                          logRef.current.record('section.open', { title: section.title }, 0.3, 1, 1, section.tokens)
                          bumpLog()
                        }}
                      >
                        <span>
                          {kids.length ? (open ? '▾ ' : '▸ ') : ''}
                          {section.title}
                        </span>
                        <span className="text-xs text-slate-400">
                          {section.page}–{section.pageEnd} · {section.tokens} ток.
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : null}

            {tab === 'search' ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    className="flex-1 rounded border border-[#3a4b60] bg-[#10151c] px-3 py-2"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') runSearch()
                    }}
                  />
                  <button className="rounded bg-[#c9842a] px-3 py-2 text-[#1a140c]" onClick={runSearch}>
                    Найти
                  </button>
                </div>
                {searchMs != null ? <p className="text-xs text-slate-400">Поиск {searchMs.toFixed(1)} мс · {hits.length} совпадений</p> : null}
                <ul className="space-y-2">
                  {hits.map((hit) => (
                    <li key={hit.unitId}>
                      <button
                        className="w-full rounded border border-[#2a3544] bg-[#10151c] p-2 text-left hover:border-[#c9842a]"
                        onClick={() =>
                          jump(
                            { docId: hit.docId, blockId: hit.blockId, unitId: hit.unitId, page: hit.page, bbox: hit.bbox, text: hit.text },
                            hit.kind === 'row' ? 'row' : 'hit',
                          )
                        }
                      >
                        <p className="text-xs text-slate-400">
                          стр. {hit.page} · {hit.sectionPath.join(' / ') || hit.context}
                        </p>
                        <p>{hit.text}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {tab === 'covenants' ? (
              <div className="space-y-3">
                <button className="rounded bg-[#c9842a] px-3 py-2 text-[#1a140c]" onClick={runCovenants}>
                  Пересчитать ковенанты
                </button>
                {covenants.map((item) => (
                  <article key={item.id} className="rounded border border-[#2a3544] bg-[#10151c] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-medium">{item.title}</h2>
                        <p className="text-xs text-slate-400">{item.formula}</p>
                      </div>
                      <span className={item.status === 'pass' ? 'text-emerald-400' : item.status === 'breach' ? 'text-red-400' : 'text-amber-300'}>
                        {statusLabel(item.status)}
                      </span>
                    </div>
                    <p className="mt-2">
                      Факт {item.actual == null ? '—' : formatNumber(item.actual, item.unit === 'раз' ? 2 : 0)} {item.unit} · порог{' '}
                      {formatNumber(item.threshold, item.unit === 'раз' ? 2 : 0)} · запас{' '}
                      {item.headroom == null ? '—' : formatNumber(item.headroom, item.unit === 'раз' ? 2 : 0)}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {item.inputs.map((input) => (
                        <li key={input.name}>
                          <button
                            className="text-left text-[#9ec1ea] hover:underline"
                            onClick={() => input.citation && jump(input.citation, 'cell')}
                            disabled={!input.citation}
                          >
                            {input.name}: {input.raw || '—'}
                            {input.citation ? ` · стр. ${input.citation.page}` : ''}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            ) : null}

            {tab === 'pack' ? (
              <div className="space-y-3">
                <label className="block text-xs text-slate-400">
                  Бюджет токенов: {budget}
                  <input
                    type="range"
                    min={200}
                    max={1600}
                    step={50}
                    value={budget}
                    className="mt-2 w-full"
                    onChange={(event) => {
                      const next = Number(event.target.value)
                      setBudget(next)
                      runPack(next, false)
                    }}
                    onPointerUp={() => runPack(budget, true)}
                  />
                </label>
                <button className="rounded bg-[#c9842a] px-3 py-2 text-[#1a140c]" onClick={() => runPack()}>
                  Собрать context_pack
                </button>
                {pack ? (
                  <div className="space-y-2">
                    <p>
                      Выбрано {pack.usedTokens} из {pack.budgetTokens} токенов. Полный корпус {pack.corpusTokens}. Экономия {pack.savedTokens}.
                      Отброшено блоков: {pack.dropped}.
                    </p>
                    {pack.sections.map((section) => (
                      <div key={`${section.docId}-${section.path.join('/')}`} className="rounded border border-[#2a3544] p-2">
                        <p className="text-xs text-slate-400">
                          {corpus.documents.find((item) => item.id === section.docId)?.title ?? section.docId} · {section.path.join(' / ') || 'без раздела'}
                        </p>
                        {section.blocks.map((block) => (
                          <button
                            key={`${block.blockId}-${block.unitId ?? ''}`}
                            className="mt-1 block w-full rounded bg-[#10151c] p-2 text-left hover:outline hover:outline-[#c9842a]"
                            onClick={() => jump(block.citation, block.kind === 'row' ? 'row' : 'hit')}
                          >
                            <span className="text-xs text-slate-400">
                              {corpus.documents.find((item) => item.id === block.citation.docId)?.title ?? ''} · стр. {block.page}
                            </span>
                            <pre className="whitespace-pre-wrap font-sans text-[13px]">{block.text}</pre>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400">Соберите пакет по текущему запросу поиска.</p>
                )}
              </div>
            ) : null}

            {tab === 'log' ? (
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400">
                  <tr>
                    <th className="py-1">Операция</th>
                    <th>мс</th>
                    <th>стр.</th>
                    <th>узлы</th>
                    <th>токены</th>
                    <th>сумма</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.id} className="border-t border-[#2a3544]">
                      <td className="py-1">{entry.tool}</td>
                      <td>{entry.latencyMs.toFixed(1)}</td>
                      <td>{entry.pagesRead}</td>
                      <td>{entry.nodesRead}</td>
                      <td>{entry.tokens}</td>
                      <td>{entry.cumulativeTokens}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  )
}
