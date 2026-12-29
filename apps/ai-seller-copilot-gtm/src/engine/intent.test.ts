import { describe, expect, test } from 'bun:test'
import {
  classifyIntentByEmbeddings,
  classifyIntentLexical,
  cosineSimilarity,
} from './intent'

describe('intent classifier', () => {
  test('lexical engine labels interested, objection, not now and unsubscribe', () => {
    expect(classifyIntentLexical('Давайте созвонимся, нам интересно предложение').label).toBe('interested')
    expect(classifyIntentLexical('Цена выше, нужна скидка иначе тендер не пройдём').label).toBe('objection')
    expect(classifyIntentLexical('Сейчас бюджет закрыт, вернёмся в следующем квартале').label).toBe('not_now')
    expect(classifyIntentLexical('Не пишите нам больше и удалите из рассылки').label).toBe('unsubscribe')
  })

  test('embedding engine picks the nearest prototype', () => {
    const interested = classifyIntentByEmbeddings(
      [1, 0, 0],
      {
        interested: [[0.98, 0.02, 0]],
        objection: [[0, 1, 0]],
        not_now: [[0, 0, 1]],
        unsubscribe: [[0.1, 0.1, 0.1]],
      },
    )
    expect(interested.label).toBe('interested')
    expect(interested.engine).toBe('embeddings')
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1)
  })
})
