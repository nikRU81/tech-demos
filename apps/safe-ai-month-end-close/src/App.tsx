import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ruleKindLabel } from '@/engine/contracts'
import { exportStagedJournalCsv } from '@/engine/csv'
import { statusLabel } from '@/engine/materiality'
import { formatInt, formatRub, rublesToKopecks } from '@/engine/money'
import { lineageFor } from '@/engine/posting'
import { defaultCloseInput, runClose } from '@/engine/pipeline'
import { historicalCases, replayKindLabel, runReplay } from '@/engine/replay'
import { applySchemaDrift } from '@/engine/schema'
import { CANONICAL_EXTRACTS, CONTRACT_RULES } from '@/engine/seed'
import { SHADOW_CLOSES } from '@/engine/shadow'
import {
  CLOSE_PERIOD_LABEL,
  GROUP_NAME,
  MATERIALITY_DEFAULT_RUB,
  MATERIALITY_MAX_RUB,
  MATERIALITY_MIN_RUB,
  SUBSIDIARIES,
  type CloseReady,
  type ControllerDecision,
  type JournalLeg,
  type ReplayKind,
  type StagedDocument,
} from '@/engine/types'
import { downloadText } from '@/lib/download'
import { useMemo, useState } from 'react'

type ReplayFilter = 'all' | ReplayKind

function Money({ value }: { value: number }) {
  return <span className="tabular-money">{formatRub(value)}</span>
}

