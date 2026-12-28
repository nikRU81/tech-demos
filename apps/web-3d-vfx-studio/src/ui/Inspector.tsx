import { MATERIAL_LABELS } from '../engine/relight.ts'
import { VFX_LOOKS, VFX_ORDER } from '../engine/presets.ts'
import { VFX_PRESETS } from '../engine/vfx.ts'
import type {
  BlendMode,
  MaterialId,
  StudioDocument,
} from '../engine/types.ts'

export type InspectorTab = 'clouds' | 'water' | 'vfx' | 'relight'

type InspectorProps = {
  open: boolean
  tab: InspectorTab
  document: StudioDocument
  onTab: (tab: InspectorTab) => void
  onToggle: () => void
  onChange: (next: StudioDocument) => void
}

const TABS: { id: InspectorTab; label: string }[] = [
  { id: 'clouds', label: 'Облака и небо' },
  { id: 'water', label: 'Вода и берег' },
  { id: 'vfx', label: 'Частицы VFX' },
  { id: 'relight', label: 'Свет и материалы' },
]

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-300">
      <span className="flex justify-between">
        <span>{label}</span>
        <b className="font-semibold text-slate-100">{value.toFixed(2)}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

export function Inspector({ open, tab, document, onTab, onToggle, onChange }: InspectorProps) {
  return (
    <aside
      className={`absolute top-24 right-3 bottom-3 z-20 flex w-[min(320px,calc(100%-24px))] flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0c121a]/88 shadow-2xl backdrop-blur-md ${open ? '' : 'w-auto'}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        {open ? <strong className="text-sm">Инспектор</strong> : null}
        <button
          type="button"
          className="rounded-md border border-white/15 px-2 py-1 text-xs"
          onClick={onToggle}
        >
          {open ? 'Свернуть' : 'Инспектор'}
        </button>
      </div>
      {open ? (
        <>
          <div className="grid grid-cols-2 gap-1 p-2">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`rounded-md border px-2 py-1 text-left text-[11px] ${tab === item.id ? 'border-amber-300/70 bg-amber-300/10' : 'border-white/10'}`}
                onClick={() => onTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-3 overflow-auto px-3 pb-3">
            {tab === 'clouds' ? (
              <>
                <Slider label="Высота солнца, °" value={document.clouds.sunElevation} min={-5} max={45} step={0.5} onChange={(sunElevation) => onChange({ ...document, clouds: { ...document.clouds, sunElevation } })} />
                <Slider label="Азимут солнца, °" value={document.clouds.sunAzimuth} min={0} max={360} step={1} onChange={(sunAzimuth) => onChange({ ...document, clouds: { ...document.clouds, sunAzimuth } })} />
                <Slider label="Покрытие облаков" value={document.clouds.cloudCoverage} min={0} max={1} step={0.01} onChange={(cloudCoverage) => onChange({ ...document, clouds: { ...document.clouds, cloudCoverage } })} />
                <Slider label="Плотность облаков" value={document.clouds.cloudDensity} min={0.1} max={1.6} step={0.01} onChange={(cloudDensity) => onChange({ ...document, clouds: { ...document.clouds, cloudDensity } })} />
                <Slider label="Скорость ветра" value={document.clouds.windSpeed} min={0} max={1.5} step={0.01} onChange={(windSpeed) => onChange({ ...document, clouds: { ...document.clouds, windSpeed } })} />
                <Slider label="Высота облаков" value={document.clouds.cloudAltitude} min={24} max={80} step={1} onChange={(cloudAltitude) => onChange({ ...document, clouds: { ...document.clouds, cloudAltitude } })} />
              </>
            ) : null}
            {tab === 'water' ? (
              <>
                <Slider label="Амплитуда волн" value={document.water.waveAmplitude} min={0} max={2} step={0.01} onChange={(waveAmplitude) => onChange({ ...document, water: { ...document.water, waveAmplitude } })} />
                <Slider label="Крутизна волн" value={document.water.waveChoppiness} min={0} max={1.6} step={0.01} onChange={(waveChoppiness) => onChange({ ...document, water: { ...document.water, waveChoppiness } })} />
                <Slider label="Скорость волн" value={document.water.waveSpeed} min={0} max={2} step={0.01} onChange={(waveSpeed) => onChange({ ...document, water: { ...document.water, waveSpeed } })} />
                <Slider label="Порог пены" value={document.water.foamThreshold} min={0} max={0.8} step={0.01} onChange={(foamThreshold) => onChange({ ...document, water: { ...document.water, foamThreshold } })} />
                <Slider label="Прозрачность воды" value={document.water.waterClarity} min={0.05} max={1} step={0.01} onChange={(waterClarity) => onChange({ ...document, water: { ...document.water, waterClarity } })} />
                <Slider label="Каустика" value={document.water.causticsIntensity} min={0} max={1.5} step={0.01} onChange={(causticsIntensity) => onChange({ ...document, water: { ...document.water, causticsIntensity } })} />
              </>
            ) : null}
            {tab === 'vfx' ? (
              <>
                <div className="grid grid-cols-1 gap-1">
                  {VFX_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`rounded-md border px-2 py-1 text-left text-xs ${document.vfx.preset === id ? 'border-amber-300/70 bg-amber-300/10' : 'border-white/10'}`}
                      onClick={() => onChange({ ...document, vfx: { ...VFX_LOOKS[id] } })}
                    >
                      {VFX_PRESETS[id].title}
                    </button>
                  ))}
                </div>
                <Slider label="Интенсивность эмиссии" value={document.vfx.emissionRate} min={0} max={280} step={1} onChange={(emissionRate) => onChange({ ...document, vfx: { ...document.vfx, emissionRate } })} />
                <Slider label="Скорость" value={document.vfx.speed} min={0.1} max={10} step={0.05} onChange={(speed) => onChange({ ...document, vfx: { ...document.vfx, speed } })} />
                <Slider label="Турбулентность" value={document.vfx.turbulence} min={0} max={2} step={0.01} onChange={(turbulence) => onChange({ ...document, vfx: { ...document.vfx, turbulence } })} />
                <Slider label="Размер частиц" value={document.vfx.particleSize} min={0.2} max={4} step={0.05} onChange={(particleSize) => onChange({ ...document, vfx: { ...document.vfx, particleSize } })} />
                <Slider label="Время жизни" value={document.vfx.lifetime} min={0.2} max={5} step={0.05} onChange={(lifetime) => onChange({ ...document, vfx: { ...document.vfx, lifetime } })} />
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  Начальный цвет
                  <input type="color" value={document.vfx.colorStart} onChange={(event) => onChange({ ...document, vfx: { ...document.vfx, colorStart: event.target.value } })} />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  Конечный цвет
                  <input type="color" value={document.vfx.colorEnd} onChange={(event) => onChange({ ...document, vfx: { ...document.vfx, colorEnd: event.target.value } })} />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  Режим смешивания
                  <select
                    className="rounded-md border border-white/15 bg-[#10161e] px-2 py-1"
                    value={document.vfx.blendMode}
                    onChange={(event) => onChange({ ...document, vfx: { ...document.vfx, blendMode: event.target.value as BlendMode } })}
                  >
                    <option value="additive">Аддитивный</option>
                    <option value="alpha">Альфа</option>
                  </select>
                </label>
              </>
            ) : null}
            {tab === 'relight' ? (
              <>
                <div className="grid grid-cols-1 gap-1">
                  {(Object.keys(MATERIAL_LABELS) as MaterialId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`rounded-md border px-2 py-1 text-left text-xs ${document.relight.material === id ? 'border-amber-300/70 bg-amber-300/10' : 'border-white/10'}`}
                      onClick={() => onChange({ ...document, relight: { ...document.relight, material: id } })}
                    >
                      {MATERIAL_LABELS[id]}
                    </button>
                  ))}
                </div>
                <Slider label="Экспозиция" value={document.relight.exposure} min={0.3} max={2} step={0.01} onChange={(exposure) => onChange({ ...document, relight: { ...document.relight, exposure } })} />
                <Slider label="Плотность тумана" value={document.relight.fogDensity} min={0} max={0.06} step={0.001} onChange={(fogDensity) => onChange({ ...document, relight: { ...document.relight, fogDensity } })} />
                <Slider label="Ключевой свет" value={document.relight.keyIntensity} min={0} max={2} step={0.01} onChange={(keyIntensity) => onChange({ ...document, relight: { ...document.relight, keyIntensity } })} />
                <Slider label="Заполняющий свет" value={document.relight.fillIntensity} min={0} max={1.5} step={0.01} onChange={(fillIntensity) => onChange({ ...document, relight: { ...document.relight, fillIntensity } })} />
                <Slider label="Контровой свет" value={document.relight.rimIntensity} min={0} max={1.5} step={0.01} onChange={(rimIntensity) => onChange({ ...document, relight: { ...document.relight, rimIntensity } })} />
              </>
            ) : null}
          </div>
        </>
      ) : null}
    </aside>
  )
}
