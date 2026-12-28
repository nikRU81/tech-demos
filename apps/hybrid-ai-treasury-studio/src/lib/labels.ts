import type { AgingBucket, EscalationReason, InvoiceStatus } from "../domain/types"

export function statusLabel(status: InvoiceStatus): string {
  switch (status) {
    case "queued":
      return "В очереди"
    case "auto_posted":
      return "Авто-проведено"
    case "review":
      return "На проверке"
    case "blocked_limit":
      return "Лимит ЦФО"
    case "blocked_kyc":
      return "KYC"
    case "purpose_error":
      return "Назначение"
    case "approved":
      return "Утверждено"
    case "rejected":
      return "Отклонено"
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}

export function reasonLabel(reason: EscalationReason | null): string {
  if (!reason) return "—"
  switch (reason) {
    case "low_confidence":
      return "Низкая уверенность распознавания"
    case "dirty_purpose":
      return "Грязное назначение платежа"
    case "partial_offset":
      return "Частичный зачёт по нескольким счетам"
    case "limit_exceeded":
      return "Превышение бюджетного лимита"
    case "kyc_risk":
      return "Риск-флаг KYC контрагента"
    case "vat_mismatch":
      return "Несовпадение НДС"
    case "framework_contract":
      return "Рамочный договор без спецификации"
    case "new_requisites":
      return "Новый реквизит контрагента"
    default: {
      const exhaustive: never = reason
      return exhaustive
    }
  }
}

export function bucketLabel(bucket: AgingBucket): string {
  switch (bucket) {
    case "current":
      return "Текущая"
    case "d1_30":
      return "1–30"
    case "d31_60":
      return "31–60"
    case "d61_90":
      return "61–90"
    case "d90_plus":
      return "90+"
    default: {
      const exhaustive: never = bucket
      return exhaustive
    }
  }
}
