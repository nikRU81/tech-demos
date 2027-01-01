import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { AuditLog, timed } from './audit'
import { buildContextPack } from './contextPack'
import { parseCorpus } from './corpus'
import { auditCovenants } from './covenants'
import { parseNumber } from './numbers'
import { searchCorpus } from './search'
import { findRow, rowValue } from './tables'
import { tokens } from './tokens'

const corpus = parseCorpus(
  JSON.parse(readFileSync(join(import.meta.dir, '../../public/index/corpus.json'), 'utf8')),
)

describe('numbers', () => {
  test('parses comma thousands and parentheses', () => {
    expect(parseNumber('48,200')).toBe(48200)
    expect(parseNumber('(7,860)')).toBe(-7860)
    expect(parseNumber('2.98')).toBe(2.98)
    expect(parseNumber('—')).toBeNull()
  })
})

describe('corpus', () => {
  test('loads three multi-page documents and borderless tables', () => {
    expect(corpus.documents).toHaveLength(3)
    expect(corpus.documents.every((doc) => doc.pages >= 3)).toBe(true)
    expect(corpus.blocks.filter((block) => block.kind === 'table').length).toBeGreaterThanOrEqual(8)
    const debt = findRow(corpus, 'statements', 'Чистый долг', 'Расшифровка долга')
    expect(debt).not.toBeNull()
    expect(rowValue(debt!, '2026').value).toBe(51400)
    expect(debt!.bbox[3] - debt!.bbox[1]).toBeLessThan(20)
  })
})

describe('search', () => {
  test('returns a ranked hit under 50 ms', () => {
    const { value, latencyMs } = timed(() => searchCorpus(corpus, 'Чистый долг EBITDA'))
    expect(value.length).toBeGreaterThan(0)
    expect(value[0]?.text.toLowerCase()).toContain('долг')
    expect(latencyMs).toBeLessThan(50)
  })
})

describe('covenants', () => {
  test('all five checks pass with cited inputs', () => {
    const results = auditCovenants(corpus)
    expect(results).toHaveLength(5)
    expect(results.every((item) => item.status === 'pass')).toBe(true)
    expect(results.find((item) => item.id === 'nd-ebitda')?.actual).toBe(2.98)
    expect(results.find((item) => item.id === 'dscr')?.actual).toBe(1.43)
    expect(results.find((item) => item.id === 'capex')?.actual).toBe(7860)
    expect(results.find((item) => item.id === 'liquidity')?.actual).toBe(5920)
    expect(results.find((item) => item.id === 'permitted-debt')?.actual).toBe(3200)
    for (const result of results) {
      expect(result.inputs.some((input) => input.citation?.bbox)).toBe(true)
    }
  })
})

describe('context pack', () => {
  test('respects the token budget and saves tokens versus the corpus', () => {
    const pack = buildContextPack(corpus, 'ковенант DSCR CAPEX', 400)
    expect(pack.usedTokens).toBeLessThanOrEqual(400)
    expect(pack.savedTokens).toBeGreaterThan(0)
    expect(pack.sections.length).toBeGreaterThan(0)
    expect(tokens('abcd')).toBe(1)
  })
})

describe('audit log', () => {
  test('records latency and cumulative tokens', () => {
    const log = new AuditLog()
    log.record('search', { q: 'DSCR' }, 1.2, 1, 3, 12)
    log.record('context_pack', { budget: 400 }, 2.4, 2, 5, 40)
    const entries = log.list()
    expect(entries).toHaveLength(2)
    expect(entries[1]?.cumulativeTokens).toBe(52)
  })
})
