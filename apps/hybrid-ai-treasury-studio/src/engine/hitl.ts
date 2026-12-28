import type {
  EscalationReason,
  InvoiceCase,
  LearnedRule,
  RuleKind,
  SessionMetrics,
  TreasurySession,
} from "../domain/types"
import { recomputeInvoices } from "./pipeline"

export function isEscalated(invoice: InvoiceCase): boolean {
  return (
    invoice.status === "review" ||
    invoice.status === "blocked_limit" ||
    invoice.status === "blocked_kyc" ||
    invoice.status === "purpose_error"
  )
}

export function sessionMetrics(session: TreasurySession): SessionMetrics {
  const processed = session.invoices.filter((invoice) => invoice.status !== "queued")
  const autoPosted = processed.filter((invoice) => invoice.status === "auto_posted").length
  const confident = processed.filter((invoice) => invoice.confidence >= session.guardrails.minConfidence).length
  return {
    stpPct: processed.length === 0 ? 0 : Number(((autoPosted / processed.length) * 100).toFixed(1)),
    accuracyPct: processed.length === 0 ? 0 : Number(((confident / processed.length) * 100).toFixed(1)),
    openEscalations: session.invoices.filter(isEscalated).length,
    autoPosted,
    processed: processed.length,
  }
}

function ruleFromCase(invoice: InvoiceCase): LearnedRule {
  const reason = invoice.escalationReason
  const mapped = mapReason(reason)
  return {
    id: `rule-${invoice.id}-${mapped.kind}`,
    kind: mapped.kind,
    pattern: mapped.pattern(invoice),
    action: mapped.action,
    createdFromCaseId: invoice.id,
  }
}

function mapReason(reason: EscalationReason | null): {
  kind: RuleKind
  pattern: (invoice: InvoiceCase) => string
  action: string
} {
  switch (reason) {
    case "dirty_purpose":
    case "partial_offset":
      return {
        kind: "purpose_alias",
        pattern: (invoice) => invoice.purpose,
        action: "Считать назначение распознанным после правки контролёра",
      }
    case "low_confidence":
      return {
        kind: "confidence_boost",
        pattern: (invoice) => invoice.counterpartyId,
        action: "Повысить confidence для контрагента после подтверждения полей",
      }
    case "vat_mismatch":
      return {
        kind: "vat_tolerance",
        pattern: () => "vat-20",
        action: "Допускать расхождение НДС в пределах контрольной правки",
      }
    case "framework_contract":
      return {
        kind: "contract_alias",
        pattern: (invoice) => invoice.contractNo,
        action: "Принимать рамочный договор при наличии ссылки в назначении",
      }
    case "kyc_risk":
    case "new_requisites":
      return {
        kind: "kyc_clearance",
        pattern: (invoice) => invoice.counterpartyId,
        action: "Пропускать контрагента после ручной проверки KYC",
      }
    case "limit_exceeded":
      return {
        kind: "limit_exception",
        pattern: (invoice) => invoice.cfoCode,
        action: "Разрешить платёж сверх лимита после подписи контролёра",
      }
    case null:
      return {
        kind: "confidence_boost",
        pattern: (invoice) => invoice.counterpartyId,
        action: "Подтвердить поля документа",
      }
    default: {
      const exhaustive: never = reason
      return exhaustive
    }
  }
}

export function approveInvoice(session: TreasurySession, invoiceId: string): TreasurySession {
  return {
    ...session,
    invoices: session.invoices.map((invoice) =>
      invoice.id === invoiceId
        ? { ...invoice, status: "approved", escalationReason: null }
        : invoice,
    ),
  }
}

export function rejectInvoice(session: TreasurySession, invoiceId: string): TreasurySession {
  return {
    ...session,
    invoices: session.invoices.map((invoice) =>
      invoice.id === invoiceId
        ? { ...invoice, status: "rejected", escalationReason: invoice.escalationReason }
        : invoice,
    ),
  }
}

export function retrainFromInvoice(session: TreasurySession, invoiceId: string): TreasurySession {
  const invoice = session.invoices.find((item) => item.id === invoiceId)
  if (!invoice) return session
  const rule = ruleFromCase(invoice)
  const rules = session.rules.some((item) => item.id === rule.id)
    ? session.rules
    : [...session.rules, rule]
  const next: TreasurySession = {
    ...session,
    rules,
    invoices: session.invoices.map((item) =>
      item.id === invoiceId ? { ...item, status: "queued", escalationReason: null } : item,
    ),
  }
  return {
    ...next,
    invoices: recomputeInvoices(next).map((item) =>
      item.id === invoiceId && item.status !== "auto_posted"
        ? { ...item, status: "approved", escalationReason: null }
        : item,
    ),
  }
}
