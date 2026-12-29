import { describe, expect, test } from 'bun:test'
import { INCOMING_PACKAGES } from './corpus'
import { diffContract, extractTerms } from './contractDiff'

describe('contractDiff', () => {
  test('request package flags payment, penalty, liability, delivery and price', () => {
    const text = INCOMING_PACKAGES[0]!.text
    const terms = extractTerms(text)
    expect(terms.paymentDays).toBe(90)
    expect(terms.penaltyPercentPerDay).toBe(0.5)
    expect(terms.penaltyUnlimited).toBe(true)
    expect(terms.liabilityUnlimited).toBe(true)
    expect(terms.deliveryDays).toBe(20)
    expect(terms.priceIndexForbidden).toBe(true)
    const rows = diffContract(text)
    expect(rows.map((row) => row.term).sort()).toEqual(
      ['delivery', 'liability', 'payment', 'penalty', 'price'].sort(),
    )
    expect(rows.every((row) => row.redline.length > 0)).toBe(true)
  })

  test('commercial request flags only the indexation cap', () => {
    const rows = diffContract(INCOMING_PACKAGES[2]!.text)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.term).toBe('price')
    expect(rows[0]?.incoming).toContain('12%')
  })
})
