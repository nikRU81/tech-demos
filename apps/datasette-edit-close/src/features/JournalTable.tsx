import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { getDuplicateIds, rowDefectFlags } from '@/db/defects'
import type { SqlJsDatabase } from '@/db/sqlite'
import type { EditableColumn, JournalEntry } from '@/db/types'
import { cn, formatMoney } from '@/lib/utils'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'

const COLUMNS: { key: EditableColumn | 'id'; label: string; width?: string }[] = [
  { key: 'id', label: 'ID', width: 'w-12' },
  { key: 'entry_date', label: 'Дата' },
  { key: 'document_no', label: 'Документ' },
  { key: 'entity', label: 'Организация' },
  { key: 'account_debit', label: 'Счёт Дт', width: 'w-16' },
  { key: 'account_credit', label: 'Счёт Кт', width: 'w-16' },
  { key: 'amount_debit', label: 'Сумма Дт' },
  { key: 'amount_credit', label: 'Сумма Кт' },
  { key: 'cost_center', label: 'ЦФО' },
  { key: 'analytics', label: 'Статья' },
  { key: 'counterparty', label: 'Контрагент' },
  { key: 'comment', label: 'Комментарий' },
]

type Props = {
  db: SqlJsDatabase
  rows: JournalEntry[]
  onSaveCell: (id: number, column: EditableColumn, value: string) => void
  onDelete: (id: number) => void
}

export function JournalTable({ db, rows, onSaveCell, onDelete }: Props) {
  const dupIds = getDuplicateIds(db)
  const [editing, setEditing] = useState<{ id: number; col: EditableColumn } | null>(null)
  const [draft, setDraft] = useState('')

  const startEdit = (row: JournalEntry, col: EditableColumn) => {
    setEditing({ id: row.id, col })
    setDraft(String(row[col]))
  }

  const commit = () => {
    if (!editing) return
    onSaveCell(editing.id, editing.col, draft)
    setEditing(null)
  }

  return (
    <ScrollArea className="h-[min(52vh,520px)] rounded-lg border border-border">
      <table className="w-full min-w-[1100px] text-left text-xs">
        <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur">
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} className={cn('px-2 py-2 font-medium text-muted-foreground', c.width)}>
                {c.label}
              </th>
            ))}
            <th className="w-10 px-2 py-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const flags = rowDefectFlags(row, dupIds)
            const rowWarn = flags.duplicate || flags.imbalance || flags.empty_analytics || flags.period_error
            return (
              <tr
                key={row.id}
                className={cn('border-t border-border/70', rowWarn && 'bg-destructive/5')}
                data-testid={`row-${row.id}`}
              >
                {COLUMNS.map((col) => {
                  if (col.key === 'id') {
                    return (
                      <td key={col.key} className="px-2 py-1.5 text-muted-foreground">
                        {row.id}
                      </td>
                    )
                  }
                  const key = col.key
                  const isEditing = editing?.id === row.id && editing.col === key
                  const cellFlags =
                    (key === 'amount_debit' || key === 'amount_credit') && flags.imbalance
                      ? 'ring-1 ring-destructive/40'
                      : (key === 'cost_center' || key === 'analytics') && flags.empty_analytics
                        ? 'ring-1 ring-warning/50'
                        : key === 'entry_date' && flags.period_error
                          ? 'ring-1 ring-destructive/40'
                          : flags.duplicate
                            ? 'ring-1 ring-destructive/30'
                            : ''
                  const display =
                    key === 'amount_debit' || key === 'amount_credit'
                      ? formatMoney(row[key])
                      : row[key]
                  return (
                    <td
                      key={col.key}
                      className={cn('max-w-[160px] truncate px-2 py-1.5', cellFlags)}
                      onDoubleClick={() => startEdit(row, key)}
                      title="Двойной щелчок для правки"
                    >
                      {isEditing ? (
                        <input
                          className="w-full rounded border border-border bg-background px-1 py-0.5"
                          value={draft}
                          autoFocus
                          onChange={(e) => setDraft(e.target.value)}
                          onBlur={commit}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commit()
                            if (e.key === 'Escape') setEditing(null)
                          }}
                        />
                      ) : (
                        display
                      )}
                    </td>
                  )
                })}
                <td className="px-1 py-1">
                  {flags.duplicate && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => onDelete(row.id)}
                      aria-label="Удалить дубль"
                      data-testid={`delete-${row.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </ScrollArea>
  )
}