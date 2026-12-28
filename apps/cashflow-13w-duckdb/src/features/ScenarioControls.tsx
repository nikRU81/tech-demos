import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { matchingPresetId, PRESETS } from '@/domain/presets'
import type { ScenarioParams } from '@/domain/types'

type Props = {
  params: ScenarioParams
  onChange: (params: ScenarioParams) => void
}

export function ScenarioControls({ params, onChange }: Props) {
  const active = matchingPresetId(params)

  return (
    <section className="rounded-xl border border-line bg-panel p-4" data-testid="scenario-controls">
      <div className="mb-4 flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            size="sm"
            variant={active === preset.id ? 'presetActive' : 'preset'}
            data-testid={`preset-${preset.id}`}
            onClick={() => onChange(preset.params)}
          >
            {preset.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <label className="block">
          <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
            <span>Задержка оплат клиентов</span>
            <span className="tabular-money text-copper" data-testid="delay-value">
              {params.delayDays} дн.
            </span>
          </div>
          <Slider
            label="Задержка оплат клиентов"
            testId="slider-delay"
            min={0}
            max={45}
            value={params.delayDays}
            onValueChange={(delayDays) => onChange({ ...params, delayDays })}
          />
        </label>

        <label className="block">
          <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
            <span>Изменение закупок</span>
            <span className="tabular-money text-copper" data-testid="purchase-value">
              {params.purchaseDeltaPct > 0 ? '+' : ''}
              {params.purchaseDeltaPct} %
            </span>
          </div>
          <Slider
            label="Изменение закупок"
            testId="slider-purchase"
            min={-20}
            max={30}
            value={params.purchaseDeltaPct}
            onValueChange={(purchaseDeltaPct) => onChange({ ...params, purchaseDeltaPct })}
          />
        </label>

        <label className="block">
          <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
            <span>Перенос крупного платежа</span>
            <span className="tabular-money text-copper" data-testid="shift-value">
              {params.equipmentShiftWeeks} нед.
            </span>
          </div>
          <Slider
            label="Перенос крупного платежа"
            testId="slider-shift"
            min={0}
            max={8}
            value={params.equipmentShiftWeeks}
            onValueChange={(equipmentShiftWeeks) => onChange({ ...params, equipmentShiftWeeks })}
          />
        </label>
      </div>
    </section>
  )
}
