import type { TreasuryRule } from '@/domain/types'

function parseMlnRub(text: string): number | null {
  const m = text.match(/(\d+[,.]?\d*)\s*млн/i)
  if (!m) return null
  return Math.round(Number(m[1].replace(',', '.')) * 1_000_000)
}

export function ruleFromCustomLabel(id: string, label: string): TreasuryRule {
  const normalized = label.trim()

  const bufferAmt = /неснижаем/i.test(normalized) ? parseMlnRub(normalized) : null
  if (bufferAmt != null) {
    return {
      id,
      label: normalized,
      active: true,
      kind: 'min_cash_buffer',
      params: { amountRub: bufferAmt },
    }
  }

  if (/единичн/i.test(normalized)) {
    const amt = parseMlnRub(normalized)
    if (amt != null) {
      return {
        id,
        label: normalized,
        active: true,
        kind: 'max_single_payment',
        params: { amountRub: amt },
      }
    }
  }

  const actMatch = normalized.match(/расхожд.*?(\d+[,.]?\d*)\s*%/i)
  if (actMatch) {
    return {
      id,
      label: normalized,
      active: true,
      kind: 'act_discrepancy_block',
      params: { maxPct: Number(actMatch[1].replace(',', '.')) },
    }
  }

  const vendorDefer = normalized.match(/отсрочк.*?«([^»]+)».*?(\d+)\s*дн/i)
  if (vendorDefer) {
    return {
      id,
      label: normalized,
      active: true,
      kind: 'vendor_deferral',
      params: { vendor: vendorDefer[1], days: Number(vendorDefer[2]) },
    }
  }

  const vendorDeferAlt = normalized.match(/поставщик[уа]?\s+«([^»]+)».*?(\d+)\s*дн/i)
  if (vendorDeferAlt) {
    return {
      id,
      label: normalized,
      active: true,
      kind: 'vendor_deferral',
      params: { vendor: vendorDeferAlt[1], days: Number(vendorDeferAlt[2]) },
    }
  }

  if (/энерг/i.test(normalized) && /разрыв|отсроч/i.test(normalized)) {
    return {
      id,
      label: normalized,
      active: true,
      kind: 'energy_gap_defer',
      params: { maxWeekShift: 2, maxDays: 14 },
    }
  }

  const vendorQuote = normalized.match(/«([^»]+)»/)
  return {
    id,
    label: normalized,
    active: true,
    kind: 'custom_review',
    params: {
      vendor: vendorQuote?.[1] ?? '',
      category: /энерг/i.test(normalized) ? 'энерг' : '',
      enforceReview: true,
    },
  }
}