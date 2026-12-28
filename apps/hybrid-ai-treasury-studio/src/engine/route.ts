import type {
  CfoBudget,
  Counterparty,
  EscalationReason,
  Guardrails,
  InvoiceCase,
  InvoiceStatus,
  LearnedRule,
} from "../domain/types"
import { purposeIsDirty } from "./extract"

export interface RouteDecision {
  status: InvoiceStatus
  reason: EscalationReason | null
  remainingLimitRub: number
}

function remainingLimit(budget: CfoBudget | undefined, amountRub: number): number {
  if (!budget) return 0
  return budget.limitRub - budget.spentRub - amountRub
}

export function kycBlocked(party: Counterparty, rules: LearnedRule[]): boolean {
  if (rules.some((rule) => rule.kind === "kyc_clearance" && rule.pattern === party.id)) {
    return false
  }
  return party.kycScore < 40 || party.lawsuits >= 3 || party.taxRisk
}

export function routeInvoice(
  invoice: InvoiceCase,
  party: Counterparty,
  budget: CfoBudget | undefined,
  guardrails: Guardrails,
  rules: LearnedRule[],
  confidence: number,
): RouteDecision {
  const remaining = remainingLimit(budget, invoice.amountRub)
  const newRequisites = invoice.purpose.toLowerCase().includes("новые реквизиты")
  if (kycBlocked(party, rules) || newRequisites) {
    if (!rules.some((rule) => rule.kind === "kyc_clearance" && rule.pattern === party.id)) {
      return {
        status: "blocked_kyc",
        reason: newRequisites ? "new_requisites" : "kyc_risk",
        remainingLimitRub: remaining,
      }
    }
  }
  const limitException = rules.some(
    (rule) => rule.kind === "limit_exception" && rule.pattern === invoice.cfoCode,
  )
  if (remaining < 0 && !limitException) {
    return { status: "blocked_limit", reason: "limit_exceeded", remainingLimitRub: remaining }
  }
  if (purposeIsDirty(invoice.purpose, rules)) {
    const reason: EscalationReason = invoice.purpose.toLowerCase().includes("частич")
      ? "partial_offset"
      : invoice.contractNo.startsWith("РД-")
        ? "framework_contract"
        : "dirty_purpose"
    return {
      status: reason === "dirty_purpose" ? "purpose_error" : "review",
      reason,
      remainingLimitRub: remaining,
    }
  }
  if (invoice.vatRub > 0 && invoice.amountRub > 0) {
    const expected = Math.round(invoice.amountRub * 20 / 120)
    const vatOk =
      Math.abs(expected - invoice.vatRub) <= 2 ||
      rules.some((rule) => rule.kind === "vat_tolerance")
    if (!vatOk) {
      return { status: "review", reason: "vat_mismatch", remainingLimitRub: remaining }
    }
  }
  if (confidence < guardrails.minConfidence) {
    return { status: "review", reason: "low_confidence", remainingLimitRub: remaining }
  }
  if (invoice.amountRub > guardrails.unsignedLimitRub) {
    return { status: "review", reason: "limit_exceeded", remainingLimitRub: remaining }
  }
  return { status: "auto_posted", reason: null, remainingLimitRub: remaining }
}
