import type { SqlJsStatic } from 'sql.js'
import { CREATE_AUDIT_TABLE, CREATE_EDITED_TABLE } from './schema'
import type { SqlJsDatabase } from './sqlite'

const REQUIRED_JOURNAL_COLUMNS = [
  'entry_date',
  'document_no',
  'entity',
  'account_debit',
  'account_credit',
  'amount_debit',
  'amount_credit',
] as const

export function openAndPrepareImportedDatabase(
  SQL: SqlJsStatic,
  data: Uint8Array,
): SqlJsDatabase {
  if (data.byteLength < 16) {
    throw new Error('Файл слишком маленький или повреждён')
  }

  let db: SqlJsDatabase
  try {
    db = new SQL.Database(data)
  } catch {
    throw new Error('Не удалось открыть файл: повреждённая или пустая база SQLite')
  }

  try {
    assertIntegrityOk(db)
    assertJournalTable(db)
    db.run(CREATE_AUDIT_TABLE)
    db.run(CREATE_EDITED_TABLE)
    return db
  } catch (err) {
    db.close()
    throw err
  }
}

function assertIntegrityOk(db: SqlJsDatabase): void {
  const result = db.exec('PRAGMA integrity_check')
  if (result.length === 0 || result[0]!.values.length === 0) {
    throw new Error('Проверка целостности базы не выполнена')
  }
  const status = String(result[0]!.values[0]![0])
  if (status !== 'ok') {
    throw new Error(`База не прошла проверку целостности: ${status}`)
  }
}

function assertJournalTable(db: SqlJsDatabase): void {
  const tables = db.exec(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='journal_entries'",
  )
  if (tables.length === 0 || tables[0]!.values.length === 0) {
    throw new Error('В файле нет таблицы journal_entries')
  }

  const info = db.exec('PRAGMA table_info(journal_entries)')
  if (info.length === 0) {
    throw new Error('Не удалось прочитать схему journal_entries')
  }
  const names = new Set(info[0]!.values.map((row) => String(row[1])))
  for (const col of REQUIRED_JOURNAL_COLUMNS) {
    if (!names.has(col)) {
      throw new Error(`В journal_entries отсутствует колонка ${col}`)
    }
  }
}