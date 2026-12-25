import { describe, expect, test } from 'bun:test'
import { parseCsvRecords, parseFiniteAmount, stripCsvBom } from './csv'
import {
  computeKpis,
  getDuplicateIds,
  listJournalEntries,
  rowDefectFlags,
} from './defects'
import { openAndPrepareImportedDatabase } from './import-db'
import {
  deleteJournalEntry,
  exportCsv,
  importCsv,
  parseCsvForImport,
  runConsoleSql,
  updateJournalCell,
} from './operations'
import { CREATE_JOURNAL_TABLE } from './schema'
import { getSeedRows } from './seed'
import { parseConsoleSql } from './sql-guard'
import { exportDatabaseBytes } from './sqlite'
import { openTestDatabase, roundTripExport } from './test-helpers'

describe('SQLite инициализация', () => {
  test('загружает ~50 проводок УралПром', async () => {
    const { db } = await openTestDatabase()
    const rows = listJournalEntries(db)
    expect(rows.length).toBe(getSeedRows().length)
    expect(rows.some((r) => r.entity.includes('УралСталь'))).toBe(true)
  })
})

describe('диагностика дефектов закрытия', () => {
  test('находит дубли, расхождения, пустую аналитику и ошибки периода', async () => {
    const { db } = await openTestDatabase()
    const dupIds = getDuplicateIds(db)
    expect(dupIds.size).toBeGreaterThanOrEqual(2)

    const rows = listJournalEntries(db)
    const imbalanced = rows.filter((r) => rowDefectFlags(r, dupIds).imbalance)
    expect(imbalanced.length).toBeGreaterThanOrEqual(2)

    const emptyAnalytics = rows.filter((r) => rowDefectFlags(r, dupIds).empty_analytics)
    expect(emptyAnalytics.length).toBeGreaterThanOrEqual(2)

    const periodErrors = rows.filter((r) => rowDefectFlags(r, dupIds).period_error)
    expect(periodErrors.length).toBeGreaterThanOrEqual(2)

    const kpis = computeKpis(db)
    expect(kpis.total_entries).toBe(rows.length)
    expect(kpis.defects_total).toBeGreaterThan(0)
    expect(kpis.export_ready).toBe(false)
  })
})

describe('правки и удаление', () => {
  test('обновление ячейки сохраняется в SQLite', async () => {
    const { db } = await openTestDatabase()
    const row = listJournalEntries(db).find((r) => r.amount_debit !== r.amount_credit)
    expect(row).toBeDefined()
    const target = row!
    updateJournalCell(db, target.id, 'amount_credit', String(target.amount_debit))
    const refreshed = listJournalEntries(db).find((r) => r.id === target.id)!
    expect(refreshed.amount_credit).toBe(target.amount_debit)
  })

  test('отклоняет нечисловые и нефинитные суммы при правке', async () => {
    const { db } = await openTestDatabase()
    const target = listJournalEntries(db)[0]!
    expect(() => updateJournalCell(db, target.id, 'amount_debit', 'abc')).toThrow()
    expect(() => updateJournalCell(db, target.id, 'amount_credit', 'Infinity')).toThrow()
    expect(() => updateJournalCell(db, target.id, 'amount_credit', 'NaN')).toThrow()
    const after = listJournalEntries(db).find((r) => r.id === target.id)!
    expect(after.amount_credit).toBe(target.amount_credit)
  })

  test('удаление дубля уменьшает число проводок', async () => {
    const { db } = await openTestDatabase()
    const dupIds = getDuplicateIds(db)
    const id = [...dupIds][0]!
    const before = listJournalEntries(db).length
    deleteJournalEntry(db, id)
    expect(listJournalEntries(db).length).toBe(before - 1)
  })
})

describe('экспорт .db', () => {
  test('round-trip бинарного файла сохраняет данные', async () => {
    const { SQL, db } = await openTestDatabase()
    updateJournalCell(db, 1, 'comment', 'Проверка экспорта')
    const { bytes, reloaded } = await roundTripExport(db, SQL)
    expect(bytes.byteLength).toBeGreaterThan(1000)
    const rows = listJournalEntries(reloaded)
    expect(rows.find((r) => r.id === 1)?.comment).toBe('Проверка экспорта')
    exportCsv(reloaded)
    const again = exportDatabaseBytes(reloaded)
    expect(again.byteLength).toBeGreaterThan(500)
  })
})

