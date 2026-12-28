import { parseCsvRecords, parseFiniteAmount, withCsvBom } from './csv'
import type { SqlJsDatabase } from './sqlite'
import { parseConsoleSql } from './sql-guard'
import type { AuditEntry, EditableColumn, JournalEntry } from './types'
import { EDITABLE_COLUMNS } from './types'
import { listJournalEntries, rowToJournal } from './defects'

export type UndoAction =
  | { kind: 'update'; entryId: number; column: EditableColumn; previous: string | number }
  | { kind: 'delete'; row: JournalEntry }
  | { kind: 'sql'; snapshot: Uint8Array }

const NUMERIC_COLUMNS = new Set<EditableColumn>(['amount_debit', 'amount_credit'])

const CSV_REQUIRED = [
  'entry_date',
  'document_no',
  'entity',
  'account_debit',
  'account_credit',
  'amount_debit',
  'amount_credit',
] as const

type CsvInsertRow = {
  entry_date: string
  document_no: string
  entity: string
  account_debit: string
  account_credit: string
  amount_debit: number
  amount_credit: number
  cost_center: string
  analytics: string
  counterparty: string
  comment: string
}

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
    value = parseFiniteAmount(rawValue, col)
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

export type ConsoleSqlResult = {
  output: string
  mutated: boolean
}

export function runConsoleSql(db: SqlJsDatabase, sql: string): ConsoleSqlResult {
  const parsed = parseConsoleSql(sql)
  if (!parsed.ok) {
    throw new Error(parsed.message)
  }

  if (parsed.readOnly) {
    const result = db.exec(parsed.sql)
    if (result.length === 0) return { output: '(пустой результат)', mutated: false }
    return { output: JSON.stringify(result, null, 2), mutated: false }
  }

  db.run(parsed.sql)
  appendAudit(db, 'SQL', parsed.sql.slice(0, 500))
  return { output: 'OK', mutated: true }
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
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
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
  return withCsvBom(lines.join('\n'))
}

export function parseCsvForImport(text: string): CsvInsertRow[] {
  const records = parseCsvRecords(text)
  if (records.length < 2) throw new Error('CSV пустой')
  const header = records[0]!.map((h) => h.trim())
  for (const key of CSV_REQUIRED) {
    if (!header.includes(key)) throw new Error(`В CSV нет колонки ${key}`)
  }

  const rows: CsvInsertRow[] = []
  for (let i = 1; i < records.length; i++) {
    const values = records[i]!
    if (values.every((cell) => cell.trim() === '')) continue
    const row: Record<string, string> = {}
    header.forEach((h, idx) => {
      row[h] = values[idx] ?? ''
    })
    for (const key of CSV_REQUIRED) {
      if (!String(row[key] ?? '').trim()) {
        throw new Error(`Строка ${i + 1}: пустое обязательное поле ${key}`)
      }
    }
    rows.push({
      entry_date: row.entry_date!,
      document_no: row.document_no!,
      entity: row.entity!,
      account_debit: row.account_debit!,
      account_credit: row.account_credit!,
      amount_debit: parseFiniteAmount(row.amount_debit!, 'amount_debit'),
      amount_credit: parseFiniteAmount(row.amount_credit!, 'amount_credit'),
      cost_center: row.cost_center ?? '',
      analytics: row.analytics ?? '',
      counterparty: row.counterparty ?? '',
      comment: row.comment ?? '',
    })
  }
  return rows
}

export function importCsv(db: SqlJsDatabase, text: string): number {
  const validated = parseCsvForImport(text)

  db.run('BEGIN')
  try {
    db.run('DELETE FROM journal_entries')
    db.run('DELETE FROM edited_entries')
    db.run('DELETE FROM audit_log')
    for (const row of validated) {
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
          row.amount_debit,
          row.amount_credit,
          row.cost_center,
          row.analytics,
          row.counterparty,
          row.comment,
        ],
      )
    }
    appendAudit(db, 'Импорт CSV', `загружено ${validated.length} проводок`)
    db.run('COMMIT')
  } catch (err) {
    db.run('ROLLBACK')
    throw err
  }
  return validated.length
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