export type PlantId = 'plant-1' | 'plant-2' | 'plant-3'

export type AgentId = 'primary' | 'limits' | 'treasurer'

export type Verdict = 'pass' | 'warn' | 'block'

export type PaymentDecision = 'pending' | 'approved' | 'hold' | 'shifted'

export type RuleKind =
  | 'min_cash_buffer'
  | 'max_single_payment'
  | 'act_discrepancy_block'
  | 'vendor_deferral'
  | 'energy_gap_defer'
  | 'custom_review'
  | 'custom_note'

export interface TreasuryRule {
  id: string
  label: string
  active: boolean
  kind: RuleKind
  params: Record<string, string | number | boolean>
}

export interface PaymentInvoice {
  id: string
  plantId: PlantId
  invoiceNumber: string
  vendor: string
  category: string
  budgetArticle: string
  amountRub: number
  contractPriceRub: number
  actAmountRub: number
  deliveryConfirmed: boolean
  vendorCompliant: boolean
  plannedWeek: number
  documentRef: string
}

export interface PaymentState {
  invoice: PaymentInvoice
  decision: PaymentDecision
  shiftToWeek: number | null
}

export interface AgentStep {
  id: string
  label: string
  detail: string
  outcome: Verdict
}

export interface AgentResult {
  agentId: AgentId
  verdict: Verdict
  summary: string
  steps: AgentStep[]
  appliedRuleIds: string[]
}

export interface PaymentEvaluation {
  paymentId: string
  agents: Record<AgentId, AgentResult>
  compositeFlag: 'ok' | 'review' | 'blocked'
  treasurerPriority: number
  recommendation: string
  gateOpen: false
}

export interface AuditEntry {
  id: string
  at: string
  message: string
}

export interface WeekForecastRow {
  week: number
  label: string
  inflowRub: number
  outflowRub: number
  closingRub: number
  cashGap: boolean
  bufferBreach: boolean
}

export interface CashFlowForecast {
  openingRub: number
  minBufferRub: number | null
  weeks: WeekForecastRow[]
}

export interface TreasuryWorkspaceState {
  rules: TreasuryRule[]
  payments: PaymentState[]
  evaluations: Record<string, PaymentEvaluation>
  forecast: CashFlowForecast
  auditLog: AuditEntry[]
  selectedPaymentId: string | null
  plantFilter: PlantId | 'all'
}

export type TreasuryAction =
  | { type: 'toggle_rule'; ruleId: string }
  | { type: 'add_rule'; rule: TreasuryRule }
  | { type: 'approve'; paymentId: string }
  | { type: 'hold'; paymentId: string }
  | { type: 'shift'; paymentId: string; week: number }
  | { type: 'select_payment'; paymentId: string | null }
  | { type: 'set_plant_filter'; plantId: PlantId | 'all' }
  | { type: 'recompute' }