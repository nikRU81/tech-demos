import { describe, expect, test } from 'bun:test'
import { defaultCloseInput, runClose } from './pipeline'
import { tieOut } from './posting'

describe('integer kopeck tie-out', () => {
  test('every staged document balances debit and credit in kopecks', () => {
    const result = runClose(defaultCloseInput())
    expect(result.phase).toBe('ready')
    if (result.phase !== 'ready') return
    expect(result.tieOutAll.balanced).toBe(true)
    expect(result.tieOutAll.debitKopecks).toBe(result.tieOutAll.creditKopecks)
    for (const document of result.documents) {
      const local = tieOut(document.legs)
      expect(local.balanced).toBe(true)
      expect(Number.isInteger(local.debitKopecks)).toBe(true)
    }
  })

  test('VAT rounding adjustment is applied on the drifted extracted VAT', () => {
    const result = runClose(defaultCloseInput())
    expect(result.phase).toBe('ready')
    if (result.phase !== 'ready') return
    const calibration = result.documents.find((item) => item.document.id === 'СФ-0550')
    expect(calibration).toBeDefined()
    expect(calibration?.vatExtractedKopecks).toBe(1_900_001)
    expect(calibration?.vatComputedKopecks).toBe(1_900_000)
    expect(calibration?.roundingAdjustmentKopecks).toBe(-1)
  })
})
