import type { ExtractedFields, InvoiceCase, LearnedRule } from "../domain/types"

function firstMatch(text: string, regex: RegExp): string | null {
  const match = text.match(regex)
  return match?.[1] ?? match?.[0] ?? null
}

function parseMoney(raw: string | null): number | null {
  if (!raw) return null
  const normalized = raw.replace(/[ \u00a0]/g, "").replace(",", ".")
  const value = Number(normalized)
  return Number.isFinite(value) ? Math.round(value) : null
}

export function extractFields(text: string): ExtractedFields {
  return {
    counterpartyName: firstMatch(text, /Поставщик:\s*(.+)/) ?? firstMatch(text, /Покупатель:\s*(.+)/),
    inn: firstMatch(text, /ИНН\s+(\d{10,12})/),
    account: firstMatch(text, /р\/с\s+(\d{20})/),
    contractNo: firstMatch(text, /Договор\s+([A-ZА-ЯЁ]{1,3}-\d{4}\/\d{3})/),
    amountRub: parseMoney(firstMatch(text, /Сумма:\s*([\d\s\u00a0]+)/)),
    vatRub: parseMoney(firstMatch(text, /НДС 20%:\s*([\d\s\u00a0]+)/)),
    purpose: firstMatch(text, /Назначение:\s*(.+)/),
    invoiceNumber: firstMatch(text, /Счёт на оплату №\s*(\S+)/),
  }
}

export function purposeIsDirty(purpose: string, rules: LearnedRule[]): boolean {
  if (rules.some((rule) => rule.kind === "purpose_alias" && purpose.includes(rule.pattern))) {
    return false
  }
  const trimmed = purpose.trim().toLowerCase()
  if (trimmed === "оплата" || trimmed === "оплата комплектующих") return true
  if (trimmed.includes("частичная оплата") && !/сч-\d+/i.test(purpose) && !/рн-\d+/i.test(purpose)) {
    return true
  }
  if (trimmed.includes("рамочн")) return true
  if (trimmed.includes("без расшифровки") || trimmed.includes("без номера")) return true
  return purpose.trim().length < 18
}

export function scoreConfidence(
  invoice: InvoiceCase,
  fields: ExtractedFields,
  rules: LearnedRule[],
): number {
  let score = 0.42
  if (fields.inn) score += 0.12
  if (fields.account) score += 0.1
  if (fields.amountRub) score += 0.1
  if (fields.contractNo) score += 0.08
  if (fields.invoiceNumber) score += 0.08
  if (fields.purpose && !purposeIsDirty(fields.purpose, rules)) score += 0.1
  if (fields.vatRub && fields.amountRub) {
    const expected = Math.round(fields.amountRub * 20 / 120)
    const vatOk =
      Math.abs(expected - fields.vatRub) <= 2 ||
      rules.some((rule) => rule.kind === "vat_tolerance")
    if (vatOk) score += 0.06
    else score -= 0.12
  }
  if (rules.some((rule) => rule.kind === "confidence_boost" && rule.pattern === invoice.counterpartyId)) {
    score += 0.12
  }
  if (rules.some((rule) => rule.kind === "contract_alias" && invoice.contractNo.includes(rule.pattern))) {
    score += 0.1
  }
  return Math.max(0.05, Math.min(0.99, Number(score.toFixed(2))))
}
