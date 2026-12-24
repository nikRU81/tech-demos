import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { TreasuryRule } from '@/domain/types'
import { ruleFromCustomLabel } from '@/engine/customRuleParser'
import { makeQuickRule } from '@/state/treasuryReducer'

interface Props {
  rules: TreasuryRule[]
  onToggle: (ruleId: string) => void
  onAdd: (rule: TreasuryRule) => void
}

export function PolicyMemoryPanel({ rules, onToggle, onAdd }: Props) {
  const [customLabel, setCustomLabel] = useState('')

  return (
    <Card>
      <CardHeader>
        <CardTitle>Общая память правил</CardTitle>
        <p className="text-xs text-muted-foreground">
          Правила видят все три агента и пересчитывают очередь при изменении
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            type="button"
            onClick={() => onAdd(makeQuickRule('steel_defer'))}
          >
            Отсрочка поставщику «СтальТрейд» 30 дней
          </Button>
          <Button
            size="sm"
            variant="outline"
            type="button"
            onClick={() => onAdd(makeQuickRule('lower_buffer'))}
          >
            Снизить неснижаемый остаток до 12 млн ₽
          </Button>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const label = customLabel.trim()
            if (!label) return
            onAdd(ruleFromCustomLabel(`rule-custom-${Date.now()}`, label))
            setCustomLabel('')
          }}
        >
          <Input
            placeholder="Новое правило казначейства…"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
          />
          <Button type="submit" variant="secondary">
            Добавить
          </Button>
        </form>
        <ul className="space-y-2">
          {rules.map((rule) => (
            <li
              key={rule.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2"
            >
              <div className="space-y-1">
                <p className="text-sm">{rule.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={rule.active ? 'success' : 'secondary'}>
                    {rule.active ? 'Активно' : 'Отключено'}
                  </Badge>
                  {rule.kind === 'custom_note' ? (
                    <Badge variant="secondary" className="font-normal">
                      Заметка — не применяется автоматически
                    </Badge>
                  ) : null}
                </div>
              </div>
              <Switch checked={rule.active} onCheckedChange={() => onToggle(rule.id)} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}