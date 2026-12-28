import { useMemo, useState } from 'react'
import { PRESET_BRIEFS, presetFor } from './data/presets.ts'
import { parseEvidence } from './domain/parse.ts'
import type {
  AccentId,
  Callout,
  CutawayDocument,
  GroundId,
  SubtractionMode,
  VisualDocument,
  VisualFamily,
} from './domain/types.ts'
import { ACCENTS, FAMILY_LABELS } from './domain/types.ts'
import { auditVisual } from './engine/audit.ts'
import { downloadPng, downloadText, markdownReport, nativeTableClipboard } from './engine/export.ts'
import { routeBrief } from './engine/router.ts'
import { layoutCallouts } from './renderer/cutawayGeometry.ts'
import { renderVisual } from './renderer/index.ts'

const FAMILIES: VisualFamily[] = [
  'hardware-cutaway',
  'svg-small-multiples',
  'architecture-flow',
  'native-table',
]

export default function App() {
  const [family, setFamily] = useState<VisualFamily>('hardware-cutaway')
  const [document, setDocument] = useState<VisualDocument>(() => presetFor('hardware-cutaway'))
  const [brief, setBrief] = useState(PRESET_BRIEFS['hardware-cutaway'])
  const [jsonText, setJsonText] = useState(() => JSON.stringify(presetFor('hardware-cutaway'), null, 2))
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [ground, setGround] = useState<GroundId>('editorial')
  const [accent, setAccent] = useState<AccentId>('oxide')
  const [subtraction, setSubtraction] = useState<SubtractionMode>('after')
  const [routeNote, setRouteNote] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [selectedCalloutId, setSelectedCalloutId] = useState<string | null>('window')

  const visual = useMemo(
    () => renderVisual(document, { ground, accent, subtraction }),
    [document, ground, accent, subtraction],
  )

  const laidOut = document.family === 'hardware-cutaway' ? layoutCallouts(document.callouts) : undefined
  const audit = useMemo(
    () =>
      auditVisual({
        html: visual.html,
        family: document.family,
        laidOutCallouts: laidOut,
      }),
    [visual.html, document.family, laidOut],
  )

  function loadFamily(next: VisualFamily) {
    const preset = presetFor(next)
    setFamily(next)
    setDocument(preset)
    setBrief(PRESET_BRIEFS[next])
    setJsonText(JSON.stringify(preset, null, 2))
    setJsonError(null)
    setRouteNote(null)
    setSelectedCalloutId(preset.family === 'hardware-cutaway' ? preset.callouts[0]?.id ?? null : null)
  }

  function applyJson(next: string) {
    setJsonText(next)
    try {
      const parsed = parseEvidence(next)
      setDocument(parsed)
      setFamily(parsed.family)
      setJsonError(null)
    } catch (error) {
      setJsonError(error instanceof Error ? error.message : 'JSON не разобрался.')
    }
  }

  function runRouter() {
    const result = routeBrief(brief)
    setRouteNote(`${FAMILY_LABELS[result.family]}. ${result.reason}`)
    if (result.family !== 'skip-prose-only') {
      loadFamily(result.family)
      setBrief(brief)
      setRouteNote(`${FAMILY_LABELS[result.family]}. ${result.reason}`)
    } else {
      const prose = presetFor('skip-prose-only')
      setFamily('skip-prose-only')
      setDocument(prose)
      setJsonText(JSON.stringify(prose, null, 2))
    }
  }

  function updateCutaway(mutator: (current: CutawayDocument) => CutawayDocument) {
    if (document.family !== 'hardware-cutaway') {
      return
    }
    const next = mutator(document)
    setDocument(next)
    setJsonText(JSON.stringify(next, null, 2))
  }

  async function copyMarkdown() {
    const markdown = markdownReport(document, visual)
    try {
      await navigator.clipboard.writeText(markdown)
      setStatus('Markdown-отчёт скопирован.')
    } catch {
      setStatus('Буфер обмена недоступен. Скачайте standalone HTML.')
    }
  }

  async function copyTable(kind: 'markdown' | 'html') {
    if (document.family !== 'native-table') {
      return
    }
    const payload = nativeTableClipboard(document)
    await navigator.clipboard.writeText(kind === 'markdown' ? payload.markdown : payload.html)
    setStatus(kind === 'markdown' ? 'Markdown таблицы скопирован.' : 'HTML таблицы скопирован.')
  }

  const selectedCallout =
    document.family === 'hardware-cutaway'
      ? document.callouts.find((item) => item.id === selectedCalloutId) ?? document.callouts[0]
      : null

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f4f5f6] text-[#111111]">
      <header className="border-b border-[#d8dce0] bg-white px-4 py-2">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] tracking-[0.08em] text-[#575b5f]">Subtractive Visuals</p>
            <h1 className="text-[20px] font-medium leading-tight">Студия визуализации исследований</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {FAMILIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => loadFamily(item)}
                className={`border px-3 py-1.5 text-[12px] ${
                  family === item ? 'border-[#111111] bg-[#111111] text-white' : 'border-[#d8dce0] bg-white'
                }`}
              >
                {FAMILY_LABELS[item]}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-px overflow-hidden bg-[#d8dce0] lg:grid-cols-[250px_minmax(0,1fr)_240px]">
        <section className="flex flex-col gap-3 overflow-y-auto bg-white p-3">
          <label className="text-[12px] text-[#575b5f]">
            Бриф и свидетельства
            <textarea
              value={brief}
              onChange={(event) => setBrief(event.target.value)}
              className="mt-1 h-28 w-full resize-none border border-[#d8dce0] p-2 text-[12px] leading-5"
            />
          </label>
          <button type="button" onClick={runRouter} className="border border-[#111111] px-3 py-1.5 text-[12px]">
            Разобрать бриф
          </button>
          {routeNote ? <p className="text-[12px] leading-5 text-[#575b5f]">{routeNote}</p> : null}

          <label className="text-[12px] text-[#575b5f]">
            Инспектор свидетельств
            <textarea
              value={jsonText}
              onChange={(event) => applyJson(event.target.value)}
              spellCheck={false}
              className="mt-1 h-36 w-full resize-none border border-[#d8dce0] p-2 font-mono text-[11px] leading-4"
            />
          </label>
          {jsonError ? <p className="text-[12px] text-[#b42318]">{jsonError}</p> : null}

          {document.family === 'hardware-cutaway' ? (
            <CutawayControls
              document={document}
              selected={selectedCallout}
              onSelect={setSelectedCalloutId}
              onChange={updateCutaway}
            />
          ) : null}

          {document.family === 'native-table' ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => copyTable('markdown')} className="border border-[#d8dce0] px-2 py-1 text-[12px]">
                Копировать Markdown
              </button>
              <button type="button" onClick={() => copyTable('html')} className="border border-[#d8dce0] px-2 py-1 text-[12px]">
                Копировать HTML
              </button>
            </div>
          ) : null}
        </section>

        <section className="flex flex-col overflow-hidden bg-[#eceef0] p-3">
          <div className="mb-3 flex flex-wrap items-center gap-3 text-[12px]">
            <button
              type="button"
              onClick={() => setGround(ground === 'editorial' ? 'keynote' : 'editorial')}
              className="border border-[#d8dce0] bg-white px-2 py-1"
            >
              {ground === 'editorial' ? 'Грунт #FFFFFF' : 'Грунт #0B0D11'}
            </button>
            <div className="flex gap-1">
              {ACCENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => setAccent(item.id)}
                  className={`h-6 w-6 border ${accent === item.id ? 'border-[#111111]' : 'border-[#d8dce0]'}`}
                  style={{ background: item.hex }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSubtraction(subtraction === 'after' ? 'before' : 'after')}
              className="border border-[#111111] bg-white px-2 py-1"
            >
              {subtraction === 'after' ? 'После вычитания (Research Visuals)' : 'Режим до вычитания (типичный слайд)'}
            </button>
          </div>
          <div className="flex flex-1 items-start justify-center overflow-auto">
            <div className="h-[480px] w-[720px] overflow-hidden">
              <iframe
                title="Холст визуала"
                srcDoc={visual.html}
                className="h-[640px] w-[960px] origin-top-left scale-[0.75] border border-[#d8dce0] bg-white"
              />
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3 overflow-y-auto bg-white p-3">
          <div>
            <p className="text-[12px] text-[#575b5f]">Аудит вычитания</p>
            <p className="text-[28px] font-medium tabular-nums">
              {audit.score}/{audit.total}
            </p>
          </div>
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {audit.checks.map((check) => (
              <li key={check.id} className="border-b border-[#d8dce0] pb-1">
                <p className="text-[11px] leading-4">
                  <span className={check.pass ? 'text-[#1f6b4a]' : 'text-[#b42318]'}>{check.pass ? 'Готово' : 'Сбой'}</span>
                  {' · '}
                  {check.label}
                </p>
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 flex-col gap-2">
            <button
              type="button"
              className="w-full border border-[#111111] px-3 py-1.5 text-[12px]"
              onClick={() => downloadText(`01_${visual.slug}.html`, visual.html, 'text/html;charset=utf-8')}
            >
              Скачать standalone HTML
            </button>
            <button
              type="button"
              className="w-full border border-[#d8dce0] px-3 py-1.5 text-[12px]"
              onClick={() => downloadText(`01_${visual.slug}.svg`, visual.svg, 'image/svg+xml;charset=utf-8')}
            >
              Скачать SVG
            </button>
            <button
              type="button"
              className="w-full border border-[#d8dce0] px-3 py-1.5 text-[12px]"
              onClick={() => {
                void downloadPng(visual).then(
                  () => setStatus('PNG 2× сохранён, 1920×1280.'),
                  (error: unknown) => setStatus(error instanceof Error ? error.message : 'PNG не собрался.'),
                )
              }}
            >
              Скачать PNG 2×
            </button>
            <button type="button" className="w-full border border-[#d8dce0] px-3 py-1.5 text-[12px]" onClick={() => void copyMarkdown()}>
              Копировать Markdown-отчёт
            </button>
            {status ? <p className="text-[12px] text-[#575b5f]">{status}</p> : null}
          </div>
        </section>
      </main>
    </div>
  )
}

function CutawayControls(props: {
  document: CutawayDocument
  selected: Callout | null
  onSelect: (id: string) => void
  onChange: (mutator: (current: CutawayDocument) => CutawayDocument) => void
}) {
  const { document, selected, onSelect, onChange } = props
  return (
    <div className="space-y-3">
      <p className="text-[12px] text-[#575b5f]">Слои разреза</p>
      <div className="flex flex-wrap gap-2">
        {document.layers.map((layer) => (
          <label key={layer.id} className="flex items-center gap-1 text-[12px]">
            <input
              type="checkbox"
              checked={layer.visible}
              onChange={() =>
                onChange((current) => ({
                  ...current,
                  layers: current.layers.map((item) =>
                    item.id === layer.id ? { ...item, visible: !item.visible } : item,
                  ),
                }))
              }
            />
            {layer.label}
          </label>
        ))}
      </div>
      <p className="text-[12px] text-[#575b5f]">Выноски</p>
      <div className="flex flex-wrap gap-1">
        {document.callouts.map((callout) => (
          <button
            key={callout.id}
            type="button"
            onClick={() => onSelect(callout.id)}
            className={`border px-2 py-1 text-[11px] ${
              selected?.id === callout.id ? 'border-[#111111]' : 'border-[#d8dce0]'
            }`}
          >
            {callout.label}
          </button>
        ))}
      </div>
      {selected ? (
        <div className="grid grid-cols-2 gap-2 text-[12px]">
          <label className="col-span-2">
            Подпись
            <input
              value={selected.label}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  callouts: current.callouts.map((item) =>
                    item.id === selected.id ? { ...item, label: event.target.value } : item,
                  ),
                }))
              }
              className="mt-1 w-full border border-[#d8dce0] px-2 py-1"
            />
          </label>
          <label className="col-span-2">
            Пояснение
            <input
              value={selected.detail}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  callouts: current.callouts.map((item) =>
                    item.id === selected.id ? { ...item, detail: event.target.value } : item,
                  ),
                }))
              }
              className="mt-1 w-full border border-[#d8dce0] px-2 py-1"
            />
          </label>
          <label>
            Цель X
            <input
              type="number"
              value={selected.target.x}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  callouts: current.callouts.map((item) =>
                    item.id === selected.id
                      ? { ...item, target: { ...item.target, x: Number(event.target.value) } }
                      : item,
                  ),
                }))
              }
              className="mt-1 w-full border border-[#d8dce0] px-2 py-1"
            />
          </label>
          <label>
            Цель Y
            <input
              type="number"
              value={selected.target.y}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  callouts: current.callouts.map((item) =>
                    item.id === selected.id
                      ? { ...item, target: { ...item.target, y: Number(event.target.value) } }
                      : item,
                  ),
                }))
              }
              className="mt-1 w-full border border-[#d8dce0] px-2 py-1"
            />
          </label>
          <button
            type="button"
            className="col-span-2 border border-[#d8dce0] px-2 py-1"
            onClick={() =>
              onChange((current) => ({
                ...current,
                callouts: [
                  ...current.callouts,
                  {
                    id: `callout-${current.callouts.length + 1}`,
                    label: 'Новая цель',
                    detail: 'Уточните слой',
                    target: { x: 480, y: 300 },
                    side: current.callouts.length % 2 === 0 ? 'left' : 'right',
                  },
                ],
              }))
            }
          >
            Добавить выноску
          </button>
        </div>
      ) : null}
    </div>
  )
}
