import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { compileAssembly } from '@/cad/assembly'
import { clampSpec } from '@/cad/params'
import { formatSpecCode, formatSpecJson } from '@/cad/spec'
import { exportAsciiStl, exportBinaryStl } from '@/cad/stl'
import { DEFAULT_SPEC, SPEC_LIMITS, type CutawayPreset, type TurbineSpec } from '@/cad/types'
import { TurbineViewport } from '@/viewer/TurbineViewport'

function sliderNumber(value: number[]): number {
  return value[0] ?? 0
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

const PRESETS: Array<{ id: CutawayPreset; label: string; cutaway: number; rotorOnly: boolean }> = [
  { id: 'full', label: 'Полная сборка', cutaway: 0, rotorOnly: false },
  { id: 'half', label: 'Разрез 180°', cutaway: 0.5, rotorOnly: false },
  { id: 'quarter', label: 'Разрез 90°', cutaway: 1, rotorOnly: false },
  { id: 'rotor', label: 'Только ротор', cutaway: 0, rotorOnly: true },
]

export default function App() {
  const [spec, setSpec] = useState<TurbineSpec>(DEFAULT_SPEC)
  const [cutaway, setCutaway] = useState(0.5)
  const [explode, setExplode] = useState(0)
  const [spinning, setSpinning] = useState(true)
  const [preset, setPreset] = useState<CutawayPreset>('half')
  const [rotorOnly, setRotorOnly] = useState(false)
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null)
  const [codeOpen, setCodeOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const model = useMemo(() => compileAssembly(spec), [spec])
  const code = useMemo(() => formatSpecCode(model), [model])

  function updateSpec(patch: Partial<TurbineSpec>) {
    setSpec((current) => clampSpec({ ...current, ...patch }))
  }

  function applyPreset(next: CutawayPreset) {
    const item = PRESETS.find((entry) => entry.id === next)
    if (!item) return
    setPreset(item.id)
    setCutaway(item.cutaway)
    setRotorOnly(item.rotorOnly)
  }

  async function copyCode() {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div className="flex min-h-svh flex-col bg-[#0c1218] text-zinc-100 lg:h-svh lg:flex-row">
      <section className="relative min-h-[52vh] flex-1 lg:min-h-0">
        <TurbineViewport
          model={model}
          cutaway={cutaway}
          explode={explode}
          spinning={spinning}
          rpm={spec.rpm}
          rotorOnly={rotorOnly}
          selectedPartId={selectedPartId}
          preset={preset}
        />
        <div className="pointer-events-none absolute left-4 top-4 max-w-sm rounded-xl bg-black/45 px-4 py-3 ring-1 ring-white/10 backdrop-blur">
          <p className="text-[11px] tracking-[0.18em] text-amber-200/80">ДЕТАЛЬ КАК КОД</p>
          <h1 className="mt-1 text-xl font-medium">ГТУ-42 «Альтаир»</h1>
          <p className="mt-1 text-sm text-zinc-300 tabular-nums">
            42 МВт · компрессор {spec.compressorStages} ст. · турбина {spec.turbineStages} ст.
          </p>
        </div>
      </section>

      <aside className="flex w-full flex-col gap-3 overflow-y-auto border-t border-white/10 bg-[#101820] p-3 lg:w-[420px] lg:border-l lg:border-t-0">
        <Card className="bg-[#141d27] text-zinc-100 ring-white/10">
          <CardHeader>
            <CardTitle>Параметры сборки</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <label className="grid gap-1 text-sm">
              <span className="flex justify-between tabular-nums">
                Ступени компрессора <b>{spec.compressorStages}</b>
              </span>
              <Slider
                min={SPEC_LIMITS.compressorStages.min}
                max={SPEC_LIMITS.compressorStages.max}
                step={1}
                value={[spec.compressorStages]}
                onValueChange={(value) => updateSpec({ compressorStages: sliderNumber(value) })}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="flex justify-between tabular-nums">
                Лопатки на ступень <b>{spec.bladesPerStage}</b>
              </span>
              <Slider
                min={SPEC_LIMITS.bladesPerStage.min}
                max={SPEC_LIMITS.bladesPerStage.max}
                step={1}
                value={[spec.bladesPerStage]}
                onValueChange={(value) => updateSpec({ bladesPerStage: sliderNumber(value) })}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="flex justify-between tabular-nums">
                Ступени турбины <b>{spec.turbineStages}</b>
              </span>
              <Slider
                min={SPEC_LIMITS.turbineStages.min}
                max={SPEC_LIMITS.turbineStages.max}
                step={1}
                value={[spec.turbineStages]}
                onValueChange={(value) => updateSpec({ turbineStages: sliderNumber(value) })}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="flex justify-between tabular-nums">
                Диаметр ротора, м <b>{spec.rotorDiameterM.toFixed(2).replace('.', ',')}</b>
              </span>
              <Slider
                min={SPEC_LIMITS.rotorDiameterM.min}
                max={SPEC_LIMITS.rotorDiameterM.max}
                step={0.01}
                value={[spec.rotorDiameterM]}
                onValueChange={(value) => updateSpec({ rotorDiameterM: sliderNumber(value) })}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="flex justify-between tabular-nums">
                Обороты ротора, об/мин <b>{spec.rpm}</b>
              </span>
              <Slider
                min={SPEC_LIMITS.rpm.min}
                max={SPEC_LIMITS.rpm.max}
                step={50}
                value={[spec.rpm]}
                onValueChange={(value) => updateSpec({ rpm: sliderNumber(value) })}
              />
            </label>
            <div className="flex items-center justify-between text-sm">
              <span>Вращение ротора</span>
              <Switch checked={spinning} onCheckedChange={setSpinning} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#141d27] text-zinc-100 ring-white/10">
          <CardHeader>
            <CardTitle>Осевой разрез и взрыв-схема</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <label className="grid gap-1 text-sm">
              <span className="flex justify-between tabular-nums">
                Осевой разрез <b>{Math.round(cutaway * 100)}%</b>
              </span>
              <Slider
                min={0}
                max={100}
                step={1}
                value={[Math.round(cutaway * 100)]}
                onValueChange={(value) => {
                  const next = sliderNumber(value) / 100
                  setCutaway(next)
                  setRotorOnly(false)
                  setPreset(next <= 0.001 ? 'full' : next >= 0.92 ? 'quarter' : 'half')
                }}
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((item) => (
                <Button
                  key={item.id}
                  size="sm"
                  variant={preset === item.id ? 'default' : 'outline'}
                  onClick={() => applyPreset(item.id)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <label className="grid gap-1 text-sm">
              <span className="flex justify-between tabular-nums">
                Взрыв-схема <b>{Math.round(explode * 100)}%</b>
              </span>
              <Slider
                min={0}
                max={100}
                step={1}
                value={[Math.round(explode * 100)]}
                onValueChange={(value) => setExplode(sliderNumber(value) / 100)}
              />
            </label>
          </CardContent>
        </Card>

        <Card className="bg-[#141d27] text-zinc-100 ring-white/10">
          <CardHeader>
            <CardTitle>Спецификация</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <dl className="grid grid-cols-2 gap-2 text-sm tabular-nums">
              <div className="rounded-lg bg-black/25 px-3 py-2">
                <dt className="text-zinc-400">Твёрдых тел</dt>
                <dd className="text-lg">{model.totals.solidCount}</dd>
              </div>
              <div className="rounded-lg bg-black/25 px-3 py-2">
                <dt className="text-zinc-400">Деталей</dt>
                <dd className="text-lg">{model.totals.partCount}</dd>
              </div>
              <div className="rounded-lg bg-black/25 px-3 py-2">
                <dt className="text-zinc-400">Лопаток ротора</dt>
                <dd className="text-lg">{model.totals.rotorBladeCount}</dd>
              </div>
              <div className="rounded-lg bg-black/25 px-3 py-2">
                <dt className="text-zinc-400">Расчётная масса, кг</dt>
                <dd className="text-lg">{model.totals.massKg.toFixed(1).replace('.', ',')}</dd>
              </div>
            </dl>
            <ul className="grid max-h-48 gap-1 overflow-y-auto text-sm">
              {model.parts.map((part) => (
                <li key={part.id}>
                  <button
                    type="button"
                    className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left tabular-nums ${
                      selectedPartId === part.id ? 'bg-sky-500/20' : 'hover:bg-white/5'
                    }`}
                    onClick={() =>
                      setSelectedPartId((current) => (current === part.id ? null : part.id))
                    }
                  >
                    <span>{part.name}</span>
                    <span className="text-zinc-400">{part.massKg.toFixed(1).replace('.', ',')} кг</span>
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Collapsible open={codeOpen} onOpenChange={setCodeOpen}>
          <Card className="bg-[#141d27] text-zinc-100 ring-white/10">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Код сборки</CardTitle>
              <CollapsibleTrigger asChild>
                <Button size="sm" variant="outline">
                  {codeOpen ? 'Скрыть' : 'Показать'}
                </Button>
              </CollapsibleTrigger>
            </CardHeader>
            <CollapsibleContent>
              <CardContent className="grid gap-2">
                <pre className="max-h-56 overflow-auto rounded-lg bg-black/40 p-3 text-xs leading-5 text-amber-100 tabular-nums">
                  {code}
                </pre>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" onClick={() => void copyCode()}>
                    {copied ? 'Скопировано' : 'Копировать'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadBlob(
                        new Blob([formatSpecJson(spec)], { type: 'application/json' }),
                        'gtu-42-altair.json',
                      )
                    }
                  >
                    Экспорт JSON
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadBlob(
                        new Blob([exportBinaryStl(model)], { type: 'application/octet-stream' }),
                        'gtu-42-altair.stl',
                      )
                    }
                  >
                    STL binary
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadBlob(
                        new Blob([exportAsciiStl(model)], { type: 'model/stl' }),
                        'gtu-42-altair-ascii.stl',
                      )
                    }
                  >
                    STL ASCII
                  </Button>
                </div>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      </aside>
    </div>
  )
}
