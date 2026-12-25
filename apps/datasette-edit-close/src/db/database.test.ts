import { describe, expect, test } from 'bun:test'
import {
  computeKpis,
  getDuplicateIds,
  listJournalEntries,
  rowDefectFlags,
} from './defects'
import {
  deleteJournalEntry,
  exportCsv,
  updateJournalCell,
} from './operations'
import { exportDatabaseBytes } from './sqlite'
import { openTestDatabase, roundTripExport } from './test-helpers'
import { getSeedRows } from './seed'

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
    const imbalanced = rows.filter(
      (r) => rowDefectFlags(r, dupIds).imbalance,
    )
    expect(imbalanced.length).toBeGreaterThanOrEqual(2)

    const emptyAnalytics = rows.filter(
      (r) => rowDefectFlags(r, dupIds).empty_analytics,
    )
    expect(emptyAnalytics.length).toBeGreaterThanOrEqual(2)

    const periodErrors = rows.filter(
      (r) => rowDefectFlags(r, dupIds).period_error,
    )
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