import { Download } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { forecastToCsv } from '@/db/csv'
import { openBrowserDatabase, type BrowserEngine } from '@/db/engine-browser'
import { runForecast, runWeekOperations } from '@/db/query'
import { formatWeekRange } from '@/domain/calendar'
import { paramsEqual } from '@/domain/presets'
import { COMPANY } from '@/domain/seed'
import {
  BASELINE_PARAMS,
  type ForecastResult,
  type ScenarioParams,
  type WeekOperation,
} from '@/domain/types'
import { BalanceChart } from '@/features/BalanceChart'
import { ScenarioControls } from '@/features/ScenarioControls'
import { WeekSheet } from '@/features/WeekSheet'
import { WeekTable } from '@/features/WeekTable'
import { downloadText, formatMln, formatWasmSize } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; engine: BrowserEngine }

function verdictText(forecast: ForecastResult, minBalanceRub: number): string {
  if (forecast.summary.firstBreachWeekNo == null) {
    return `Денег хватает: остаток не опускается ниже ${formatMln(minBalanceRub)} млн ₽.`
  }
  const week = forecast.weeks.find((item) => item.weekNo === forecast.summary.firstBreachWeekNo)
  const range = week ? formatWeekRange(week.startDate, week.endDate) : ''
  const firstGap = formatMln(forecast.summary.firstBreachShortfallRub)
  if (forecast.summary.lowestWeekNo !== forecast.summary.firstBreachWeekNo) {
    return `На неделе ${forecast.summary.firstBreachWeekNo} (${range}) не хватает ${firstGap} млн ₽ до минимума. Самая большая нехватка ${formatMln(forecast.summary.shortfallRub)} млн ₽ на неделе ${forecast.summary.lowestWeekNo}.`
  }
  return `На неделе ${forecast.summary.firstBreachWeekNo} (${range}) не хватает ${firstGap} млн ₽ до минимума.`
}

