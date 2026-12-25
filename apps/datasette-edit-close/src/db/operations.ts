import type { SqlJsDatabase } from './sqlite'
import type { AuditEntry, EditableColumn, JournalEntry } from './types'
import { EDITABLE_COLUMNS } from './types'
import { listJournalEntries, rowToJournal } from './defects'

export type UndoAction =
  | { kind: 'update'; entryId: number; column: EditableColumn; previous: string | number }
  | { kind: 'delete'; row: JournalEntry }
  | { kind: 'sql'; snapshot: Uint8Array }

const NUMERIC_COLUMNS = new Set<EditableColumn>(['amount_debit', 'amount_credit'])

function assertEditableColumn(col: string): EditableColumn {
  if ((EDITABLE_COLUMNS as readonly string[]).includes(col)) {
    return col as EditableColumn
  }
  throw new Error(`Недопустимая колонка: ${col}`)
}

export function appendAudit(db: SqlJsDatabase, action: string, detail: string): void {
  const at = new Date().toISOString()
  db.run('INSERT INTO audit_log (at, action, detail) VALUES (?, ?, ?)', [at, action, detail])
}

export function listAudit(db: SqlJsDatabase): AuditEntry[] {
  const result = db.exec(
    'SELECT id, at, action, detail FROM audit_log ORDER BY id DESC LIMIT 200',
  )
  if (result.length === 0) return []
  return result[0]!.values.map((row: (string | number | Uint8Array | null)[]) => ({
    id: row[0] as number,
    at: String(row[1]),
    action: String(row[2]),
    detail: String(row[3]),
  }))
}

export function markEdited(db: SqlJsDatabase, entryId: number): void {
  db.run('INSERT OR IGNORE INTO edited_entries (entry_id) VALUES (?)', [entryId])
}

export function updateJournalCell(
  db: SqlJsDatabase,
  entryId: number,
  column: EditableColumn,
  rawValue: string,
): { previous: string | number } {
  const col = assertEditableColumn(column)
  const stmt = db.prepare(`SELECT ${col} FROM journal_entries WHERE id = ?`)
  stmt.bind([entryId])
  if (!stmt.step()) {
    stmt.free()
    throw new Error('Проводка не найдена')
  }
  const previous = stmt.get()[0] as string | number
  stmt.free()
  let value: string | number = rawValue
  if (NUMERIC_COLUMNS.has(col)) {
    const parsed = Number(rawValue.replace(/\s/g, '').replace(',', '.'))
    if (Number.isNaN(parsed)) throw new Error('Некорректная сумма')
    value = parsed
  }
  db.run(`UPDATE journal_entries SET ${col} = ? WHERE id = ?`, [value, entryId])
  markEdited(db, entryId)
  appendAudit(db, 'Правка ячейки', `id=${entryId} ${col}: ${String(previous)} → ${String(value)}`)
  return { previous }
}

export function deleteJournalEntry(db: SqlJsDatabase, entryId: number): JournalEntry {
  const stmt = db.prepare(
    `SELECT id, entry_date, document_no, entity, account_debit, account_credit,
            amount_debit, amount_credit, cost_center, analytics, counterparty, comment
     FROM journal_entries WHERE id = ?`,
  )
  stmt.bind([entryId])
  if (!stmt.step()) {
    stmt.free()
    throw new Error('Проводка не найдена')
  }
  const row = rowToJournal(stmt.get() as (string | number)[])
  stmt.free()
  db.run('DELETE FROM journal_entries WHERE id = ?', [entryId])
  db.run('DELETE FROM edited_entries WHERE entry_id = ?', [entryId])
  appendAudit(db, 'Удаление', `id=${entryId} документ ${row.document_no}`)
  return row
}

export function runConsoleSql(db: SqlJsDatabase, sql: string): string {
  const trimmed = sql.trim()
  const upper = trimmed.toUpperCase()
  if (upper.startsWith('SELECT')) {
    const result = db.exec(trimmed)
    if (result.length === 0) return '(пустой результат)'
    return JSON.stringify(result, null, 2)
  }
  db.run(trimmed)
  appendAudit(db, 'SQL', trimmed.slice(0, 500))
  return 'OK'
}

export function exportCsv(db: SqlJsDatabase): string {
  const entries = listJournalEntries(db)
  const headers = [
    'id',
    'entry_date',
    'document_no',
    'entity',
    'account_debit',
    'account_credit',
    'amount_debit',
    'amount_credit',
    'cost_center',
    'analytics',
    'counterparty',
    'comment',
  ]
  const escape = (v: string | number) => {
    const s = String(v)
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
    return s
  }
  const lines = [headers.join(',')]
  for (const e of entries) {
    lines.push(
      [
        e.id,
        e.entry_date,
        e.document_no,
        e.entity,
        e.account_debit,
        e.account_credit,
        e.amount_debit,
        e.amount_credit,
        e.cost_center,
        e.analytics,
        e.counterparty,
        e.comment,
      ]
        .map(escape)
        .join(','),
    )
  }
  return lines.join('\n')
}

export function importCsv(db: SqlJsDatabase, text: string): number {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) throw new Error('CSV пустой')
  const header = lines[0]!.split(',').map((h) => h.trim())
  const required = [
    'entry_date',
    'document_no',
    'entity',
    'account_debit',
    'account_credit',
    'amount_debit',
    'amount_credit',
  ]
  for (const key of required) {
    if (!header.includes(key)) throw new Error(`В CSV нет колонки ${key}`)
  }
  db.run('DELETE FROM journal_entries')
  db.run('DELETE FROM edited_entries')
  db.run('DELETE FROM audit_log')
  let count = 0
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]!
    if (!line.trim()) continue
    const values = parseCsvLine(line)
    const row: Record<string, string> = {}
    header.forEach((h, idx) => {
      row[h] = values[idx] ?? ''
    })
    db.run(
      `INSERT INTO journal_entries (
        entry_date, document_no, entity, account_debit, account_credit,
        amount_debit, amount_credit, cost_center, analytics, counterparty, comment
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.entry_date,
        row.document_no,
        row.entity,
        row.account_debit,
        row.account_credit,
        Number(row.amount_debit),
        Number(row.amount_credit),
        row.cost_center ?? '',
        row.analytics ?? '',
        row.counterparty ?? '',
        row.comment ?? '',
      ],
    )
    count += 1
  }
  appendAudit(db, 'Импорт CSV', `загружено ${count} проводок`)
  return count
}

function parseCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      out.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out
}

export const SQL_PRESETS: { label: string; sql: string }[] = [
  {
    label: 'Показать дубли',
    sql: `SELECT document_no, entity, COUNT(*) AS cnt
FROM journal_entries
GROUP BY entry_date, document_no, entity, account_debit, account_credit,
         amount_debit, amount_credit, cost_center, analytics, counterparty, comment
HAVING cnt > 1`,
  },
  {
    label: 'Удалить точные дубли (оставить min id)',
    sql: `DELETE FROM journal_entries
WHERE id NOT IN (
  SELECT MIN(id) FROM journal_entries
  GROUP BY entry_date, document_no, entity, account_debit, account_credit,
           amount_debit, amount_credit, cost_center, analytics, counterparty, comment
)`,
  },
  {
    label: 'Сдвинуть ноябрь в декабрь',
    sql: `UPDATE journal_entries SET entry_date = '2026-12-01'
WHERE entry_date < '2026-12-01'`,
  },
  {
    label: 'Проставить ЦФО-101 если пусто',
    sql: `UPDATE journal_entries SET cost_center = 'ЦФО-101'
WHERE TRIM(cost_center) = ''`,
  },
]