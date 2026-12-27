import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { CORPUS } from '@/pipeline/corpus'
import { documentFromPaste, findSpans, type TextSpan } from '@/pipeline/extract'
import { comparePlans, defaultConfig, runPipeline } from '@/pipeline/run'
import type {
  OperatorId,
  PipelineConfig,
  PlanMode,
  SourceDoc,
} from '@/pipeline/types'
import { BASELINE_PROMPT, OPTIMIZED_PROMPT } from '@/pipeline/types'
import { buildPipelineYaml, reduceToCsv } from '@/pipeline/yaml'
import { downloadText, formatMoney } from '@/lib/format'

const KIND_LABEL: Record<SourceDoc['kind'], string> = {
  contract: 'Договор',
  act: 'Акт',
  addendum: 'Соглашение',
}

const OPERATOR_META: Record<
  OperatorId,
  { title: string; hint: string }
> = {
  split: { title: 'split', hint: 'Нарезка разделов' },
  map: { title: 'map', hint: 'Извлечение позиций' },
  code_filter: { title: 'code_filter', hint: 'Проверка сумм и дат' },
  unnest: { title: 'unnest', hint: 'Развёртка строк' },
  resolve: { title: 'resolve', hint: 'Склейка дублей' },
  reduce: { title: 'reduce', hint: 'Агрегация по поставщику' },
}

function operatorsFor(plan: PlanMode): OperatorId[] {
  if (plan === 'optimized') {
    return ['split', 'map', 'code_filter', 'unnest', 'resolve', 'reduce']
  }
  return ['map', 'unnest', 'resolve', 'reduce']
}

function HighlightedText({ text, spans }: { text: string; spans: TextSpan[] }) {
  const marks = [...spans].sort((a, b) => a.start - b.start)
  const parts: { text: string; kind?: TextSpan['kind'] }[] = []
  let cursor = 0
  for (const span of marks) {
    if (span.start < cursor) continue
    if (span.start > cursor) parts.push({ text: text.slice(cursor, span.start) })
    parts.push({ text: text.slice(span.start, span.end), kind: span.kind })
    cursor = span.end
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) })

  return (
    <pre className="whitespace-pre-wrap font-sans text-[13px] leading-6 text-foreground">
      {parts.map((part, index) =>
        part.kind ? (
          <mark
            key={`${part.kind}-${index}`}
            className={
              part.kind === 'clause'
                ? 'rounded-sm bg-amber-100 px-0.5 text-foreground'
                : part.kind === 'amount'
                  ? 'rounded-sm bg-emerald-100 px-0.5 text-foreground'
                  : 'rounded-sm bg-sky-100 px-0.5 text-foreground'
            }
          >
            {part.text}
          </mark>
        ) : (
          <span key={`plain-${index}`}>{part.text}</span>
        ),
      )}
    </pre>
  )
}

