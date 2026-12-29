import { describe, expect, test } from 'bun:test'
import { INCOMING_PACKAGES } from './corpus'
import { draftAnswers, splitClauses } from './rfpAnswer'

describe('rfpAnswer', () => {
  test('splits numbered clauses and drafts cited answers', async () => {
    const clauses = splitClauses(INCOMING_PACKAGES[0]!.text)
    expect(clauses.length).toBe(8)
    expect(clauses[2]?.kind).toBe('payment')
    const answers = await draftAnswers(clauses)
    expect(answers).toHaveLength(clauses.length)
    expect(answers[0]?.citations.length).toBeGreaterThan(0)
    expect(answers[0]?.text).toContain('КП-')
    expect(answers.every((answer) => answer.status === 'ожидает')).toBe(true)
  })
})
