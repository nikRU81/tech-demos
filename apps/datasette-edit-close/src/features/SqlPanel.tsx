import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SQL_PRESETS } from '@/db/operations'
import { ChevronDown, ChevronRight, Terminal } from 'lucide-react'
import { useState } from 'react'

type Props = {
  sql: string
  result: string
  onSqlChange: (value: string) => void
  onRun: () => void
}

export function SqlPanel({ sql, result, onSqlChange, onRun }: Props) {
  const [open, setOpen] = useState(true)

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <button
          type="button"
          className="flex items-center gap-2 text-left"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <Terminal className="h-4 w-4 text-primary" />
          <CardTitle>SQL-консоль</CardTitle>
        </button>
        <Button size="sm" onClick={onRun} data-testid="sql-run">
          Выполнить
        </Button>
      </CardHeader>
      {open && (
        <CardContent className="space-y-3">
          <SqlPresets onPick={onSqlChange} />
          <textarea
            className="min-h-[88px] w-full rounded-lg border border-border bg-background p-2 font-mono text-xs"
            value={sql}
            onChange={(e) => onSqlChange(e.target.value)}
            spellCheck={false}
            data-testid="sql-input"
          />
          {result && (
            <pre className="max-h-40 overflow-auto rounded-lg bg-muted p-2 font-mono text-[11px]">
              {result}
            </pre>
          )}
        </CardContent>
      )}
    </Card>
  )
}

function SqlPresets({ onPick }: { onPick: (sql: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {SQL_PRESETS.map((preset) => (
        <Button
          key={preset.label}
          variant="outline"
          size="sm"
          type="button"
          onClick={() => onPick(preset.sql)}
        >
          {preset.label}
        </Button>
      ))}
    </div>
  )
}