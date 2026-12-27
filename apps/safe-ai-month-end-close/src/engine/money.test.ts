import { describe, expect, test } from 'bun:test'
import { applyBps, formatRub, rublesToKopecks } from './money'

describe('kopeck money', () => {
  test('formats rubles with thin spaces and a comma', () => {
    expect(formatRub(124_500_000)).toBe('1 245 000,00 ₽')
  })

  test('basis-point rebate stays in integer kopecks', () => {
    expect(applyBps(124_500_000, 250)).toBe(3_112_500)
    expect(rublesToKopecks(50_000)).toBe(5_000_000)
  })
})
