export type InvoiceStatus =
  | "queued"
  | "auto_posted"
  | "review"
  | "blocked_limit"
  | "blocked_kyc"
  | "purpose_error"
  | "approved"
  | "rejected"

export type EscalationReason =
  | "low_confidence"
  | "dirty_purpose"
  | "partial_offset"
  | "limit_exceeded"
  | "kyc_risk"
  | "vat_mismatch"
  | "framework_contract"
  | "new_requisites"

export type MaskStrictness = "standard" | "strict"

export type RuleKind =
  | "purpose_alias"
  | "confidence_boost"
  | "vat_tolerance"
  | "contract_alias"
  | "kyc_clearance"
  | "limit_exception"

export type AgingBucket = "current" | "d1_30" | "d31_60" | "d61_90" | "d90_plus"

export type MatchStrategy = "fifo" | "contract"

export type ModuleId = "neuro" | "ar" | "learn" | "roi"

export type RoiPreset = "production" | "retail" | "custom"

export interface LegalEntity {
  id: string
  name: string
  inn: string
  account: string
}

export interface Counterparty {
  id: string
  name: string
  inn: string
  account: string
  kycScore: number
  lawsuits: number
  taxRisk: boolean
  overdueHistory: boolean
}

export interface CfoBudget {
  code: string
  name: string
  limitRub: number
  spentRub: number
}

export interface InvoiceCase {
  id: string
  number: string
  date: string
  payerEntityId: string
  counterpartyId: string
  contractNo: string
  amountRub: number
  vatRub: number
  purpose: string
  cfoCode: string
  rawText: string
  weekIndex: number
  status: InvoiceStatus
  confidence: number
  escalationReason: EscalationReason | null
}

export interface LearnedRule {
  id: string
  kind: RuleKind
  pattern: string
  action: string
  createdFromCaseId: string
}

export interface Guardrails {
  minConfidence: number
  unsignedLimitRub: number
  maskStrictness: MaskStrictness
}

export interface ArInvoice {
  id: string
  number: string
  dueDate: string
  amountRub: number
  paidRub: number
  daysOverdue: number
}

export interface Debtor {
  id: string
  name: string
  inn: string
  account: string
  contractNo: string
  invoices: ArInvoice[]
  internalScore: number
  kycScore: number
  lawsuits: number
  taxRisk: boolean
  stopShipment: boolean
  expectedCollectionWeek: number
  collectionRate: number
}

export interface IncomingPayment {
  id: string
  debtorId: string
  amountRub: number
  purpose: string
}

export interface MaskToken {
  token: string
  kind: "ORG" | "INN" | "ACC" | "CTR" | "FIO" | "AMT"
  original: string
}

export interface MaskResult {
  original: string
  masked: string
  tokens: MaskToken[]
  restored: string
  elapsedMs: number
}

export interface ExtractedFields {
  counterpartyName: string | null
  inn: string | null
  account: string | null
  contractNo: string | null
  amountRub: number | null
  vatRub: number | null
  purpose: string | null
  invoiceNumber: string | null
}

export interface PipelineTrace {
  invoiceId: string
  sourceText: string
  mask: MaskResult
  fields: ExtractedFields
  confidence: number
  kycScore: number
  remainingLimitRub: number
  route: InvoiceStatus
  reason: EscalationReason | null
  restoredRequest: string
  manualMinutes: number
  contourSeconds: number
}

export interface MatchAllocation {
  invoiceId: string
  invoiceNumber: string
  allocatedRub: number
}

export interface MatchResult {
  paymentId: string
  strategy: MatchStrategy
  allocations: MatchAllocation[]
  unmatchedRub: number
  dirtyPurpose: boolean
}

export interface CashWeek {
  index: number
  label: string
  startDate: string
  openingRub: number
  inflowRub: number
  outflowRub: number
  closingRub: number
  cashGap: boolean
  freeLiquidityRub: number
}

export interface CashForecast {
  weeks: CashWeek[]
  minClosingRub: number
  firstGapWeek: number | null
  freeLiquidityRub: number
  overnightYieldRub: number
}

export interface OvernightPlacement {
  id: string
  amountRub: number
  rateAnnual: number
  yieldRub: number
}

export interface RoiInputs {
  preset: RoiPreset
  staffBefore: number
  staffAfter: number
  avgSalaryRub: number
  invoicesPerMonth: number
  arTurnoverRub: number
  dsoBefore: number
  dsoAfter: number
  overnightRate: number
  avgFreeCashRub: number
  implementationCostRub: number
  monthlyLlmCostRub: number
}

export interface RoiResult {
  fotSavingsYearRub: number
  hoursSavedMonth: number
  workingCapitalReleasedRub: number
  overnightIncomeYearRub: number
  opexYearRub: number
  totalEffect12mRub: number
  paybackMonths: number
  roiPct: number
  waterfall: { name: string; value: number }[]
}

export interface AbLane {
  name: string
  handleSeconds: number
  forecastAccuracyPct: number
  dsoDays: number
}

export interface AuditEntry {
  id: string
  at: string
  message: string
}

export interface TreasurySession {
  holdingName: string
  entities: LegalEntity[]
  counterparties: Counterparty[]
  budgets: CfoBudget[]
  invoices: InvoiceCase[]
  debtors: Debtor[]
  incomingPayments: IncomingPayment[]
  rules: LearnedRule[]
  guardrails: Guardrails
  audit: AuditEntry[]
  openingCashRub: number
  minBufferRub: number
  overnightRate: number
  placements: OvernightPlacement[]
  roi: RoiInputs
  selectedInvoiceId: string
  selectedDebtorId: string
  selectedPaymentId: string
  customDocumentText: string
  lastPipeline: PipelineTrace | null
  lastMatch: MatchResult | null
  lastLetter: string
  lastLetterKind: "reminder" | "claim" | null
  matchedPaymentIds: string[]
  activeModule: ModuleId
}

export interface SessionMetrics {
  stpPct: number
  accuracyPct: number
  openEscalations: number
  autoPosted: number
  processed: number
}
