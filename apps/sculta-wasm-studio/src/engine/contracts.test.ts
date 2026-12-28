import { describe, expect, it } from 'vitest'
import { defaultCode } from '../domain/presets.ts'
import { contractsFromFailure, parseAssertFailure, parseAsserts, stripAsserts } from './contracts.ts'

describe('contract auditor', () => {
  it('reads every assert line from a preset script', () => {
    const asserts = parseAsserts(defaultCode('hinge'))
    expect(asserts.map((item) => item.message)).toEqual([
      'основание на плоскости',
      'зазор стойки',
      'поворот рычага',
    ])
  })

  it('strips assert lines so a broken contract can still rebuild the mesh', () => {
    const stripped = stripAsserts(defaultCode('hinge'))
    expect(stripped).not.toContain('assert ')
    expect(stripped).toContain('post = cyl')
  })

  it('formats the exact Sculta delta from a failed clearance contract', () => {
    const diagnostic =
      "line 16: invariant violation on 'assert': зазор стойки (expected 0.400000 >= 2.000000 (delta=-1.600000)) (auto-rolled back)"
    expect(parseAssertFailure(diagnostic)).toEqual({
      message: 'зазор стойки',
      expected: '0.400000 >= 2.000000',
      deltaMm: -1.6,
    })
    const checks = contractsFromFailure(defaultCode('hinge'), diagnostic)
    expect(checks[0]?.status).toBe('pass')
    expect(checks[1]?.status).toBe('fail')
    expect(checks[1]?.deltaMm).toBe(-1.6)
    expect(checks[2]?.status).toBe('skipped')
  })
})
