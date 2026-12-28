import { OffroadCanvas } from './scene/OffroadCanvas.tsx'
import { useSim } from './hooks/useSim.ts'
import {
  BIOME_LABEL,
  CAMERA_LABEL,
  COURSE_LABEL,
  LOCK_LABEL,
  WEATHER_LABEL,
  WHEEL_LABEL,
} from './ui/labels.ts'
import type { CameraMode, CourseId, TransferCase, WeatherId } from './physics/types.ts'

const CAMERAS: CameraMode[] = ['chase', 'wheel', 'tactical', 'orbit']
const COURSES: CourseId[] = ['mudGully', 'rockPass', 'marshFord']
const WEATHERS: WeatherId[] = ['clear', 'rain', 'storm', 'dusk']
const TRANSFERS: TransferCase[] = ['2H', '4H', '4L']

function fmt(value: number, digits = 1): string {
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export default function App() {
  const sim = useSim()
  const locked = sim.snap.centerLock === 'locked' || sim.snap.rearLock === 'locked'

  return (
    <div className="grid h-screen grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-[#070b10] text-slate-100">
      <header className="border-b border-stone-800 px-3 py-1.5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold tracking-tight">
              Симулятор бездорожья и террамеханики · 4×4
            </h1>
            <p className="text-[11px] text-stone-400">
              Полигон {COURSE_LABEL[sim.snap.course]} · {WEATHER_LABEL[sim.snap.weather]} · модельное время{' '}
              {fmt(sim.snap.time, 1)} с
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {CAMERAS.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => sim.setCameraMode(mode)}
                className={`rounded border px-2 py-1 text-[11px] ${
                  sim.cameraMode === mode ? 'border-amber-400 bg-amber-950' : 'border-stone-700 bg-stone-900'
                }`}
              >
                {CAMERA_LABEL[mode]}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-5">
          <Kpi label="Скорость" value={`${fmt(sim.snap.speedKmh, 1)} км/ч`} />
          <Kpi label="Крен / тангаж" value={`${fmt(sim.snap.rollDeg, 1)}° / ${fmt(sim.snap.pitchDeg, 1)}°`} />
          <Kpi label="Глубина колеи" value={`${fmt(sim.snap.rutDepthCm, 1)} см`} />
          <Kpi label="Тяга / пробуксовка" value={`${fmt(sim.snap.tractionPct, 0)}% / ${fmt(sim.snap.slipPct, 0)}%`} />
          <Kpi
            label="Трансмиссия"
            value={`${sim.snap.transfer}${locked ? ' · Блок' : ''}`}
          />
        </div>
      </header>

      <div className="grid min-h-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative min-h-[280px]">
          <OffroadCanvas
            key={sim.terrainEpoch}
            snapshot={sim.snap}
            terrain={sim.terrain}
            cameraMode={sim.cameraMode}
          />
          <div className="pointer-events-none absolute bottom-3 left-3 rounded bg-stone-950/75 px-2 py-1 text-[11px] text-stone-300">
            WASD или стрелки · автопрогон ведёт машину по полигону
          </div>
        </div>

        <aside className="min-h-0 overflow-auto border-t border-stone-800 bg-stone-950 p-2 lg:border-l lg:border-t-0">
          <div className="grid grid-cols-2 gap-2">
            {sim.snap.wheels.map((wheel) => (
              <div key={wheel.id} className="rounded border border-stone-800 bg-stone-900 p-2">
                <div className="text-xs font-semibold text-amber-200">{WHEEL_LABEL[wheel.id]}</div>
                <div className="mt-1 text-[11px] text-stone-300">ход {fmt(wheel.travelMm, 0)} мм</div>
                <div className="text-[11px] text-stone-300">пробуксовка {fmt(wheel.slipPct, 0)}%</div>
                <div className="text-[11px] text-stone-300">{BIOME_LABEL[wheel.biome]}</div>
                <div className="text-[11px] text-stone-300">μ {fmt(wheel.mu, 2)}</div>
              </div>
            ))}
          </div>

          <label className="mt-3 block text-[11px] text-stone-400">
            Давление в шинах, бар
            <input
              className="mt-1 w-full"
              type="range"
              min={0.8}
              max={2.6}
              step={0.1}
              value={sim.snap.tirePressureBar}
              onChange={(event) => sim.setTirePressure(Number(event.target.value))}
            />
            <span className="tabular text-stone-200">{fmt(sim.snap.tirePressureBar, 1)} бар</span>
          </label>

          <label className="mt-2 block text-[11px] text-stone-400">
            Жёсткость подвески
            <input
              className="mt-1 w-full"
              type="range"
              min={0.55}
              max={1.7}
              step={0.05}
              value={sim.snap.suspensionStiffness}
              onChange={(event) => sim.setSuspension(Number(event.target.value))}
            />
            <span className="tabular text-stone-200">{fmt(sim.snap.suspensionStiffness, 2)}</span>
          </label>

          <div className="mt-3 text-[11px] text-stone-400">Погода</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {WEATHERS.map((weather) => (
              <button
                key={weather}
                type="button"
                onClick={() => sim.setWeather(weather)}
                className={`rounded border px-2 py-1 text-[11px] ${
                  sim.snap.weather === weather ? 'border-sky-400 bg-sky-950' : 'border-stone-700 bg-stone-900'
                }`}
              >
                {WEATHER_LABEL[weather]}
              </button>
            ))}
          </div>

          <div className="mt-3 text-[11px] text-stone-400">Полигон</div>
          <div className="mt-1 flex flex-col gap-1">
            {COURSES.map((course) => (
              <button
                key={course}
                type="button"
                onClick={() => sim.setCourse(course)}
                className={`rounded border px-2 py-1 text-left text-[11px] ${
                  sim.snap.course === course ? 'border-amber-400 bg-amber-950' : 'border-stone-700 bg-stone-900'
                }`}
              >
                {COURSE_LABEL[course]}
              </button>
            ))}
          </div>

          <div className="mt-3 text-[11px] text-stone-400">Раздаточная коробка</div>
          <div className="mt-1 flex gap-1">
            {TRANSFERS.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => sim.setTransfer(mode)}
                className={`flex-1 rounded border px-2 py-1 text-[11px] ${
                  sim.snap.transfer === mode ? 'border-amber-400 bg-amber-950' : 'border-stone-700 bg-stone-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={sim.toggleCenterLock}
              className="rounded border border-stone-700 bg-stone-900 px-2 py-1 text-[11px]"
            >
              Межосевой: {LOCK_LABEL[sim.snap.centerLock]}
            </button>
            <button
              type="button"
              onClick={sim.toggleRearLock}
              className="rounded border border-stone-700 bg-stone-900 px-2 py-1 text-[11px]"
            >
              Задний: {LOCK_LABEL[sim.snap.rearLock]}
            </button>
            <button
              type="button"
              onClick={() => sim.setTransfer('4L')}
              className="rounded border border-stone-700 bg-stone-900 px-2 py-1 text-[11px]"
            >
              4L
            </button>
            <button
              type="button"
              onClick={sim.toggleWinch}
              className={`rounded border px-2 py-1 text-[11px] ${
                sim.snap.winch.engaged ? 'border-amber-400 bg-amber-950' : 'border-stone-700 bg-stone-900'
              }`}
            >
              Лебёдка
            </button>
            <button
              type="button"
              onClick={() => sim.setDriveMode(sim.snap.driveMode === 'autopilot' ? 'manual' : 'autopilot')}
              className={`rounded border px-2 py-1 text-[11px] ${
                sim.snap.driveMode === 'autopilot' ? 'border-emerald-400 bg-emerald-950' : 'border-stone-700 bg-stone-900'
              }`}
            >
              Автопрогон
            </button>
            <button
              type="button"
              onClick={sim.reset}
              className="rounded border border-stone-700 bg-stone-900 px-2 py-1 text-[11px]"
            >
              Сброс
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-4 text-stone-500">
            Ниже давление, шире пятно и меньше осадка в грязи. Ливень снижает сцепление. Блок отдаёт момент колесу с большим μ.
          </p>
        </aside>
      </div>
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-stone-800 bg-stone-900 px-2 py-1">
      <div className="text-[10px] uppercase tracking-wide text-stone-500">{label}</div>
      <div className="tabular text-sm text-stone-100">{value}</div>
    </div>
  )
}
