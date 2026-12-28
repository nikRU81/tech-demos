export type JournalEntry = {
  id: number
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

export type DefectKind = 'duplicate' | 'imbalance' | 'empty_analytics' | 'period_error'

export type EntryDefectFlags = {
  duplicate: boolean
  imbalance: boolean
  empty_analytics: boolean
  period_error: boolean
}

export type CloseKpis = {
  total_entries: number
  defects_total: number
  defects_duplicate: number
  defects_imbalance: number
  defects_empty_analytics: number
  defects_period: number
  debit_credit_delta: number
  export_ready: boolean
}

export type FilterKey =
  | 'all'
  | 'duplicate'
  | 'imbalance'
  | 'empty_analytics'
  | 'period_error'
  | 'fixed'

export type AuditEntry = {
  id: number
  at: string
  action: string
  detail: string
}

export const PERIOD_START = '2026-12-01'
export const PERIOD_END = '2026-12-31'

export const EDITABLE_COLUMNS = [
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
] as const

export type EditableColumn = (typeof EDITABLE_COLUMNS)[number]