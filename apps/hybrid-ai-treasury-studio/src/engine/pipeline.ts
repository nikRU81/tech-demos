import type {
  InvoiceCase,
  PipelineTrace,
  TreasurySession,
} from "../domain/types"
import { extractFields, scoreConfidence } from "./extract"
import { buildLexicon } from "./lexicon"
import { maskDocument } from "./mask"
import { routeInvoice } from "./route"

export function runPipeline(session: TreasurySession, invoice: InvoiceCase, sourceText = invoice.rawText): PipelineTrace {
  const mask = maskDocument(sourceText, buildLexicon(session), session.guardrails.maskStrictness)
  const fields = extractFields(mask.restored)
  const confidence = scoreConfidence(invoice, fields, session.rules)
  const party = session.counterparties.find((item) => item.id === invoice.counterpartyId)
  const budget = session.budgets.find((item) => item.code === invoice.cfoCode)
  if (!party) {
    throw new Error(`unknown counterparty ${invoice.counterpartyId}`)
  }
  const decision = routeInvoice(invoice, party, budget, session.guardrails, session.rules, confidence)
  const restoredRequest = [
    `Заявка на оплату ${invoice.number}`,
    `Получатель: ${party.name}`,
    `ИНН ${party.inn}`,
    `р/с ${party.account}`,
    `Сумма ${invoice.amountRub}`,
    `Назначение: ${invoice.purpose}`,
    `Маршрут: ${decision.status}`,
  ].join("\n")
  return {
    invoiceId: invoice.id,
    sourceText,
    mask,
    fields,
    confidence,
    kycScore: party.kycScore,
    remainingLimitRub: decision.remainingLimitRub,
    route: decision.status,
    reason: decision.reason,
    restoredRequest,
    manualMinutes: 6,
    contourSeconds: 10,
  }
}

export function applyPipelineToInvoice(session: TreasurySession, invoice: InvoiceCase): InvoiceCase {
  if (invoice.status === "approved" || invoice.status === "rejected") {
    return invoice
  }
  const trace = runPipeline(session, invoice)
  return {
    ...invoice,
    confidence: trace.confidence,
    status: trace.route,
    escalationReason: trace.reason,
  }
}

export function recomputeInvoices(session: TreasurySession): InvoiceCase[] {
  return session.invoices.map((invoice) => applyPipelineToInvoice(session, invoice))
}
