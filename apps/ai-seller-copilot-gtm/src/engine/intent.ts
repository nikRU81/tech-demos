import MiniSearch from 'minisearch'
import { intentLabelSchema, type IntentLabel } from './schema'

export type IntentEngineName = 'embeddings' | 'bm25'

export type IntentResult = {
  label: IntentLabel
  confidence: number
  engine: IntentEngineName
  scores: Record<IntentLabel, number>
}

export const INTENT_PROTOTYPES: Record<IntentLabel, readonly string[]> = {
  interested: [
    'давайте созвонимся на следующей неделе и обсудим поставку',
    'нам интересно предложение, пришлите слоты для встречи',
    'готовы рассмотреть пилот и защиту бюджета',
    'пришлите спецификацию и коммерческие условия',
  ],
  objection: [
    'цена выше чем у текущего поставщика',
    'нас не устраивает отсрочка и срок поставки',
    'нужна скидка иначе тендер не пройдём',
    'сертификаты не покрывают наши требования',
  ],
  not_now: [
    'сейчас бюджет закрыт вернёмся в следующем квартале',
    'пока не актуально напишите позже',
    'проект заморожен до весны',
    'сейчас нет потребности в этой номенклатуре',
  ],
  unsubscribe: [
    'не пишите нам больше и удалите из рассылки',
    'отписываюсь от сообщений',
    'прекратите направлять письма',
    'уберите наш адрес из базы контактов',
  ],
}

const LEXICAL: Record<IntentLabel, readonly string[]> = {
  interested: ['интерес', 'встреч', 'созвон', 'пилот', 'спецификац', 'слот', 'готов', 'давайте', 'коммерческ'],
  objection: ['дорог', 'скидк', 'цена', 'срок', 'сертификат', 'не устраивает', 'конкурент', 'выше'],
  not_now: ['позже', 'квартал', 'заморож', 'не актуал', 'нет потреб', 'весной', 'бюджет закрыт'],
  unsubscribe: ['не пишите', 'отпис', 'удалите', 'прекратите', 'рассылк', 'уберите'],
}

function emptyScores(): Record<IntentLabel, number> {
  return { interested: 0, objection: 0, not_now: 0, unsubscribe: 0 }
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-zа-яё0-9]+/i)
    .filter((token) => token.length > 1)
}

export function cosineSimilarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = Math.min(a.length, b.length)
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < n; i += 1) {
    const av = a[i] ?? 0
    const bv = b[i] ?? 0
    dot += av * bv
    na += av * av
    nb += bv * bv
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

function winner(scores: Record<IntentLabel, number>, engine: IntentEngineName): IntentResult {
  const labels = intentLabelSchema.options
  let best: IntentLabel = 'not_now'
  let bestScore = -Infinity
  let second = -Infinity
  for (const label of labels) {
    const score = scores[label]
    if (score > bestScore) {
      second = bestScore
      bestScore = score
      best = label
    } else if (score > second) {
      second = score
    }
  }
  const confidence = clampConfidence(bestScore, second)
  return { label: best, confidence, engine, scores }
}

function clampConfidence(best: number, second: number): number {
  const gap = Math.max(0, best - Math.max(0, second))
  return Number(Math.min(0.99, Math.max(0.35, 0.45 + gap)).toFixed(3))
}

export function classifyIntentLexical(text: string): IntentResult {
  const hay = text.toLowerCase()
  const scores = emptyScores()
  for (const label of intentLabelSchema.options) {
    for (const marker of LEXICAL[label]) {
      if (hay.includes(marker)) scores[label] += 1
    }
  }

  const mini = new MiniSearch<{ id: string; text: string; label: IntentLabel }>({
    fields: ['text'],
    storeFields: ['label'],
    tokenize,
  })
  const docs = intentLabelSchema.options.flatMap((label) =>
    INTENT_PROTOTYPES[label].map((prototype, index) => ({
      id: `${label}-${index}`,
      text: prototype,
      label,
    })),
  )
  mini.addAll(docs)
  for (const hit of mini.search(text, { prefix: true, fuzzy: 0.2 })) {
    const label = hit.label as IntentLabel
    scores[label] += hit.score
  }

  if (Object.values(scores).every((score) => score === 0)) {
    scores.not_now = 0.2
  }
  return winner(scores, 'bm25')
}

export function classifyIntentByEmbeddings(
  textVector: ArrayLike<number>,
  prototypeVectors: Record<IntentLabel, ArrayLike<number>[]>,
): IntentResult {
  const scores = emptyScores()
  for (const label of intentLabelSchema.options) {
    const vectors = prototypeVectors[label]
    let best = 0
    for (const vector of vectors) {
      best = Math.max(best, cosineSimilarity(textVector, vector))
    }
    scores[label] = Number(best.toFixed(4))
  }
  return winner(scores, 'embeddings')
}

export function classifyIntent(
  text: string,
  embedding?: {
    textVector: ArrayLike<number>
    prototypeVectors: Record<IntentLabel, ArrayLike<number>[]>
  },
): IntentResult {
  if (embedding) {
    return classifyIntentByEmbeddings(embedding.textVector, embedding.prototypeVectors)
  }
  return classifyIntentLexical(text)
}
