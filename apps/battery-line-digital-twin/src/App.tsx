import { useCallback, useMemo, useState } from 'react'
import { useSim } from './hooks/useSim.ts'
import { FactoryCanvas } from './scene/FactoryCanvas.tsx'
import type { ScenarioId } from './sim/engine.ts'
import { MODE_LABEL } from './sim/stations.ts'
import type { CameraPreset } from './sim/types.ts'

const SPEEDS = [1, 5, 20, 60]
const SCENARIOS: Array<{ id: ScenarioId; label: string }> = [
  { id: 'nominal', label: 'Штатный режим (60 с)' },
  { id: 'st2-drift', label: 'Деградация СТ-2 (+15% цикла)' },
  { id: 'st3-fault', label: 'Авария лазера СТ-3 (90 с)' },
  { id: 'buffers-3', label: 'Расширение буферов (буфер 3 паллеты)' },
]
const CAMERAS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'iso', label: 'Изометрия' },
  { id: 'top', label: 'Сверху' },
  { id: 'bottleneck', label: 'Крупный план узкого места' },
]

function fmt(value: number, digits = 1): string {
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function clock(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function App() {
  const sim = useSim()
  const [selected, setSelected] = useState(1)
  const [preset, setPreset] = useState<CameraPreset>('iso')
  const onSelect = useCallback((index: number) => setSelected(index), [])
  const station = sim.snap.stations[selected]
  const bottleneck = sim.snap.stations[sim.snap.bottleneckIndex]

  const spark = useMemo(() => {
    const series = sim.snap.throughputSeries
    if (series.length < 2) return ''
    const max = Math.max(...series.map((p) => p.pph), sim.snap.excelPph, 1)
    return series
      .map((p, i) => {
        const x = (i / (series.length - 1)) * 100
        const y = 36 - (p.pph / max) * 32
        return `${x},${y}`
      })
      .join(' ')
  }, [sim.snap.throughputSeries, sim.snap.excelPph])

  return (
    <div className="grid h-screen grid-rows-[auto_auto_minmax(0,1fr)_auto] overflow-hidden bg-[#070b14] text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
        <div>
          <h1 className="text-base font-semibold tracking-tight">
            Цифровой двойник линии сборки тяговых батарей · 6 станций
          </h1>
          <p className="text-[11px] text-slate-400">
            Пакет 480 кг · целевой такт {fmt(sim.snap.targetTaktSec, 0)} с · модельное время {clock(sim.snap.timeSec)} ·
            зерно {sim.snap.seed}
          </p>
        </div>
        <div className="flex gap-2">
          {CAMERAS.map((camera) => (
            <button
              key={camera.id}
              type="button"
              onClick={() => setPreset(camera.id)}
              className={`rounded-md border px-2 py-1 text-xs ${
                preset === camera.id ? 'border-sky-400 bg-sky-950' : 'border-slate-700 bg-slate-900'
              }`}
            >
              {camera.label}
            </button>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-5 gap-2 px-4 py-2">
        <Kpi
          label="Фактический такт"
          value={`${fmt(sim.snap.actualTaktSec)} с`}
          hint={`цель ${fmt(sim.snap.targetTaktSec, 0)} с`}
        />
        <Kpi
          label="Выпуск"
          value={`${fmt(sim.snap.actualPph)} пак/ч`}
          hint={`Расчёт в Excel ${fmt(sim.snap.excelPph)} · Δ ${fmt(sim.snap.excelDeltaPph)}`}
        />
        <Kpi label="OEE" value={`${fmt(sim.snap.oee * 100)} %`} hint="доступность × темп × качество" />
        <Kpi label="Выход годных FPY" value={`${fmt(sim.snap.fpy * 100)} %`} hint={`выпуск ${sim.snap.completed} пак.`} />
        <Kpi
          label="Текущее узкое место"
          value={bottleneck.spec.code}
          hint={`${bottleneck.spec.name} · потери ${fmt(sim.snap.lostPacksPerShift)} пак/смену`}
        />
      </section>

      <main className="grid min-h-0 grid-cols-[1fr_320px] gap-2 px-4">
        <FactoryCanvas snapshot={sim.snap} selected={selected} preset={preset} onSelect={onSelect} />
        <aside className="flex min-h-0 flex-col gap-2 overflow-auto">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
            <div className="mb-2 text-xs uppercase tracking-wide text-slate-500">Станции линии</div>
            <div className="flex flex-col gap-1">
              {sim.snap.stations.map((item, index) => (
                <button
                  key={item.spec.code}
                  type="button"
                  onClick={() => setSelected(index)}
                  className={`rounded-md border px-2 py-1.5 text-left text-xs ${
                    selected === index ? 'border-sky-400 bg-slate-900' : 'border-slate-800 bg-slate-950'
                  }`}
                >
                  <div className="flex justify-between">
                    <span>
                      {item.spec.code} · {MODE_LABEL[item.mode]}
                    </span>
                    <span className="tabular text-slate-400">{fmt(item.liveCycleSec)} с</span>
                  </div>
                  <UtilBar station={item} />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
            <div className="text-xs uppercase tracking-wide text-slate-500">Телеметрия станции</div>
            <h2 className="mt-1 text-sm font-semibold">
              {station.spec.code} · {station.spec.name}
            </h2>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <Item label="Робот" value={station.spec.robot} />
              <Item label="Режим" value={MODE_LABEL[station.mode]} />
              <Item label="Живой цикл" value={`${fmt(station.liveCycleSec)} с`} />
              <Item label="Прогресс" value={`${Math.round(station.cycleProgress * 100)} %`} />
              <Item label="Очередь сверху" value={`${station.queueLen}`} />
              <Item label="Буфер снизу" value={`${station.downstreamLen}`} />
              <Item label="Нагрузка" value={`${station.payloadKg} кг`} />
              <Item label="Поправка цикла" value={`${fmt(station.cycleScale * 100, 0)} %`} />
            </dl>
            <UtilBar station={station} />
            <div className="mt-2 grid grid-cols-4 gap-1 text-[10px] text-slate-400">
              <span>Работа {fmt(station.utilization.work * 100, 0)}%</span>
              <span>Блок {fmt(station.utilization.blocked * 100, 0)}%</span>
              <span>Голод {fmt(station.utilization.starved * 100, 0)}%</span>
              <span>Авария {fmt(station.utilization.fault * 100, 0)}%</span>
            </div>
            <label className="mt-3 block text-xs text-slate-400">
              Поправка скорости станции, %
              <input
                type="range"
                min={70}
                max={160}
                value={Math.round(station.cycleScale * 100)}
                onChange={(e) => sim.setScale(selected, Number(e.target.value) / 100)}
                className="mt-1 w-full"
              />
            </label>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-md bg-rose-700 px-2 py-1.5 text-xs"
                onClick={() => sim.injectFault(selected)}
              >
                Ввести аварию
              </button>
              <button
                type="button"
                className="flex-1 rounded-md bg-slate-800 px-2 py-1.5 text-xs"
                onClick={() => sim.clearFault(selected)}
              >
                Снять аварию
              </button>
            </div>
          </div>
        </aside>
      </main>

      <footer className="border-t border-slate-800 px-4 py-2">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {sim.snap.paused ? (
            <button type="button" className="rounded-md bg-sky-600 px-3 py-1.5 text-xs" onClick={sim.play}>
              Пуск
            </button>
          ) : (
            <button type="button" className="rounded-md bg-slate-700 px-3 py-1.5 text-xs" onClick={sim.pause}>
              Пауза
            </button>
          )}
          <button type="button" className="rounded-md bg-slate-800 px-3 py-1.5 text-xs" onClick={sim.step}>
            Шаг
          </button>
          <button type="button" className="rounded-md bg-slate-800 px-3 py-1.5 text-xs" onClick={sim.reset}>
            Сброс
          </button>
          {SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              onClick={() => sim.setSpeed(speed)}
              className={`rounded-md border px-2 py-1 text-xs ${
                sim.snap.speed === speed ? 'border-sky-400' : 'border-slate-700'
              }`}
            >
              {speed}×
            </button>
          ))}
          <label className="ml-2 text-xs text-slate-400">
            Зерно
            <input
              type="number"
              className="ml-2 w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
              defaultValue={sim.snap.seed}
              onBlur={(e) => sim.setSeed(Number(e.target.value) || 42)}
            />
          </label>
          <label className="text-xs text-slate-400">
            Целевой такт {fmt(sim.snap.targetTaktSec, 0)} с
            <input
              type="range"
              min={45}
              max={80}
              value={sim.snap.targetTaktSec}
              onChange={(e) => sim.setTakt(Number(e.target.value))}
              className="ml-2 align-middle"
            />
          </label>
          <label className="text-xs text-slate-400">
            Буфер {sim.snap.bufferCapacity}
            <input
              type="range"
              min={1}
              max={4}
              value={sim.snap.bufferCapacity}
              onChange={(e) => sim.setBuffer(Number(e.target.value))}
              className="ml-2 align-middle"
            />
          </label>
        </div>
        <div className="mb-2 flex flex-wrap gap-2">
          {SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              onClick={() => {
                sim.scenario(scenario.id)
                if (scenario.id === 'st3-fault') {
                  setSelected(2)
                  setPreset('bottleneck')
                }
                if (scenario.id === 'st2-drift') setSelected(1)
              }}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs"
            >
              {scenario.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
          <div className="w-40 shrink-0 text-[11px] text-slate-500">Выпуск и распространение узкого места</div>
          <svg viewBox="0 0 100 40" className="h-8 flex-1">
            <polyline fill="none" stroke="#38bdf8" strokeWidth="1.2" points={spark} />
          </svg>
        </div>
      </footer>
    </div>
  )
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="tabular text-base font-semibold">{value}</div>
      <div className="text-[11px] text-slate-400">{hint}</div>
    </div>
  )
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-slate-500">{label}</div>
      <div>{value}</div>
    </div>
  )
}

function UtilBar({
  station,
}: {
  station: {
    utilization: { work: number; blocked: number; starved: number; fault: number; rework: number }
  }
}) {
  const u = station.utilization
  return (
    <div className="mt-1 flex h-1.5 overflow-hidden rounded bg-slate-800">
      <div className="bg-sky-400" style={{ width: `${u.work * 100}%` }} />
      <div className="bg-amber-400" style={{ width: `${u.blocked * 100}%` }} />
      <div className="bg-yellow-600" style={{ width: `${u.starved * 100}%` }} />
      <div className="bg-rose-500" style={{ width: `${u.fault * 100}%` }} />
      <div className="bg-violet-400" style={{ width: `${u.rework * 100}%` }} />
    </div>
  )
}
