import type { SqlJsDatabase } from './sqlite'
import type { CloseKpis, EntryDefectFlags, JournalEntry } from './types'
import { PERIOD_END, PERIOD_START } from './types'

const IMBALANCE_EPS = 0.005

export function isInPeriod(date: string): boolean {
  return date >= PERIOD_START && date <= PERIOD_END
}

export function rowDefectFlags(row: JournalEntry, duplicateIds: Set<number>): EntryDefectFlags {
  const emptyAnalytics = row.cost_center.trim() === '' || row.analytics.trim() === ''
  const imbalance = Math.abs(row.amount_debit - row.amount_credit) > IMBALANCE_EPS
  return {
    duplicate: duplicateIds.has(row.id),
    imbalance,
    empty_analytics: emptyAnalytics,
    period_error: !isInPeriod(row.entry_date),
  }
}

export function hasAnyDefect(flags: EntryDefectFlags): boolean {
  return flags.duplicate || flags.imbalance || flags.empty_analytics || flags.period_error
}

export function getDuplicateIds(db: SqlJsDatabase): Set<number> {
  const sql = `
    SELECT j.id
    FROM journal_entries j
    INNER JOIN (
      SELECT entry_date, document_no, entity, account_debit, account_credit,
             amount_debit, amount_credit, cost_center, analytics, counterparty, comment,
             COUNT(*) AS cnt
      FROM journal_entries
      GROUP BY entry_date, document_no, entity, account_debit, account_credit,
               amount_debit, amount_credit, cost_center, analytics, counterparty, comment
      HAVING cnt > 1
    ) d ON j.entry_date = d.entry_date
       AND j.document_no = d.document_no
       AND j.entity = d.entity
       AND j.account_debit = d.account_debit
       AND j.account_credit = d.account_credit
       AND j.amount_debit = d.amount_debit
       AND j.amount_credit = d.amount_credit
       AND j.cost_center = d.cost_center
       AND j.analytics = d.analytics
       AND j.counterparty = d.counterparty
       AND j.comment = d.comment
  `
  const result = db.exec(sql)
  const ids = new Set<number>()
  if (result.length === 0) return ids
  for (const row of result[0]!.values) {
    ids.add(row[0] as number)
  }
  return ids
}

export function computeKpis(db: SqlJsDatabase): CloseKpis {
  const total = db.exec('SELECT COUNT(*) FROM journal_entries')[0]?.values[0]?.[0] as number

  const dupIds = getDuplicateIds(db)

  let defectsDuplicate = dupIds.size
  let defectsImbalance = 0
  let defectsEmpty = 0
  let defectsPeriod = 0
  let debitSum = 0
  let creditSum = 0

  const rows = db.exec(`
    SELECT id, entry_date, document_no, entity, account_debit, account_credit,
           amount_debit, amount_credit, cost_center, analytics, counterparty, comment
    FROM journal_entries
  `)
  if (rows.length > 0) {
    for (const row of rows[0]!.values) {
      const entry = rowToJournal(row)
      const flags = rowDefectFlags(entry, dupIds)
      if (flags.imbalance) defectsImbalance += 1
      if (flags.empty_analytics) defectsEmpty += 1
      if (flags.period_error) defectsPeriod += 1
      debitSum += entry.amount_debit
      creditSum += entry.amount_credit
    }
  }

  const defectIds = new Set<number>()
  if (rows.length > 0) {
    for (const row of rows[0]!.values) {
      const entry = rowToJournal(row)
      const flags = rowDefectFlags(entry, dupIds)
      if (hasAnyDefect(flags)) defectIds.add(entry.id)
    }
  }

  const defectsTotal = defectIds.size

  return {
    total_entries: total ?? 0,
    defects_total: defectsTotal,
    defects_duplicate: defectsDuplicate,
    defects_imbalance: defectsImbalance,
    defects_empty_analytics: defectsEmpty,
    defects_period: defectsPeriod,
    debit_credit_delta: debitSum - creditSum,
    export_ready: defectsTotal === 0,
  }
}

export function rowToJournal(row: (string | number | Uint8Array | null)[]): JournalEntry {
  return {
    id: row[0] as number,
    entry_date: String(row[1]),
    document_no: String(row[2]),
    entity: String(row[3]),
    account_debit: String(row[4]),
    account_credit: String(row[5]),
    amount_debit: Number(row[6]),
    amount_credit: Number(row[7]),
    cost_center: String(row[8] ?? ''),
    analytics: String(row[9] ?? ''),
    counterparty: String(row[10] ?? ''),
    comment: String(row[11] ?? ''),
  }
}

export function listJournalEntries(db: SqlJsDatabase): JournalEntry[] {
  const result = db.exec(`
    SELECT id, entry_date, document_no, entity, account_debit, account_credit,
           amount_debit, amount_credit, cost_center, analytics, counterparty, comment
    FROM journal_entries
    ORDER BY entry_date, document_no, id
  `)
  if (result.length === 0) return []
  return result[0]!.values.map((row: (string | number | Uint8Array | null)[]) =>
    rowToJournal(row),
  )
}

export function getEditedEntryIds(db: SqlJsDatabase): Set<number> {
  const result = db.exec('SELECT entry_id FROM edited_entries')
  const ids = new Set<number>()
  if (result.length === 0) return ids
  for (const row of result[0]!.values) {
    ids.add(row[0] as number)
  }
  return ids
}