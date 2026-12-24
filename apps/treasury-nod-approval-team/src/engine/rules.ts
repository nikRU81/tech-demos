import type { RuleKind, TreasuryRule } from '@/domain/types'

export function getActiveRules(rules: TreasuryRule[]): TreasuryRule[] {
  return rules.filter((r) => r.active)
}

function lastActiveRuleOfKind(rules: TreasuryRule[], kind: RuleKind): TreasuryRule | null {
  const active = getActiveRules(rules).filter((r) => r.kind === kind)
  return active.at(-1) ?? null
}

export function getMinCashBufferRub(rules: TreasuryRule[]): number | null {
  const hit = lastActiveRuleOfKind(rules, 'min_cash_buffer')
  if (!hit) return null
  return Number(hit.params.amountRub)
}

export function getMaxSinglePaymentRub(rules: TreasuryRule[]): number | null {
  const hit = lastActiveRuleOfKind(rules, 'max_single_payment')
  if (!hit) return null
  return Number(hit.params.amountRub)
}

export function getActDiscrepancyMaxPct(rules: TreasuryRule[]): number | null {
  const hit = lastActiveRuleOfKind(rules, 'act_discrepancy_block')
  if (!hit) return null
  return Number(hit.params.maxPct)
}

export function getVendorDeferralDays(rules: TreasuryRule[], vendor: string): number | null {
  const active = getActiveRules(rules).filter((r) => r.kind === 'vendor_deferral')
  const matching = active.filter(
    (r) => String(r.params.vendor ?? '').toLowerCase() === vendor.toLowerCase(),
  )
  const hit = matching.at(-1)
  if (!hit) return null
  if (hit.params.forbidden === true) return 0
  return Number(hit.params.days)
}

export function getVendorDeferralForbidRule(
  rules: TreasuryRule[],
  vendor: string,
): TreasuryRule | null {
  const active = getActiveRules(rules).filter((r) => r.kind === 'vendor_deferral')
  const matching = active.filter(
    (r) => String(r.params.vendor ?? '').toLowerCase() === vendor.toLowerCase(),
  )
  const latest = matching.at(-1)
  if (!latest || latest.params.forbidden !== true) return null
  return latest
}

export function getActiveEnergyGapDeferRule(rules: TreasuryRule[]): TreasuryRule | null {
  return lastActiveRuleOfKind(rules, 'energy_gap_defer')
}

export function isEnergyGapDeferForbidden(rules: TreasuryRule[]): boolean {
  return getActiveEnergyGapDeferRule(rules)?.params.forbidden === true
}

export function getEnergyGapDeferWeeks(rules: TreasuryRule[]): number | null {
  const hit = lastActiveRuleOfKind(rules, 'energy_gap_defer')
  if (!hit || hit.params.forbidden === true) return null
  return Number(hit.params.maxWeekShift ?? 2)
}

export function getEnergyGapDeferMaxDays(rules: TreasuryRule[]): number | null {
  const hit = lastActiveRuleOfKind(rules, 'energy_gap_defer')
  if (!hit || hit.params.forbidden === true) return null
  return Number(hit.params.maxDays ?? 14)
}

export function getCustomReviewRules(rules: TreasuryRule[]): TreasuryRule[] {
  return getActiveRules(rules).filter(
    (r) =>
      r.kind === 'custom_review' &&
      r.params.enforceReview !== false,
  )
}

export function ruleAppliesToPayment(rule: TreasuryRule, vendor: string, category: string): boolean {
  if (rule.kind === 'vendor_deferral') {
    return String(rule.params.vendor).toLowerCase() === vendor.toLowerCase()
  }
  if (rule.kind === 'energy_gap_defer') {
    return category.toLowerCase().includes('энерг')
  }
  if (rule.kind === 'custom_review') {
    if (rule.params.enforceReview === false) return false
    const vendorNeedle = String(rule.params.vendor ?? '')
    const categoryNeedle = String(rule.params.category ?? '')
    if (!vendorNeedle && !categoryNeedle) return false
    if (vendorNeedle && vendorNeedle.toLowerCase() !== vendor.toLowerCase()) return false
    if (categoryNeedle && !category.toLowerCase().includes(categoryNeedle.toLowerCase())) {
      return false
    }
    return true
  }
  return true
}