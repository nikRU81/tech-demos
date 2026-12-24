import type { TreasuryRule } from '@/domain/types'

export function getActiveRules(rules: TreasuryRule[]): TreasuryRule[] {
  return rules.filter((r) => r.active)
}

export function getMinCashBufferRub(rules: TreasuryRule[]): number {
  const hit = getActiveRules(rules).find((r) => r.kind === 'min_cash_buffer')
  if (!hit) return 18_000_000
  return Number(hit.params.amountRub)
}

export function getMaxSinglePaymentRub(rules: TreasuryRule[]): number {
  const hit = getActiveRules(rules).find((r) => r.kind === 'max_single_payment')
  if (!hit) return 4_500_000
  return Number(hit.params.amountRub)
}

export function getActDiscrepancyMaxPct(rules: TreasuryRule[]): number {
  const hit = getActiveRules(rules).find((r) => r.kind === 'act_discrepancy_block')
  if (!hit) return 2
  return Number(hit.params.maxPct)
}

export function getVendorDeferralDays(rules: TreasuryRule[], vendor: string): number | null {
  const active = getActiveRules(rules).filter((r) => r.kind === 'vendor_deferral')
  for (const rule of active) {
    const v = String(rule.params.vendor ?? '')
    if (v.toLowerCase() === vendor.toLowerCase()) {
      return Number(rule.params.days)
    }
  }
  return null
}

export function ruleAppliesToPayment(rule: TreasuryRule, vendor: string, category: string): boolean {
  if (rule.kind === 'vendor_deferral') {
    return String(rule.params.vendor).toLowerCase() === vendor.toLowerCase()
  }
  if (rule.kind === 'custom_note') {
    const tag = String(rule.params.tag ?? '')
    if (tag === 'energy_defer') return category.toLowerCase().includes('энерг')
  }
  return true
}