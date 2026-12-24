import type { TreasuryRule } from '@/domain/types'

function parseMlnRub(text: string): number | null {
  const m = text.match(/(\d+[,.]?\d*)\s*млн/i)
  if (!m) return null
  return Math.round(Number(m[1].replace(',', '.')) * 1_000_000)
}

export function textOutsideQuoted(text: string): string {
  return text.replace(/«[^»]*»/g, ' ')
}

const WORD_NUMBERS: Record<string, number> = {
  одна: 1,
  одну: 1,
  один: 1,
  две: 2,
  два: 2,
  три: 3,
  четыре: 4,
}

function parseNumberToken(raw: string): number | null {
  const token = raw.trim().toLowerCase()
  if (token in WORD_NUMBERS) return WORD_NUMBERS[token]
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Shared duration parser for vendor and energy deferral labels. Returns null when no duration is stated. */
export function parseDeferralDurationDays(text: string): number | null {
  const lower = text.toLowerCase()

  const combo = lower.match(
    /(\d+[,.]?\d*|одна|одну|один|две|два|три|четыре)\s*недел[а-яё]*\s+и\s+(\d+[,.]?\d*)\s*дн[а-яё]*/,
  )
  if (combo) {
    const weeks = parseNumberToken(combo[1])
    const days = parseNumberToken(combo[2])
    if (weeks != null && days != null) return weeks * 7 + days
  }

  if (/(?:^|\s)на\s+неделю(?:\s|$|[,.])/i.test(text)) return 7

  const wordWeeks = lower.match(/(одна|одну|один|две|два|три|четыре)\s+недел/)
  if (wordWeeks) {
    const w = parseNumberToken(wordWeeks[1])
    if (w != null) return w * 7
  }

  let m = lower.match(/до\s*(\d+[,.]?\d*)\s*(?:дн(?:ей|я|\.)?)/)
  if (m) return parseNumberToken(m[1])

  m = lower.match(/(\d+[,.]?\d*)\s*дн\.?/)
  if (m && /отсроч/i.test(text)) return parseNumberToken(m[1])

  m = lower.match(/до\s*(\d+[,.]?\d*|одна|одну|один|две|два|три|четыре)\s*недел[а-яё]*/)
  if (m) {
    const w = parseNumberToken(m[1])
    if (w != null) return w * 7
  }

  m = lower.match(/(\d+[,.]?\d*)\s*недел[а-яё]*/)
  if (m && /отсроч/i.test(text)) {
    const w = parseNumberToken(m[1])
    if (w != null) return w * 7
  }

  if (/до\s*1\s*недел/i.test(text)) return 7

  return null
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

function energyGapParams(text: string): { maxDays: number; maxWeekShift: number } {
  const parsedDays = parseDeferralDurationDays(text)
  if (parsedDays == null) return { maxDays: 14, maxWeekShift: 2 }
  if (parsedDays <= 0) return { maxDays: 0, maxWeekShift: 0 }
  const maxDays = parsedDays
  const maxWeekShift = Math.max(1, Math.ceil(maxDays / 7))
  return { maxDays, maxWeekShift }
}

function hasCustomReviewTarget(outsideText: string, vendorQuote: string | undefined): boolean {
  if (vendorQuote) return true
  if (/энерг/i.test(outsideText)) return true
  return false
}

function vendorDeferralRule(
  id: string,
  label: string,
  vendor: string,
  negated: boolean,
  durationText: string,
  explicitDays: string | undefined,
): TreasuryRule {
  if (negated) {
    return {
      id,
      label,
      active: true,
      kind: 'vendor_deferral',
      params: { vendor, days: 0, forbidden: true },
    }
  }
  let days = explicitDays != null ? Number(explicitDays) : parseDeferralDurationDays(durationText)
  if (days == null) days = 30
  return {
    id,
    label,
    active: true,
    kind: 'vendor_deferral',
    params: { vendor, days },
  }
}

export function ruleFromCustomLabel(id: string, label: string): TreasuryRule {
  const normalized = label.trim()
  const outside = textOutsideQuoted(normalized)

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

  const vendorDefer = normalized.match(/отсрочк.*?«([^»]+)»(?:.*?(\d+[,.]?\d*)\s*дн)?/i)
  if (vendorDefer) {
    return vendorDeferralRule(
      id,
      normalized,
      vendorDefer[1],
      negated,
      normalized,
      vendorDefer[2]?.replace(',', '.'),
    )
  }

  const vendorDeferAlt = normalized.match(
    /поставщик[уа]?\s+«([^»]+)».*?(?:отсроч|(\d+[,.]?\d*)\s*дн)/i,
  )
  if (vendorDeferAlt) {
    return vendorDeferralRule(
      id,
      normalized,
      vendorDeferAlt[1],
      negated,
      normalized,
      vendorDeferAlt[2]?.replace(',', '.'),
    )
  }

  if (negated && vendorQuoted) {
    return vendorDeferralRule(id, normalized, vendorQuoted[1], true, normalized, undefined)
  }

  if (/энерг/i.test(outside) && /разрыв|отсроч/i.test(normalized)) {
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

  const vendorQuote = vendorQuoted
  if (hasCustomReviewTarget(outside, vendorQuote?.[1])) {
    return {
      id,
      label: normalized,
      active: true,
      kind: 'custom_review',
      params: {
        vendor: vendorQuote?.[1] ?? '',
        category: /энерг/i.test(outside) ? 'энерг' : '',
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