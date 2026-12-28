import type { TreasuryRule } from '@/domain/types'
import { knownVendorNames } from '@/domain/seed'

function parseMlnRub(text: string): number | null {
  const m = text.match(/(\d+[,.]?\d*)\s*млн/i)
  if (!m) return null
  return Math.round(Number(m[1].replace(',', '.')) * 1_000_000)
}

const QUOTED_VENDOR_PATTERNS = [
  /«([^»]+)»/,
  /"([^"]+)"/,
  /\u201c([^\u201d]+)\u201d/,
  /„([^"]+)"/,
  /'([^']+)'/,
] as const

const QUOTED_SPAN_PATTERNS = [
  /«[^»]*»/g,
  /"[^"]*"/g,
  /\u201c[^\u201d]*\u201d/g,
  /„[^"]*"/g,
  /'[^']*'/g,
] as const

/** Text with all quote styles (and matched known vendor spans) removed for category heuristics. */
export function textOutsideQuoted(text: string): string {
  let out = text
  for (const pattern of QUOTED_SPAN_PATTERNS) {
    out = out.replace(pattern, ' ')
  }
  for (const vendor of knownVendorNames()) {
    const re = new RegExp(vendor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
    out = out.replace(re, ' ')
  }
  return out
}

function findAllQuotedFragments(text: string): { fragment: string; index: number }[] {
  const seen = new Set<string>()
  const results: { fragment: string; index: number }[] = []
  for (const pattern of QUOTED_VENDOR_PATTERNS) {
    const re = new RegExp(pattern.source, pattern.flags.includes('i') ? 'gi' : 'g')
    for (const m of text.matchAll(re)) {
      if (!m[1] || m.index === undefined) continue
      const fragment = m[1].trim()
      const key = `${m.index}:${fragment}`
      if (seen.has(key)) continue
      seen.add(key)
      results.push({ fragment, index: m.index })
    }
  }
  results.sort((a, b) => a.index - b.index)
  return results
}

function quotedFragmentNearDeferralCue(text: string, quotes: { fragment: string; index: number }[]): string | null {
  const lower = text.toLowerCase()
  let best: { fragment: string; score: number } | null = null
  for (const q of quotes) {
    const before = lower.slice(Math.max(0, q.index - 48), q.index)
    let score = 0
    if (/поставщик[уа]?\s*$/i.test(before)) score = 10
    else if (/отсроч\w*\s*$/i.test(before)) score = 8
    if (score > 0 && (!best || score > best.score)) best = { fragment: q.fragment, score }
  }
  return best?.fragment ?? null
}

function extractQuotedVendorFragment(text: string): string | null {
  const quotes = findAllQuotedFragments(text)
  if (quotes.length === 0) return null
  if (quotes.length === 1) return quotes[0].fragment

  for (const q of quotes) {
    for (const known of knownVendorNames()) {
      if (known.toLowerCase() === q.fragment.toLowerCase()) return known
    }
  }

  const nearCue = quotedFragmentNearDeferralCue(text, quotes)
  if (nearCue) return nearCue

  return quotes[quotes.length - 1].fragment
}

function canonicalVendorName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return null
  const lower = trimmed.toLowerCase()
  for (const known of knownVendorNames()) {
    if (known.toLowerCase() === lower) return known
  }
  return trimmed
}

function findKnownVendorInText(text: string): string | null {
  const haystack = text.toLowerCase()
  for (const vendor of knownVendorNames()) {
    const needle = vendor.toLowerCase()
    const idx = haystack.indexOf(needle)
    if (idx === -1) continue
    const before = idx > 0 ? haystack[idx - 1] : ''
    const after = idx + needle.length < haystack.length ? haystack[idx + needle.length] : ''
    const boundary = (ch: string) => !ch || !/[0-9a-zа-яё]/i.test(ch)
    if (boundary(before) && boundary(after)) return vendor
  }
  return null
}

export function resolveVendorFromLabel(label: string): string | null {
  const quoted = extractQuotedVendorFragment(label)
  if (quoted) return canonicalVendorName(quoted)
  return findKnownVendorInText(label)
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

const DURATION_NUMBER =
  '(\\d+[,.]?\\d*|одна|одну|один|две|два|три|четыре)'

/** Shared duration parser for vendor and energy deferral labels. Returns null when no duration is stated. */
export function parseDeferralDurationDays(text: string): number | null {
  const lower = text.toLowerCase()

  const comboAnd = lower.match(
    new RegExp(
      `${DURATION_NUMBER}\\s*недел[а-яё]*\\s+и\\s+(\\d+[,.]?\\d*)\\s*дн[а-яё]*`,
    ),
  )
  if (comboAnd) {
    const weeks = parseNumberToken(comboAnd[1])
    const days = parseNumberToken(comboAnd[2])
    if (weeks != null && days != null) return weeks * 7 + days
  }

  const comboSpace = lower.match(
    new RegExp(
      `${DURATION_NUMBER}\\s*недел[а-яё]*\\s+(\\d+[,.]?\\d*)\\s*дн[а-яё]*`,
    ),
  )
  if (comboSpace) {
    const weeks = parseNumberToken(comboSpace[1])
    const days = parseNumberToken(comboSpace[2])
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

/** Duration for vendor deferral labels (allows bare «N дней» without «отсрочка»). */
export function parseVendorRuleDurationDays(text: string): number | null {
  const shared = parseDeferralDurationDays(text)
  if (shared != null) return shared

  const lower = text.toLowerCase()
  let m = lower.match(/(\d+[,.]?\d*)\s*дн[а-яё]*/)
  if (m) return parseNumberToken(m[1])

  m = lower.match(new RegExp(`${DURATION_NUMBER}\\s*недел[а-яё]*`))
  if (m) {
    const w = parseNumberToken(m[1])
    if (w != null) return w * 7
  }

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

function hasCustomReviewTarget(outsideText: string, vendorName: string | undefined): boolean {
  if (vendorName) return true
  if (/энерг/i.test(outsideText)) return true
  return false
}

function isVendorDeferralLabel(normalized: string, negated: boolean, vendor: string | null): boolean {
  if (!vendor) return false
  if (negated) return true
  if (/отсроч/i.test(normalized)) return true
  if (
    /поставщик/i.test(normalized) &&
    (/отсроч/i.test(normalized) || /\d+[,.]?\d*\s*дн/i.test(normalized))
  ) {
    return true
  }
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
  let days = parseVendorRuleDurationDays(durationText)
  if (days == null && explicitDays != null) days = Number(explicitDays)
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
  const resolvedVendor = resolveVendorFromLabel(normalized)

  if (isVendorDeferralLabel(normalized, negated, resolvedVendor) && resolvedVendor) {
    return vendorDeferralRule(id, normalized, resolvedVendor, negated, normalized, undefined)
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

  if (hasCustomReviewTarget(outside, resolvedVendor ?? undefined)) {
    return {
      id,
      label: normalized,
      active: true,
      kind: 'custom_review',
      params: {
        vendor: resolvedVendor ?? '',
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