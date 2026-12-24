import type { TreasuryRule } from '@/domain/types'

function parseMlnRub(text: string): number | null {
  const m = text.match(/(\d+[,.]?\d*)\s*млн/i)
  if (!m) return null
  return Math.round(Number(m[1].replace(',', '.')) * 1_000_000)
}

function isDeferralNegated(text: string): boolean {
  const t = text.toLowerCase()
  if (/не\s+сдвигать/i.test(t)) return true
  if (/без\s+отсроч/i.test(t)) return true
  if (/(?:запрет\w*|нельзя|исключ\w*).*?отсроч/i.test(t)) return true
  if (/отсроч.*?(?:запрет\w*|нельзя)/i.test(t)) return true
  if (/не\s+(?:давать\s+)?отсроч/i.test(t)) return true
  if (/не\s+(?:давать\s+)?(?:сдвиг|перенос)/i.test(t)) return true
  return false
}

function parseDeferralDays(text: string): number | null {
  let m = text.match(/до\s*(\d+)\s*(?:дн(?:ей|я|\.)?)/i)
  if (m) return Number(m[1])
  m = text.match(/(\d+)\s*дн\.?/i)
  if (m && /отсроч/i.test(text)) return Number(m[1])
  m = text.match(/до\s*(\d+)\s*недел/i)
  if (m) return Number(m[1]) * 7
  m = text.match(/(\d+)\s*недел/i)
  if (m && /отсроч/i.test(text)) return Number(m[1]) * 7
  if (/до\s*1\s*недел/i.test(text)) return 7
  return null
}

function energyGapParams(text: string): { maxDays: number; maxWeekShift: number } {
  const parsedDays = parseDeferralDays(text)
  const maxDays = parsedDays ?? 14
  const maxWeekShift = Math.max(1, Math.ceil(maxDays / 7))
  return { maxDays, maxWeekShift }
}

function hasCustomReviewTarget(text: string, vendorQuote: string | undefined): boolean {
  if (vendorQuote) return true
  if (/энерг/i.test(text)) return true
  if (/завод|металлург|редуктор|компрессор|севермаш/i.test(text)) return true
  if (/поставщик/i.test(text) && vendorQuote) return true
  return false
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

  const negated = isDeferralNegated(normalized)
  const vendorQuoted = normalized.match(/«([^»]+)»/)

  if (/энерг/i.test(normalized) && /разрыв|отсроч/i.test(normalized)) {
    if (negated) {
      return {
        id,
        label: normalized,
        active: true,
        kind: 'energy_gap_defer',
        params: { forbidden: true, maxWeekShift: 0, maxDays: 0 },
      }
    }
    return {
      id,
      label: normalized,
      active: true,
      kind: 'energy_gap_defer',
      params: energyGapParams(normalized),
    }
  }

  const vendorDefer = normalized.match(/отсрочк.*?«([^»]+)»(?:.*?(\d+)\s*дн)?/i)
  if (vendorDefer) {
    if (negated) {
      return {
        id,
        label: normalized,
        active: true,
        kind: 'vendor_deferral',
        params: { vendor: vendorDefer[1], days: 0, forbidden: true },
      }
    }
    const days = vendorDefer[2] ? Number(vendorDefer[2]) : parseDeferralDays(normalized) ?? 30
    return {
      id,
      label: normalized,
      active: true,
      kind: 'vendor_deferral',
      params: { vendor: vendorDefer[1], days },
    }
  }

  const vendorDeferAlt = normalized.match(
    /поставщик[уа]?\s+«([^»]+)».*?(?:отсроч|(\d+)\s*дн)/i,
  )
  if (vendorDeferAlt) {
    if (negated) {
      return {
        id,
        label: normalized,
        active: true,
        kind: 'vendor_deferral',
        params: { vendor: vendorDeferAlt[1], days: 0, forbidden: true },
      }
    }
    const days = vendorDeferAlt[2]
      ? Number(vendorDeferAlt[2])
      : (parseDeferralDays(normalized) ?? 30)
    return {
      id,
      label: normalized,
      active: true,
      kind: 'vendor_deferral',
      params: { vendor: vendorDeferAlt[1], days },
    }
  }

  if (negated && vendorQuoted) {
    return {
      id,
      label: normalized,
      active: true,
      kind: 'vendor_deferral',
      params: { vendor: vendorQuoted[1], days: 0, forbidden: true },
    }
  }

  const vendorQuote = vendorQuoted
  if (hasCustomReviewTarget(normalized, vendorQuote?.[1])) {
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

  return {
    id,
    label: normalized,
    active: true,
    kind: 'custom_note',
    params: { enforceReview: false, unparsed: true },
  }
}