export default function App() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [params, setParams] = useState<ScenarioParams>(BASELINE_PARAMS)
  const [forecast, setForecast] = useState<ForecastResult | null>(null)
  const [baseline, setBaseline] = useState<ForecastResult | null>(null)
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null)
  const [weekOps, setWeekOps] = useState<WeekOperation[]>([])
  const [csvSaved, setCsvSaved] = useState(false)
  const requestId = useRef(0)
  const baselineRef = useRef<ForecastResult | null>(null)

  useEffect(() => {
    let cancelled = false
    openBrowserDatabase()
      .then((engine) => {
        if (!cancelled) setLoad({ status: 'ready', engine })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message =
          error instanceof Error
            ? error.message
            : 'Не удалось запустить DuckDB в браузере'
        setLoad({ status: 'error', message })
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (load.status !== 'ready') return
    const currentId = ++requestId.current
    const engine = load.engine
    ;(async () => {
      try {
        const next = await runForecast(engine, params)
        if (currentId !== requestId.current) return
        const base = baselineRef.current ?? (await runForecast(engine, BASELINE_PARAMS))
        if (currentId !== requestId.current) return
        baselineRef.current = base
        setForecast(next)
        setBaseline(base)
        setCsvSaved(false)
      } catch (error) {
        if (currentId !== requestId.current) return
        const message = error instanceof Error ? error.message : 'Ошибка расчёта'
        setLoad({ status: 'error', message })
      }
    })()
  }, [load, params])

  useEffect(() => {
    if (load.status !== 'ready' || selectedWeek == null || !forecast) return
    if (!paramsEqual(forecast.params, params)) return
    let cancelled = false
    runWeekOperations(load.engine, params, selectedWeek).then((rows) => {
      if (!cancelled) setWeekOps(rows)
    })
    return () => {
      cancelled = true
    }
  }, [load, params, selectedWeek, forecast])

  const stale = forecast != null && !paramsEqual(forecast.params, params)
  const showResult = forecast != null && baseline != null && !stale

  const selectedWeekRow = useMemo(() => {
    if (!forecast || selectedWeek == null) return null
    return forecast.weeks.find((week) => week.weekNo === selectedWeek) ?? null
  }, [forecast, selectedWeek])

  if (load.status === 'loading') {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4">
        <p className="text-sm tracking-wide text-copper uppercase">Каменский литейный двор</p>
        <h1 className="mt-2 text-2xl font-semibold">Загружается расчётный модуль</h1>
        <p className="mt-3 text-muted">
          DuckDB-Wasm читает локальный файл WebAssembly, около 33–38 МБ. Это занимает несколько
          секунд.
        </p>
      </main>
    )
  }

  if (load.status === 'error') {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4">
        <p className="text-sm tracking-wide text-bad uppercase">Расчёт недоступен</p>
        <h1 className="mt-2 text-2xl font-semibold">База не запустилась</h1>
        <p className="mt-3 text-muted" data-testid="load-error">
          {load.message}
        </p>
      </main>
    )
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-panel px-4 py-4 sm:px-6">
        <p className="text-xs tracking-[0.16em] text-copper uppercase">{COMPANY.name}</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Касса на 13 недель</h1>
            <p className="text-sm text-muted">
              28.12.2026 — 28.03.2027 · минимум {formatMln(COMPANY.minBalanceRub)} млн ₽
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            data-testid="download-csv"
            disabled={!showResult}
            onClick={() => {
              if (!forecast) return
              downloadText(
                forecastToCsv(forecast),
                'kassa-13-nedel.csv',
                'text/csv;charset=utf-8',
              )
              setCsvSaved(true)
            }}
          >
            <Download className="h-4 w-4" />
            {csvSaved ? 'CSV сохранён' : 'Скачать CSV'}
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6">
        <section
          className={`rounded-xl border px-4 py-3 ${
            showResult && forecast.summary.firstBreachWeekNo != null
              ? 'border-bad/50 bg-bad/10'
              : 'border-line bg-panel'
          }`}
          data-testid="verdict"
        >
          <p className="text-lg font-medium">
            {showResult
              ? verdictText(forecast, COMPANY.minBalanceRub)
              : 'Пересчитываю остаток по новым условиям…'}
          </p>
          {showResult && forecast.summary.beyondHorizonRub > 0 ? (
            <p className="mt-1 text-sm text-muted" data-testid="beyond-horizon">
              Ушло за горизонт: {formatMln(forecast.summary.beyondHorizonRub)} млн ₽. Эти
              поступления не входят в остаток 13 недель.
            </p>
          ) : null}
        </section>

        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi
            label="На старте"
            value={formatMln(COMPANY.openingBalanceRub)}
            hint="млн ₽"
          />
          <Kpi
            label="Самая низкая точка"
            value={showResult ? formatMln(forecast.summary.lowestClosingRub) : '—'}
            hint={showResult ? `неделя ${forecast.summary.lowestWeekNo}` : 'млн ₽'}
          />
          <Kpi
            label="На конец горизонта"
            value={showResult ? formatMln(forecast.summary.endingRub) : '—'}
            hint="млн ₽"
          />
          <Kpi
            label="Нехватка"
            value={showResult ? formatMln(forecast.summary.shortfallRub) : '—'}
            hint="млн ₽"
          />
        </section>

        <section className="rounded-xl border border-line bg-panel p-3 sm:p-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold">Остаток на конец недели</h2>
            <p className="text-xs text-muted">
              Золотая линия — текущий сценарий, серая — базовый. Модуль{' '}
              {formatWasmSize(load.engine.wasmBytes)}.
            </p>
          </div>
          {showResult ? (
            <BalanceChart
              current={forecast}
              baseline={baseline}
              minBalanceRub={COMPANY.minBalanceRub}
              onSelectWeek={setSelectedWeek}
            />
          ) : (
            <div className="flex h-[280px] items-center justify-center text-sm text-muted sm:h-[360px]">
              Считаю сценарий в DuckDB…
            </div>
          )}
        </section>

        <ScenarioControls params={params} onChange={setParams} />

        {showResult ? (
          <WeekTable
            weeks={forecast.weeks}
            minBalanceRub={COMPANY.minBalanceRub}
            onSelectWeek={setSelectedWeek}
          />
        ) : null}
      </main>

      <WeekSheet
        week={selectedWeekRow}
        operations={weekOps}
        open={selectedWeek != null}
        onOpenChange={(open) => {
          if (!open) setSelectedWeek(null)
        }}
      />
    </div>
  )
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel px-3 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="tabular-money mt-1 text-xl font-semibold">{value}</p>
      <p className="text-xs text-muted">{hint}</p>
    </div>
  )
}
