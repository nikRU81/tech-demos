import { describe, expect, test } from 'bun:test'
import { defaultCloseInput, runClose } from './pipeline'
import { applySchemaDrift, checkSchema, DRIFT_ACTUAL, DRIFT_EXPECTED } from './schema'
import { CANONICAL_EXTRACTS } from './seed'

describe('schema drift guard', () => {
  test('canonical extracts pass the morning schema check', () => {
    const gate = checkSchema(CANONICAL_EXTRACTS)
    expect(gate.ok).toBe(true)
  })

  test('renamed VAT column fails loudly and names the subsidiary file', () => {
    const drifted = applySchemaDrift(CANONICAL_EXTRACTS, true)
    const gate = checkSchema(drifted)
    expect(gate.ok).toBe(false)
    if (gate.ok) return
    expect(gate.filename).toBe('snab_oborotka_2026-12.csv')
    expect(gate.subsidiaryName).toBe('СевКонтур-Снаб')
    expect(gate.expectedColumn).toBe(DRIFT_EXPECTED)
    expect(gate.actualColumn).toBe(DRIFT_ACTUAL)
  })

  test('schema drift blocks journal generation', () => {
    const result = runClose({ ...defaultCloseInput(), driftEnabled: true })
    expect(result.phase).toBe('schema_blocked')
    if (result.phase !== 'schema_blocked') return
    expect(result.schema.filename).toBe('snab_oborotka_2026-12.csv')
  })
})