export default function App() {
  const [docs, setDocs] = useState<SourceDoc[]>(CORPUS)
  const [selectedDocId, setSelectedDocId] = useState(CORPUS[0]?.id ?? '')
  const [plan, setPlan] = useState<PlanMode>('optimized')
  const [operator, setOperator] = useState<OperatorId>('resolve')
  const [config, setConfig] = useState<PipelineConfig>(defaultConfig('optimized'))
  const [yamlOpen, setYamlOpen] = useState(false)
  const [pasteTitle, setPasteTitle] = useState('')
  const [pasteText, setPasteText] = useState('')
  const [copied, setCopied] = useState(false)

  const run = useMemo(() => runPipeline(docs, { ...config, plan }), [docs, config, plan])
  const comparison = useMemo(
    () => comparePlans(docs, config.resolve),
    [docs, config.resolve],
  )
  const yaml = useMemo(() => buildPipelineYaml({ ...config, plan }), [config, plan])
  const selected = docs.find((doc) => doc.id === selectedDocId) ?? docs[0]
  const spans = selected ? findSpans(selected) : []
  const operators = operatorsFor(plan)

  function switchPlan(next: PlanMode) {
    setPlan(next)
    setConfig((prev) => ({
      ...prev,
      plan: next,
      mapPrompt: next === 'optimized' ? OPTIMIZED_PROMPT : BASELINE_PROMPT,
    }))
    setOperator(next === 'optimized' ? 'resolve' : 'reduce')
  }

  function addDocument() {
    if (!pasteText.trim()) return
    const doc = documentFromPaste(pasteTitle, pasteText, docs.length + 1)
    setDocs((prev) => [...prev, doc])
    setSelectedDocId(doc.id)
    setPasteTitle('')
    setPasteText('')
  }

  async function copyYaml() {
    await navigator.clipboard.writeText(yaml)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border bg-card/80 px-5 py-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-serif text-xl tracking-tight">DocETL Студия</p>
            <p className="text-xs text-muted-foreground">Конструктор агентного ETL</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border border-border p-0.5">
              <Button
                data-testid="plan-baseline"
                variant={plan === 'baseline' ? 'default' : 'ghost'}
                onClick={() => switchPlan('baseline')}
              >
                Базовый план
              </Button>
              <Button
                data-testid="plan-optimized"
                variant={plan === 'optimized' ? 'default' : 'ghost'}
                onClick={() => switchPlan('optimized')}
              >
                Оптимизированный план (MOAR)
              </Button>
            </div>
            <Button
              data-testid="toggle-yaml"
              variant="outline"
              onClick={() => setYamlOpen((open) => !open)}
            >
              pipeline.yaml
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Badge variant="outline" data-testid="delta-label">
            {run.deltaLabel}
          </Badge>
          <Badge>Точность {run.metrics.precision}%</Badge>
          <Badge variant="secondary">
            ${run.metrics.costPerThousand.toFixed(2)} / 1k док.
          </Badge>
          <Badge variant="secondary">{run.metrics.latencySec.toFixed(1)} с</Badge>
        </div>
      </header>

      <main className="grid gap-3 p-3 lg:grid-cols-[260px_minmax(0,1fr)_340px]">
        <Card className="min-h-[70vh]">
          <CardHeader>
            <CardTitle>Корпус документов</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ScrollArea className="h-[42vh]">
              <div className="flex flex-col gap-1 pr-2">
                {docs.map((doc) => (
                  <button
                    key={doc.id}
                    data-testid={`doc-${doc.id}`}
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`rounded-md border px-2 py-1.5 text-left text-xs ${
                      selected?.id === doc.id
                        ? 'border-primary bg-primary/5'
                        : 'border-transparent hover:bg-muted'
                    }`}
                  >
                    <div className="font-medium">{doc.title}</div>
                    <div className="text-muted-foreground">{KIND_LABEL[doc.kind]}</div>
                  </button>
                ))}
              </div>
            </ScrollArea>
            <div className="space-y-2 border-t border-border pt-3">
              <Label htmlFor="paste-title">Новый документ</Label>
              <Input
                id="paste-title"
                value={pasteTitle}
                onChange={(event) => setPasteTitle(event.target.value)}
                placeholder="Название"
              />
              <Textarea
                data-testid="paste-text"
                value={pasteText}
                onChange={(event) => setPasteText(event.target.value)}
                placeholder="Вставьте текст договора или акта"
                className="min-h-24"
              />
              <Button data-testid="add-document" className="w-full" onClick={addDocument}>
                Прогнать через конвейер
              </Button>
            </div>
          </CardContent>
        </Card>

        <section className="flex min-w-0 flex-col gap-3">
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-wrap items-stretch gap-1.5">
                {operators.map((id, index) => (
                  <div key={id} className="flex items-center gap-1.5">
                    <button
                      data-testid={`operator-${id}`}
                      onClick={() => setOperator(id)}
                      className={`min-w-[108px] rounded-md border px-2 py-1.5 text-left ${
                        operator === id
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card hover:bg-muted'
                      }`}
                    >
                      <div className="font-mono text-[11px]">{OPERATOR_META[id].title}</div>
                      <div className="text-[11px] opacity-80">{OPERATOR_META[id].hint}</div>
                    </button>
                    {index < operators.length - 1 ? (
                      <span className="text-muted-foreground">→</span>
                    ) : null}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>
                {OPERATOR_META[operator].title} · {OPERATOR_META[operator].hint}
              </CardTitle>
              {operator === 'reduce' ? (
                <Button
                  data-testid="export-csv"
                  variant="outline"
                  onClick={() =>
                    downloadText(reduceToCsv(run.reduce), 'supplier-spend.csv', 'text/csv')
                  }
                >
                  Скачать CSV
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-3">
              {operator === 'map' ? (
                <div className="space-y-2">
                  <Label htmlFor="map-prompt">Промпт оператора</Label>
                  <Textarea
                    id="map-prompt"
                    data-testid="map-prompt"
                    value={config.mapPrompt}
                    onChange={(event) =>
                      setConfig((prev) => ({ ...prev, mapPrompt: event.target.value }))
                    }
                    className="min-h-28 font-mono text-xs"
                  />
                  <pre className="overflow-auto rounded-md bg-muted p-2 font-mono text-[11px]">
{`output.schema:
  supplier: string
  contract_no: string
  date: string
  items: list[{sku, qty, unit, amount, clause}]`}
                  </pre>
                </div>
              ) : null}

              {operator === 'resolve' ? (
                <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
                  <div className="space-y-3">
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <Label>Порог сходства</Label>
                        <span data-testid="threshold-value">
                          {config.resolve.threshold.toFixed(2)}
                        </span>
                      </div>
                      <Slider
                        data-testid="resolve-threshold"
                        min={0.55}
                        max={0.95}
                        step={0.01}
                        value={[config.resolve.threshold]}
                        onValueChange={(value) =>
                          setConfig((prev) => ({
                            ...prev,
                            resolve: {
                              ...prev.resolve,
                              threshold: value[0] ?? prev.resolve.threshold,
                            },
                          }))
                        }
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2 text-xs">
                      Снимать форму ООО/АО
                      <Switch
                        data-testid="toggle-legal"
                        checked={config.resolve.stripLegalForm}
                        onCheckedChange={(checked) =>
                          setConfig((prev) => ({
                            ...prev,
                            resolve: { ...prev.resolve, stripLegalForm: checked },
                          }))
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-xs">
                      Нормализовать дефисы и кавычки
                      <Switch
                        data-testid="toggle-hyphen"
                        checked={config.resolve.normalizeHyphensQuotes}
                        onCheckedChange={(checked) =>
                          setConfig((prev) => ({
                            ...prev,
                            resolve: { ...prev.resolve, normalizeHyphensQuotes: checked },
                          }))
                        }
                      />
                    </label>
                    {plan === 'baseline' ? (
                      <p className="text-xs text-muted-foreground">
                        В базовом плане склейка не применяется. Строки ниже показывают сырые имена.
                      </p>
                    ) : null}
                  </div>
                  <div className="grid gap-2" data-testid="cluster-cards">
                    {run.supplierClusters
                      .filter((cluster) => cluster.variants.length > 1)
                      .map((cluster) => (
                        <div
                          key={cluster.canonical}
                          className="rounded-md border border-border bg-muted/40 p-2 text-xs"
                        >
                          Объединено {cluster.variants.length} варианта → {cluster.canonical}
                          <div className="mt-1 text-muted-foreground">
                            {cluster.variants.join(' · ')}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null}

              <OperatorTable operator={operator} run={run} />
            </CardContent>
          </Card>

          <Card data-testid="plan-compare">
            <CardHeader>
              <CardTitle>Сравнение планов</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <PlanCard
                title="Базовый план"
                active={plan === 'baseline'}
                precision={comparison.baseline.metrics.precision}
                cost={comparison.baseline.metrics.costPerThousand}
                latency={comparison.baseline.metrics.latencySec}
                rows={comparison.baseline.reduce.length}
                note="Один монолитный промпт map → reduce. Вложенные приложения теряются, дубли поставщиков остаются отдельными строками."
              />
              <PlanCard
                title="Оптимизированный план (MOAR)"
                active={plan === 'optimized'}
                precision={comparison.optimized.metrics.precision}
                cost={comparison.optimized.metrics.costPerThousand}
                latency={comparison.optimized.metrics.latencySec}
                rows={comparison.optimized.reduce.length}
                note="Перепись: декомпозиция промпта, проверка сумм и дат в коде, маршрутизация на mini-модель, затем unnest, resolve и reduce."
              />
              <div className="md:col-span-2 rounded-md border border-border p-3 text-xs">
                <p className="font-medium">Дифф операторов</p>
                <p className="mt-1 text-muted-foreground">
                  Базовый: map → reduce. Оптимизированный: split → map → code_filter → unnest →
                  resolve → reduce.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <Card className="min-h-[70vh]">
          <CardHeader>
            <CardTitle>Исходный текст</CardTitle>
          </CardHeader>
          <CardContent>
            {selected ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">{selected.title}</p>
                <ScrollArea className="h-[62vh] rounded-md border border-border p-3">
                  <HighlightedText text={selected.text} spans={spans} />
                </ScrollArea>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </main>

      {yamlOpen ? (
        <div data-testid="yaml-panel" className="border-t border-border bg-card px-4 py-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-medium">pipeline.yaml</p>
            <div className="flex gap-2">
              <Button data-testid="copy-yaml" variant="outline" onClick={() => void copyYaml()}>
                {copied ? 'Скопировано' : 'Копировать YAML'}
              </Button>
              <Button
                data-testid="download-yaml"
                onClick={() => downloadText(yaml, 'pipeline.yaml', 'text/yaml')}
              >
                Скачать pipeline.yaml
              </Button>
              <Button variant="ghost" onClick={() => setYamlOpen(false)}>
                Закрыть
              </Button>
            </div>
          </div>
          <pre className="max-h-72 overflow-auto rounded-md bg-muted p-3 font-mono text-[11px] leading-5">
            {yaml}
          </pre>
        </div>
      ) : null}
    </div>
  )
}

function PlanCard({
  title,
  active,
  precision,
  cost,
  latency,
  rows,
  note,
}: {
  title: string
  active: boolean
  precision: number
  cost: number
  latency: number
  rows: number
  note: string
}) {
  return (
    <div className={`rounded-md border p-3 ${active ? 'border-primary' : 'border-border'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{title}</p>
        {active ? <Badge>Сейчас</Badge> : null}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
      <p className="mt-2 text-xs">
        Точность {precision}% · ${cost.toFixed(2)} / 1k док. · {latency.toFixed(1)} с · {rows} строк
      </p>
    </div>
  )
}

function OperatorTable({
  operator,
  run,
}: {
  operator: OperatorId
  run: ReturnType<typeof runPipeline>
}) {
  switch (operator) {
    case 'split':
      return (
        <SimpleTable
          testId="table-split"
          headers={['Документ', 'Раздел', 'Знаков']}
          rows={run.split.map((row) => [row.title, row.section, String(row.chars)])}
        />
      )
    case 'map':
      return (
        <SimpleTable
          testId="table-map"
          headers={['Документ', 'Контрагент', 'Договор', 'Дата', 'Позиций']}
          rows={run.map.map((row) => [
            row.title,
            row.supplier,
            row.contractNo,
            row.date,
            String(row.items.length),
          ])}
        />
      )
    case 'code_filter':
      return (
        <SimpleTable
          testId="table-filter"
          headers={['Документ', 'Статус']}
          rows={[
            ...run.filtered.map((row) => [row.title, 'принят']),
            ...run.filterDrops.map((drop) => [drop.docId, drop.reason]),
          ]}
        />
      )
    case 'unnest':
      return (
        <SimpleTable
          testId="table-unnest"
          headers={['Контрагент', 'Позиция', 'Сумма', 'Оговорка']}
          rows={run.unnest.map((row) => [
            row.supplier,
            row.sku,
            formatMoney(row.amount),
            row.clause ?? '—',
          ])}
        />
      )
    case 'resolve':
      return (
        <SimpleTable
          testId="table-resolve"
          headers={['Сырое имя', 'Канон', 'Позиция', 'Канон позиции', 'Сумма']}
          rows={run.resolveRows.map((row) => [
            row.supplier,
            row.supplierCanonical,
            row.sku,
            row.skuCanonical,
            formatMoney(row.amount),
          ])}
        />
      )
    case 'reduce':
      return (
        <SimpleTable
          testId="table-reduce"
          headers={['Поставщик', 'Сумма', 'Позиций', 'Оговорки', 'Сводка']}
          rows={run.reduce.map((row) => [
            row.supplier,
            formatMoney(row.totalSpend),
            String(row.itemCount),
            row.flaggedClauses.join('; ') || '—',
            row.summary,
          ])}
        />
      )
    default: {
      const exhaustive: never = operator
      return exhaustive
    }
  }
}

function SimpleTable({
  headers,
  rows,
  testId,
}: {
  headers: string[]
  rows: string[][]
  testId: string
}) {
  return (
    <div className="overflow-auto rounded-md border border-border" data-testid={testId}>
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead className="bg-muted/70">
          <tr>
            {headers.map((header) => (
              <th key={header} className="px-2 py-1.5 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${testId}-${index}`} className="border-t border-border">
              {row.map((cell, cellIndex) => (
                <td
                  key={`${testId}-${index}-${cellIndex}`}
                  className="whitespace-nowrap px-2 py-1.5 align-top"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
