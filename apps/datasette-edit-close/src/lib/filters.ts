import {
  getDuplicateIds,
  getEditedEntryIds,
  hasAnyDefect,
  rowDefectFlags,
} from '@/db/defects'
import type { SqlJsDatabase } from '@/db/sqlite'
import type { FilterKey, JournalEntry } from '@/db/types'

export function filterEntries(
  db: SqlJsDatabase,
  entries: JournalEntry[],
  filter: FilterKey,
  search: string,
): JournalEntry[] {
  const dupIds = getDuplicateIds(db)
  const edited = getEditedEntryIds(db)
  const q = search.trim().toLowerCase()

  return entries.filter((entry) => {
    const flags = rowDefectFlags(entry, dupIds)
    switch (filter) {
      case 'all':
        break
      case 'duplicate':
        if (!flags.duplicate) return false
        break
      case 'imbalance':
        if (!flags.imbalance) return false
        break
      case 'empty_analytics':
        if (!flags.empty_analytics) return false
        break
      case 'period_error':
        if (!flags.period_error) return false
        break
      case 'fixed':
        if (!edited.has(entry.id)) return false
        if (hasAnyDefect(flags)) return false
        break
      default: {
        const _exhaustive: never = filter
        return _exhaustive
      }
    }

    if (!q) return true
    const hay = [
      entry.document_no,
      entry.entity,
      entry.counterparty,
      entry.comment,
      entry.account_debit,
      entry.account_credit,
      entry.cost_center,
      entry.analytics,
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
}