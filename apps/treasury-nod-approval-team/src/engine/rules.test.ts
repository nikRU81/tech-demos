import { describe, expect, test } from 'bun:test'
import { defaultRules } from '../domain/seed'
import type { TreasuryRule } from '../domain/types'
import { getActDiscrepancyMaxPct, getMinCashBufferRub } from './rules'

describe('rule precedence', () => {
  test('uses the last active rule of the same kind', () => {
    const rules: TreasuryRule[] = [
      ...defaultRules(),
      {
        id: 'rule-act-custom',
        label: 'Допуск расхождения до 5%',
        active: true,
        kind: 'act_discrepancy_block',
        params: { maxPct: 5 },
      },
      {
        id: 'rule-buffer-custom',
        label: 'Неснижаемый остаток 10 млн',
        active: true,
        kind: 'min_cash_buffer',
        params: { amountRub: 10_000_000 },
      },
    ]
    expect(getActDiscrepancyMaxPct(rules)).toBe(5)
    expect(getMinCashBufferRub(rules)).toBe(10_000_000)
  })
})