describe('импорт CSV', () => {
  test('ошибочный CSV не меняет существующую базу', async () => {
    const { db } = await openTestDatabase()
    const before = listJournalEntries(db).length
    const good = exportCsv(db).split('\n').slice(0, 2)
    const bad = `${good[0]}\n${good[1]}\n2026-12-01,X,X,10,20,abc,100,,,,`
    expect(() => importCsv(db, bad)).toThrow()
    expect(listJournalEntries(db).length).toBe(before)
  })

  test('кавычки и перевод строки в комментарии сохраняются при round-trip', async () => {
    const { db } = await openTestDatabase()
    const row = listJournalEntries(db)[0]!
    updateJournalCell(db, row.id, 'comment', 'Строка 1\nСтрока 2')
    const csv = exportCsv(db)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    const parsed = parseCsvRecords(stripCsvBom(csv))
    const header = parsed[0]!
    const commentIdx = header.indexOf('comment')
    const exportedRow = parsed.find((cells) => cells[0] === String(row.id))
    expect(exportedRow?.[commentIdx]).toBe('Строка 1\nСтрока 2')

    const fresh = (await openTestDatabase()).db
    importCsv(fresh, csv)
    const imported = listJournalEntries(fresh).find((r) => r.document_no === row.document_no)!
    expect(imported.comment).toBe('Строка 1\nСтрока 2')
  })

  test('parseCsvForImport валидирует все строки до записи', () => {
    const text =
      'entry_date,document_no,entity,account_debit,account_credit,amount_debit,amount_credit\n' +
      '2026-12-01,A,ООО «УралЛогистика»,10,20,1,2\n' +
      '2026-12-02,B,ООО «УралЛогистика»,10,20,NaN,2\n'
    expect(() => parseCsvForImport(text)).toThrow()
  })
})

describe('импорт SQLite .db', () => {
  test('добавляет служебные таблицы в стороннюю базу с journal_entries', async () => {
    const { SQL } = await openTestDatabase()
    const foreign = new SQL.Database()
    foreign.run(CREATE_JOURNAL_TABLE)
    foreign.run(
      `INSERT INTO journal_entries (
        entry_date, document_no, entity, account_debit, account_credit,
        amount_debit, amount_credit, cost_center, analytics, counterparty, comment
      ) VALUES ('2026-12-01','T-1','ООО «УралЭнергоСервис»','10','20',1,1,'','','','')`,
    )
    const bytes = foreign.export()
    foreign.close()

    const prepared = openAndPrepareImportedDatabase(SQL, bytes)
    expect(listJournalEntries(prepared).length).toBe(1)
    expect(() => prepared.exec('SELECT id FROM audit_log LIMIT 1')).not.toThrow()
    expect(() => prepared.exec('SELECT entry_id FROM edited_entries LIMIT 1')).not.toThrow()
    prepared.close()
  })

  test('отклоняет повреждённый файл и базу без journal_entries', async () => {
    const { SQL } = await openTestDatabase()
    expect(() => openAndPrepareImportedDatabase(SQL, new Uint8Array([1, 2, 3]))).toThrow()

    const empty = new SQL.Database()
    const onlyAudit = empty.export()
    empty.close()
    expect(() => openAndPrepareImportedDatabase(SQL, onlyAudit)).toThrow(
      /journal_entries/,
    )
  })
})

describe('SQL-консоль', () => {
  test('отклоняет несколько команд и DDL', async () => {
    const { db } = await openTestDatabase()
    const before = listJournalEntries(db).length

    expect(parseConsoleSql('SELECT 1; DELETE FROM journal_entries').ok).toBe(false)
    expect(parseConsoleSql('DROP TABLE journal_entries').ok).toBe(false)
    expect(parseConsoleSql('PRAGMA table_info(journal_entries)').ok).toBe(false)

    expect(() => runConsoleSql(db, 'SELECT 1; DROP TABLE journal_entries')).toThrow()
    expect(() => runConsoleSql(db, 'DROP TABLE journal_entries')).toThrow()
    expect(listJournalEntries(db).length).toBe(before)
  })

  test('мутации помечаются для отмены', async () => {
    const { db } = await openTestDatabase()
    const ro = runConsoleSql(db, 'SELECT COUNT(*) FROM journal_entries')
    expect(ro.mutated).toBe(false)

    const mut = runConsoleSql(
      db,
      "UPDATE journal_entries SET comment = 'SQL-тест' WHERE id = 1",
    )
    expect(mut.mutated).toBe(true)
    expect(listJournalEntries(db).find((r) => r.id === 1)?.comment).toBe('SQL-тест')
  })
})