function statusVariant(status: StagedDocument['status']) {
  switch (status) {
    case 'ready':
    case 'approved':
      return 'default' as const
    case 'queued':
      return 'secondary' as const
    case 'rejected':
      return 'destructive' as const
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}

export default function App() {
  const [driftEnabled, setDriftEnabled] = useState(false)
  const [cutoffDate, setCutoffDate] = useState('2026-12-31')
  const [materialityRub, setMaterialityRub] = useState(MATERIALITY_DEFAULT_RUB)
  const [selectedId, setSelectedId] = useState('СФ-1042')
  const [decisions, setDecisions] = useState<Record<string, ControllerDecision>>({})
  const [rejectReason, setRejectReason] = useState('')
  const [lineageLeg, setLineageLeg] = useState<JournalLeg | null>(null)
  const [brokenRule, setBrokenRule] = useState(false)
  const [replayRan, setReplayRan] = useState(false)
  const [replayFilter, setReplayFilter] = useState<ReplayFilter>('all')

  const close = useMemo(
    () =>
      runClose({
        ...defaultCloseInput(),
        driftEnabled,
        cutoffDate,
        materialityKopecks: rublesToKopecks(materialityRub),
        decisions,
      }),
    [driftEnabled, cutoffDate, materialityRub, decisions],
  )

  const extracts = useMemo(
    () => applySchemaDrift(CANONICAL_EXTRACTS, driftEnabled),
    [driftEnabled],
  )

  const replay = useMemo(() => runReplay({ brokenRule }), [brokenRule])
  const cases = useMemo(() => historicalCases(), [])
  const visibleCases = cases.filter((item) => replayFilter === 'all' || item.kind === replayFilter)

  const readyClose = close.phase === 'ready' ? close : null
  const selected =
    readyClose?.documents.find((item) => item.document.id === selectedId) ??
    readyClose?.documents[0] ??
    null

  function decide(documentId: string, status: ControllerDecision['status']) {
    setDecisions((current) => ({
      ...current,
      [documentId]: { status, reason: rejectReason.trim() },
    }))
    setRejectReason('')
  }

  function downloadCsv() {
    if (!readyClose) return
    downloadText(
      exportStagedJournalCsv(readyClose.exportable),
      'provodki_spk_2026-12.csv',
      'text/csv;charset=utf-8',
    )
  }

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">
              Консоль контролёра · закрытие периода
            </p>
            <h1 className="text-lg font-semibold">{GROUP_NAME}</h1>
            <p className="text-sm text-muted-foreground">
              {CLOSE_PERIOD_LABEL} · три дочерних общества · run {close.runId}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" data-testid="erp-write-pill">
              Запись в ERP отключена · только выгрузка проводок
            </Badge>
            {close.phase === 'schema_blocked' ? (
              <Badge variant="destructive" data-testid="tie-out-badge">
                Журнал заблокирован
              </Badge>
            ) : readyClose?.tieOutAll.balanced ? (
              <Badge data-testid="tie-out-badge">Дебет = Кредит</Badge>
            ) : (
              <Badge variant="destructive">Дебет ≠ Кредит</Badge>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-4">
        <PipelineStrip closeReady={readyClose} blocked={close.phase === 'schema_blocked'} />

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Контроль схемы выгрузок</CardTitle>
              <p className="text-sm text-muted-foreground">
                Утренняя проверка канонических колонок по трём файлам ERP
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="schema-drift"
                data-testid="schema-drift-toggle"
                checked={driftEnabled}
                onCheckedChange={(checked) => setDriftEnabled(Boolean(checked))}
              />
              <Label htmlFor="schema-drift">Симулировать сдвиг колонки в выгрузке</Label>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {extracts.map((extract) => {
              const subsidiary = SUBSIDIARIES.find((item) => item.id === extract.subsidiaryId)
              const failed =
                close.phase === 'schema_blocked' &&
                close.schema.subsidiaryId === extract.subsidiaryId
              return (
                <div
                  key={extract.filename}
                  data-testid={`extract-${extract.subsidiaryId}`}
                  className={`rounded-lg border p-3 ${failed ? 'border-destructive bg-destructive/5' : ''}`}
                >
                  <p className="font-medium">{subsidiary?.name}</p>
                  <p className="text-xs text-muted-foreground">{extract.filename}</p>
                  <p className="mt-2 text-xs leading-5">
                    {extract.headers.map((header) => (
                      <span
                        key={header}
                        className={`mr-1 inline-block rounded px-1 ${
                          failed && header === close.schema.actualColumn
                            ? 'bg-destructive text-white'
                            : 'bg-muted'
                        }`}
                      >
                        {header}
                      </span>
                    ))}
                  </p>
                </div>
              )
            })}
          </CardContent>
        </Card>

        {close.phase === 'schema_blocked' ? (
          <div
            data-testid="schema-gate-banner"
            className="rounded-lg border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <p className="font-semibold">Сверка остановлена. Журнал не сформирован.</p>
            <p className="mt-1">{close.schema.message}</p>
            <p className="mt-1">
              Ожидалась колонка «{close.schema.expectedColumn}», в файле стоит «
              {close.schema.actualColumn}».
            </p>
          </div>
        ) : null}

        {readyClose ? (
          <>
            <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
              <ContractsPanel
                cutoffDate={cutoffDate}
                onCutoffChange={setCutoffDate}
                selected={selected}
                documents={readyClose.documents}
                onSelect={setSelectedId}
              />
              <JournalPanel
                close={readyClose}
                materialityRub={materialityRub}
                onMateriality={setMaterialityRub}
                rejectReason={rejectReason}
                onRejectReason={setRejectReason}
                onDecide={decide}
                onDownload={downloadCsv}
                onOpenLineage={setLineageLeg}
                onSelect={setSelectedId}
              />
            </div>

            {selected ? <ExtractionSplit selected={selected} /> : null}
          </>
        ) : (
          <Card>
            <CardContent className="py-8 text-sm text-muted-foreground">
              Журнал появится после восстановления канонической схемы выгрузки.
            </CardContent>
          </Card>
        )}

        <AuditAndReplay
          replayRan={replayRan}
          onRunReplay={() => setReplayRan(true)}
          brokenRule={brokenRule}
          onBrokenRule={setBrokenRule}
          replay={replay}
          replayFilter={replayFilter}
          onReplayFilter={setReplayFilter}
          visibleCases={visibleCases}
        />
      </main>

      <Dialog open={lineageLeg !== null} onOpenChange={(open) => !open && setLineageLeg(null)}>
        <DialogContent className="max-w-md" data-testid="audit-lineage">
          <DialogHeader>
            <DialogTitle>Аудиторский след</DialogTitle>
            <DialogDescription>
              Любую сумму журнала можно проследить до первичного документа и правила договора.
            </DialogDescription>
          </DialogHeader>
          {lineageLeg ? <LineageBody leg={lineageLeg} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function PipelineStrip({
  closeReady,
  blocked,
}: {
  closeReady: CloseReady | null
  blocked: boolean
}) {
  const steps = [
    { label: 'Схема выгрузок', state: blocked ? 'fail' : 'ok' },
    { label: 'Разбор первички', state: blocked ? 'wait' : 'ok' },
    { label: 'Расчёт в копейках', state: blocked ? 'wait' : 'ok' },
    {
      label: 'Очередь контролёра',
      state: blocked ? 'wait' : closeReady && closeReady.queued.length > 0 ? 'queue' : 'ok',
    },
    { label: 'Выгрузка CSV', state: blocked ? 'wait' : 'ok' },
  ] as const

  return (
    <ol className="grid gap-2 md:grid-cols-5" data-testid="pipeline">
      {steps.map((step, index) => (
        <li
          key={step.label}
          className={`rounded-lg border px-3 py-2 text-sm ${
            step.state === 'fail'
              ? 'border-destructive bg-destructive/10 text-destructive'
              : step.state === 'queue'
                ? 'border-amber-300 bg-amber-50'
                : 'bg-card'
          }`}
        >
          <span className="text-xs text-muted-foreground">Шаг {index + 1}</span>
          <p className="font-medium">{step.label}</p>
        </li>
      ))}
    </ol>
  )
}

function ContractsPanel({
  cutoffDate,
  onCutoffChange,
  selected,
  documents,
  onSelect,
}: {
  cutoffDate: string
  onCutoffChange: (value: string) => void
  selected: StagedDocument | null
  documents: StagedDocument[]
  onSelect: (id: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Договоры и допсоглашения</CardTitle>
        <p className="text-sm text-muted-foreground">
          На дату отсечки действует последнее подписанное правило
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="cutoff">Дата отсечки закрытия</Label>
            <Input
              id="cutoff"
              data-testid="cutoff-date"
              type="date"
              value={cutoffDate}
              onChange={(event) => onCutoffChange(event.target.value)}
              className="mt-1 w-44"
            />
          </div>
          {selected ? (
            <p className="text-sm">
              Для {selected.document.counterparty} действует{' '}
              <span className="font-medium">{selected.terms.rule.id}</span>
              {selected.terms.differenceVsBaseKopecks !== 0 ? (
                <>
                  {' '}
                  · отличие от базы <Money value={selected.terms.differenceVsBaseKopecks} />
                </>
              ) : (
                ' · совпадает с базой'
              )}
            </p>
          ) : null}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-2">Код</th>
                <th className="py-1 pr-2">Контрагент</th>
                <th className="py-1 pr-2">Вид</th>
                <th className="py-1 pr-2">С</th>
                <th className="py-1 pr-2">Бонус</th>
                <th className="py-1">Объём</th>
              </tr>
            </thead>
            <tbody>
              {CONTRACT_RULES.map((rule) => {
                const active = selected?.terms.rule.id === rule.id
                return (
                  <tr key={rule.id} className={active ? 'bg-muted font-medium' : ''}>
                    <td className="py-1 pr-2">{rule.id}</td>
                    <td className="py-1 pr-2">{rule.counterparty}</td>
                    <td className="py-1 pr-2">{ruleKindLabel(rule.kind)}</td>
                    <td className="py-1 pr-2">{rule.effectiveFrom}</td>
                    <td className="py-1 pr-2">{(rule.rebateBps / 100).toFixed(2)}%</td>
                    <td className="py-1">{(rule.volumeDiscountBps / 100).toFixed(2)}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="space-y-1">
          {documents.map((item) => (
            <button
              key={item.document.id}
              type="button"
              data-testid={`tx-${item.document.id}`}
              onClick={() => onSelect(item.document.id)}
              className={`flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left text-sm ${
                selected?.document.id === item.document.id ? 'border-primary bg-muted' : ''
              }`}
            >
              <span>
                {item.document.id} · {item.document.counterparty}
              </span>
              <Money value={item.payableKopecks} />
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function JournalPanel({
  close,
  materialityRub,
  onMateriality,
  rejectReason,
  onRejectReason,
  onDecide,
  onDownload,
  onOpenLineage,
  onSelect,
}: {
  close: CloseReady
  materialityRub: number
  onMateriality: (value: number) => void
  rejectReason: string
  onRejectReason: (value: string) => void
  onDecide: (id: string, status: ControllerDecision['status']) => void
  onDownload: () => void
  onOpenLineage: (leg: JournalLeg) => void
  onSelect: (id: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Подготовленные проводки</CardTitle>
        <p className="text-sm text-muted-foreground">
          Порог существенности направляет крупные суммы в очередь контролёра
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <Label>Порог существенности</Label>
            <span className="tabular-money" data-testid="materiality-value">
              {formatRub(rublesToKopecks(materialityRub))}
            </span>
          </div>
          <Slider
            min={MATERIALITY_MIN_RUB}
            max={MATERIALITY_MAX_RUB}
            step={10_000}
            value={[materialityRub]}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value
              if (typeof next === 'number') onMateriality(next)
            }}
            data-testid="materiality-slider"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-md bg-muted px-2 py-1.5">
            К выгрузке: {formatInt(close.exportable.length)}
          </div>
          <div className="rounded-md bg-muted px-2 py-1.5">
            В очереди: {formatInt(close.queued.length)}
          </div>
          <div className="rounded-md bg-muted px-2 py-1.5">
            Дебет: <Money value={close.tieOutExportable.debitKopecks} />
          </div>
          <div className="rounded-md bg-muted px-2 py-1.5">
            Кредит: <Money value={close.tieOutExportable.creditKopecks} />
          </div>
        </div>
        <div className="max-h-72 space-y-2 overflow-auto">
          {close.documents.map((item) => (
            <div key={item.document.id} className="rounded-md border p-2">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  className="text-left text-sm font-medium"
                  onClick={() => onSelect(item.document.id)}
                >
                  {item.document.id}
                </button>
                <Badge variant={statusVariant(item.status)}>{statusLabel(item.status)}</Badge>
              </div>
              <div className="mt-1 space-y-1">
                {item.legs.map((leg) => (
                  <button
                    key={leg.id}
                    type="button"
                    data-testid={`amount-${leg.id}`}
                    onClick={() => onOpenLineage(leg)}
                    className="flex w-full items-center justify-between text-xs hover:underline"
                  >
                    <span>
                      Дт {leg.accountDebit} · Кт {leg.accountCredit}
                    </span>
                    <Money value={leg.amountKopecks} />
                  </button>
                ))}
              </div>
              {item.status === 'queued' ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    data-testid={`approve-${item.document.id}`}
                    onClick={() => onDecide(item.document.id, 'approved')}
                  >
                    Утвердить
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    data-testid={`reject-${item.document.id}`}
                    onClick={() => onDecide(item.document.id, 'rejected')}
                  >
                    Отклонить
                  </Button>
                </div>
              ) : null}
              {item.decision?.reason ? (
                <p className="mt-1 text-xs text-muted-foreground">Основание: {item.decision.reason}</p>
              ) : null}
            </div>
          ))}
        </div>
        <Textarea
          data-testid="reject-reason"
          placeholder="Основание решения контролёра"
          value={rejectReason}
          onChange={(event) => onRejectReason(event.target.value)}
        />
        <Button data-testid="download-csv" onClick={onDownload} className="w-full">
          Скачать утверждённый журнал CSV
        </Button>
      </CardContent>
    </Card>
  )
}

function ExtractionSplit({ selected }: { selected: StagedDocument }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2" data-testid="extraction-split">
      <Card>
        <CardHeader>
          <CardTitle>Разбор первички</CardTitle>
          <p className="text-sm text-muted-foreground">
            Вероятностный слой отдаёт строгий JSON. Суммы дальше не пересчитывает.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <pre className="overflow-auto rounded-md bg-muted p-3 text-xs leading-5 whitespace-pre-wrap">
            {selected.document.rawSnippet}
          </pre>
          <pre className="overflow-auto rounded-md border p-3 text-xs leading-5">
            {JSON.stringify(selected.document.extracted, null, 2)}
          </pre>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Детерминированный расчёт</CardTitle>
          <p className="text-sm text-muted-foreground">
            Целые копейки, правило {selected.terms.rule.id}, округление НДС
          </p>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Row label="Нетто по JSON" value={selected.document.extracted.net_kopecks} />
          <Row label="Ретро-бонус" value={selected.terms.rebateKopecks} />
          <Row label="Скидка за объём" value={selected.terms.volumeDiscountKopecks} />
          <Row label="Нетто после условий" value={selected.netAfterTermsKopecks} />
          <Row label="НДС извлечённый" value={selected.vatExtractedKopecks} />
          <Row label="НДС расчётный" value={selected.vatComputedKopecks} />
          <div className="flex justify-between">
            <span>Корректировка округления</span>
            <Money value={selected.roundingAdjustmentKopecks} />
          </div>
          <Row label="К оплате" value={selected.payableKopecks} />
          <div className="pt-2">
            {selected.legs.every((leg) => Number.isInteger(leg.amountKopecks)) ? (
              <Badge>Дебет = Кредит</Badge>
            ) : (
              <Badge variant="destructive">Дебет ≠ Кредит</Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-3">
      <span>{label}</span>
      <Money value={value} />
    </div>
  )
}

function LineageBody({ leg }: { leg: JournalLeg }) {
  const lineage = lineageFor(leg)
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
      <dt className="text-muted-foreground">run_id</dt>
      <dd>{lineage.runId}</dd>
      <dt className="text-muted-foreground">Коммит</dt>
      <dd>{lineage.commit}</dd>
      <dt className="text-muted-foreground">Источник</dt>
      <dd>{lineage.sourcePointer}</dd>
      <dt className="text-muted-foreground">Правило</dt>
      <dd>{lineage.ruleId}</dd>
      <dt className="text-muted-foreground">Округление</dt>
      <dd>
        <Money value={lineage.roundingAdjustmentKopecks} />
      </dd>
      <dt className="text-muted-foreground">Сумма</dt>
      <dd>
        <Money value={lineage.amountKopecks} />
      </dd>
    </dl>
  )
}

function AuditAndReplay({
  replayRan,
  onRunReplay,
  brokenRule,
  onBrokenRule,
  replay,
  replayFilter,
  onReplayFilter,
  visibleCases,
}: {
  replayRan: boolean
  onRunReplay: () => void
  brokenRule: boolean
  onBrokenRule: (value: boolean) => void
  replay: ReturnType<typeof runReplay>
  replayFilter: ReplayFilter
  onReplayFilter: (value: ReplayFilter) => void
  visibleCases: ReturnType<typeof historicalCases>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Теневой режим и реплей прошлых закрытий</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="shadow">
          <TabsList>
            <TabsTrigger value="shadow" data-testid="tab-shadow">
              Теневой режим
            </TabsTrigger>
            <TabsTrigger value="replay" data-testid="tab-replay">
              Реплей 100 кейсов
            </TabsTrigger>
          </TabsList>
          <TabsContent value="shadow" className="pt-3">
            <div className="grid gap-2 md:grid-cols-4" data-testid="shadow-mode">
              {SHADOW_CLOSES.map((item) => (
                <div key={item.period} className="rounded-lg border p-3">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">
                    Сопоставлено {formatInt(item.matchedLines)} · исключения{' '}
                    {formatInt(item.flaggedExceptions)}
                  </p>
                  <p className="mt-2 text-sm">
                    Необъяснённое расхождение: <Money value={item.unexplainedKopecks} />
                  </p>
                </div>
              ))}
            </div>
          </TabsContent>
          <TabsContent value="replay" className="space-y-3 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button data-testid="run-replay" onClick={onRunReplay}>
                Прогнать регрессию
              </Button>
              <div className="flex items-center gap-2">
                <Switch
                  id="broken-rule"
                  data-testid="broken-rule-toggle"
                  checked={brokenRule}
                  onCheckedChange={(checked) => onBrokenRule(Boolean(checked))}
                />
                <Label htmlFor="broken-rule">Сломать правило допсоглашений</Label>
              </div>
              {(['all', 'partial_payment', 'broken_accrual', 'intercompany'] as const).map(
                (filter) => (
                  <Button
                    key={filter}
                    size="sm"
                    variant={replayFilter === filter ? 'default' : 'outline'}
                    onClick={() => onReplayFilter(filter)}
                  >
                    {filter === 'all' ? 'Все' : replayKindLabel(filter)}
                  </Button>
                ),
              )}
            </div>
            {replayRan ? (
              <div
                data-testid="replay-result"
                className={`rounded-md border px-3 py-2 text-sm ${
                  replay.gateOpen ? 'border-emerald-300 bg-emerald-50' : 'border-destructive bg-destructive/10'
                }`}
              >
                {replay.gateOpen
                  ? `Регрессия пройдена: ${replay.passed}/100. Выкладка правил разрешена.`
                  : `Регрессия не пройдена: ${replay.passed}/100. Выкладка правил заблокирована.`}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                В журнале {formatInt(visibleCases.length)} исторических кейсов. Запустите регрессию
                перед сменой правил.
              </p>
            )}
            <div className="max-h-56 overflow-auto rounded-md border">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1">Кейс</th>
                    <th className="px-2 py-1">Период</th>
                    <th className="px-2 py-1">Вид</th>
                    <th className="px-2 py-1">Эталон</th>
                    <th className="px-2 py-1">Итог</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCases.map((item) => {
                    const result = replay.results.find((row) => row.case.id === item.id)
                    return (
                      <tr key={item.id} className="border-t">
                        <td className="px-2 py-1">{item.id}</td>
                        <td className="px-2 py-1">{item.period}</td>
                        <td className="px-2 py-1">{replayKindLabel(item.kind)}</td>
                        <td className="px-2 py-1">{item.expectedRuleId}</td>
                        <td className="px-2 py-1">
                          {replayRan ? (result?.passed ? 'пройден' : 'сбой') : 'ожидает'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
