import type { Kopecks } from './money'

export const GROUP_NAME = 'АО «СЕВЕРНЫЙ ПРОМКОНТУР»'
export const CLOSE_PERIOD = '2026-12'
export const CLOSE_PERIOD_LABEL = 'Декабрь 2026'
export const DEFAULT_CUTOFF = '2026-12-31'
export const RUN_ID = 'RUN-2026-12-001'
export const CODE_COMMIT = 'a3f91c2e8b14'
export const VAT_BPS = 2000

export const MATERIALITY_MIN_RUB = 50_000
export const MATERIALITY_MAX_RUB = 1_000_000
export const MATERIALITY_DEFAULT_RUB = 250_000

export type SubsidiaryId = 'zavod' | 'snab' | 'servis'

export type Subsidiary = {
  id: SubsidiaryId
  name: string
  filename: string
}

export const SUBSIDIARIES: Subsidiary[] = [
  { id: 'zavod', name: 'СевКонтур-Завод', filename: 'zavod_oborotka_2026-12.csv' },
  { id: 'snab', name: 'СевКонтур-Снаб', filename: 'snab_oborotka_2026-12.csv' },
  { id: 'servis', name: 'СевКонтур-Сервис', filename: 'servis_oborotka_2026-12.csv' },
]

export const CANONICAL_HEADERS = [
  'Дата',
  'Номер_документа',
  'Контрагент',
  'Сумма_без_НДС',
  'Сумма_НДС',
  'Сумма_с_НДС',
  'Назначение',
] as const

export type CanonicalHeader = (typeof CANONICAL_HEADERS)[number]

export type RawExtract = {
  subsidiaryId: SubsidiaryId
  filename: string
  headers: string[]
  rows: Record<string, string>[]
}

export type SchemaFailure = {
  ok: false
  subsidiaryId: SubsidiaryId
  subsidiaryName: string
  filename: string
  expectedColumn: string
  actualColumn: string
  message: string
}

export type SchemaSuccess = {
  ok: true
  checkedFiles: string[]
}

export type SchemaGate = SchemaSuccess | SchemaFailure

export type RuleKind = 'base' | 'amendment' | 'side_letter'

export type ContractRule = {
  id: string
  counterparty: string
  kind: RuleKind
  title: string
  signedOn: string
  effectiveFrom: string
  effectiveTo: string | null
  rebateBps: number
  volumeDiscountBps: number
  accrualCutoffDay: number
  supersedesId: string | null
}

export type ExtractedInvoice = {
  schema: 'invoice.v1'
  doc_id: string
  vendor: string
  date: string
  net_kopecks: Kopecks
  vat_kopecks: Kopecks
  gross_kopecks: Kopecks
  vat_rate_bps: number
  currency: 'RUB'
}

export type SourceDocument = {
  id: string
  subsidiaryId: SubsidiaryId
  date: string
  counterparty: string
  purpose: string
  rawSnippet: string
  extracted: ExtractedInvoice
}

export type AppliedTerms = {
  rule: ContractRule
  baseRule: ContractRule
  rebateKopecks: Kopecks
  volumeDiscountKopecks: Kopecks
  baseRebateKopecks: Kopecks
  baseVolumeDiscountKopecks: Kopecks
  differenceVsBaseKopecks: Kopecks
}

export type JournalLeg = {
  id: string
  documentId: string
  date: string
  counterparty: string
  accountDebit: string
  accountCredit: string
  amountKopecks: Kopecks
  memo: string
  roundingAdjustmentKopecks: Kopecks
  ruleId: string
  sourcePointer: string
}

export type DocumentStatus = 'ready' | 'queued' | 'approved' | 'rejected'

export type ControllerDecision = {
  status: 'approved' | 'rejected'
  reason: string
}

export type StagedDocument = {
  document: SourceDocument
  terms: AppliedTerms
  legs: JournalLeg[]
  netAfterTermsKopecks: Kopecks
  vatComputedKopecks: Kopecks
  vatExtractedKopecks: Kopecks
  roundingAdjustmentKopecks: Kopecks
  payableKopecks: Kopecks
  materialityKopecks: Kopecks
  status: DocumentStatus
  decision: ControllerDecision | null
}

export type TieOut = {
  debitKopecks: Kopecks
  creditKopecks: Kopecks
  balanced: boolean
}

export type CloseInput = {
  driftEnabled: boolean
  cutoffDate: string
  materialityKopecks: Kopecks
  decisions: Record<string, ControllerDecision>
}

export type CloseBlocked = {
  phase: 'schema_blocked'
  schema: SchemaFailure
  runId: string
  commit: string
}

export type CloseReady = {
  phase: 'ready'
  schema: SchemaSuccess
  runId: string
  commit: string
  cutoffDate: string
  documents: StagedDocument[]
  exportable: StagedDocument[]
  queued: StagedDocument[]
  ready: StagedDocument[]
  tieOutAll: TieOut
  tieOutExportable: TieOut
}

export type CloseResult = CloseBlocked | CloseReady

export type ShadowClose = {
  period: string
  label: string
  matchedLines: number
  flaggedExceptions: number
  unexplainedKopecks: Kopecks
}

export type ReplayKind = 'partial_payment' | 'broken_accrual' | 'intercompany'

export type ReplayCase = {
  id: string
  kind: ReplayKind
  title: string
  period: string
  counterparty: string
  requiresAmendment: boolean
  expectedRuleId: string
  cutoffDate: string
  netKopecks: Kopecks
}

export type ReplayCaseResult = {
  case: ReplayCase
  passed: boolean
  actualRuleId: string
  detail: string
}

export type ReplayReport = {
  total: number
  passed: number
  failed: number
  gateOpen: boolean
  results: ReplayCaseResult[]
}
