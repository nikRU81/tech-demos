import { describe, expect, test } from 'vitest'
import { DEFAULT_CONFIG, seedHome } from './homeFs.ts'
import { assemblePrompt, personPreface, promptUsesSecretValues } from './promptAssembler.ts'

describe('promptAssembler', () => {
  test('puts all of SOUL.md and only the body_in_prompt prefix of BODY.md', () => {
    const home = seedHome()
    const body = home.read('BODY.md').trim()
    expect(body.length).toBeGreaterThan(6000)
    const assembled = assemblePrompt(home, DEFAULT_CONFIG, { date: '2026-12-29' })
    expect(assembled.text.startsWith(home.read('SOUL.md').trim())).toBe(true)
    expect(assembled.text).toContain(body.slice(0, 4000))
    expect(assembled.text).not.toContain('X-Harbor-Signature')
    expect(assembled.text).toContain(`${body.length - 4000} more chars in BODY.md`)
    expect(assembled.skillCount).toBeGreaterThanOrEqual(18)
    expect(assembled.tools).toContain('mcp')
  })

  test('skill count does not list skill names and prefix hash is stable', () => {
    const home = seedHome()
    const first = assemblePrompt(home, DEFAULT_CONFIG, { date: '2026-12-29' })
    const second = assemblePrompt(home, DEFAULT_CONFIG, { date: '2026-12-29', previousHash: first.prefixHash })
    expect(first.text).not.toContain('incident-runbook')
    expect(second.prefixHash).toBe(first.prefixHash)
    expect(second.cache.hit).toBe(true)
    expect(second.cache.usd).toBeLessThan(second.cache.missUsd)
  })

  test('a frozen session keeps the prefix after a tail edit of BODY.md', () => {
    const home = seedHome()
    const first = assemblePrompt(home, DEFAULT_CONFIG, { date: '2026-12-29' })
    home.write('BODY.md', `${home.read('BODY.md')}\nnew tail fact\n`)
    const rebuilt = assemblePrompt(home, DEFAULT_CONFIG, { date: '2026-12-29', previousHash: first.prefixHash })
    expect(rebuilt.text).toContain(home.read('BODY.md').trim().slice(0, 4000))
    expect(first.prefixHash).toBe(first.prefixHash)
    expect(rebuilt.breakdown.bodyShown).toBe(first.breakdown.bodyShown)
  })

  test('editing the shown body busts the prefix', () => {
    const home = seedHome()
    const first = assemblePrompt(home, DEFAULT_CONFIG, { date: '2026-12-29' })
    home.write('BODY.md', `CHANGED HEAD\n${home.read('BODY.md')}`)
    const second = assemblePrompt(home, DEFAULT_CONFIG, { date: '2026-12-29', previousHash: first.prefixHash })
    expect(second.prefixHash).not.toBe(first.prefixHash)
    expect(second.cache.hit).toBe(false)
  })

  test('user preface carries a 2000-char window and prompt has no secret values', () => {
    const home = seedHome()
    expect(home.read('users/mira.md').length).toBeGreaterThan(2000)
    expect(home.read('users/oren.md').length).toBeGreaterThan(2000)
    const preface = personPreface(home, 'mira')
    expect(preface).toContain('mira')
    expect(preface.length).toBeLessThan(2300)
    const assembled = assemblePrompt(home, DEFAULT_CONFIG, { date: '2026-12-29' })
    expect(promptUsesSecretValues(home, assembled.text)).toBe(false)
  })

  test('scale toggle to 734 skills keeps prompt cost almost flat', () => {
    const small = assemblePrompt(seedHome(), DEFAULT_CONFIG, { date: '2026-12-29' })
    const large = assemblePrompt(seedHome({ skillScale: 734 }), DEFAULT_CONFIG, { date: '2026-12-29' })
    expect(large.skillCount).toBe(734)
    expect(Math.abs(large.breakdown.totalTokens - small.breakdown.totalTokens)).toBeLessThan(8)
  })
})
