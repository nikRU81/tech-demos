import type { RouteResult, VisualFamily } from '../domain/types.ts'

const FAMILIES: VisualFamily[] = [
  'native-table',
  'svg-small-multiples',
  'hardware-cutaway',
  'architecture-flow',
  'skip-prose-only',
]

type Rule = {
  family: VisualFamily
  weight: number
  pattern: RegExp
}

const RULES: Rule[] = [
  { family: 'skip-prose-only', weight: 8, pattern: /только текст|без визуал|график не нужен|прозой|text[- ]only|no chart/i },
  { family: 'native-table', weight: 6, pattern: /таблиц|спецификац|матриц[аы] параметр|паспорт|spec matrix|native table/i },
  { family: 'hardware-cutaway', weight: 6, pattern: /разрез|выноск|анатом|сло[йия]|cutaway|корпус|теплоотвод|излучател/i },
  { family: 'architecture-flow', weight: 6, pattern: /схем[аы] поток|конвейер|пайплайн|pipeline|архитектур|задержк|пропуск|tdc|dsp/i },
  { family: 'svg-small-multiples', weight: 6, pattern: /сравн|малых кратн|small multiple|вт.?ч\/кг|цикл|хими[яи]|lfp|nmc|na-ion|две оси/i },
]

export function routeBrief(brief: string): RouteResult {
  const text = brief.trim()
  const scores = emptyScores()
  if (text.length === 0) {
    scores['skip-prose-only'] = 1
    return {
      family: 'skip-prose-only',
      reason: 'Пустой бриф не содержит свидетельств, поэтому визуал не строится.',
      scores,
    }
  }

  for (const rule of RULES) {
    if (rule.pattern.test(text)) {
      scores[rule.family] += rule.weight
    }
  }

  if (/\d/.test(text) && /(вт|кг|мс|нс|%|\$)/i.test(text)) {
    scores['svg-small-multiples'] += 2
    scores['architecture-flow'] += 1
    scores['native-table'] += 1
  }

  if (scores['skip-prose-only'] >= 8 && maxOther(scores) < 8) {
    return {
      family: 'skip-prose-only',
      reason: 'Бриф просит обойтись прозой и не даёт ряда, слоя или таблицы. Правило restraint оставляет 0 визуалов.',
      scores,
    }
  }

  const family = pickFamily(scores)
  return {
    family,
    reason: reasonFor(family, scores),
    scores,
  }
}

function emptyScores(): Record<VisualFamily, number> {
  return {
    'native-table': 0,
    'svg-small-multiples': 0,
    'hardware-cutaway': 0,
    'architecture-flow': 0,
    'skip-prose-only': 0,
  }
}

function maxOther(scores: Record<VisualFamily, number>): number {
  return Math.max(
    scores['native-table'],
    scores['svg-small-multiples'],
    scores['hardware-cutaway'],
    scores['architecture-flow'],
  )
}

function pickFamily(scores: Record<VisualFamily, number>): VisualFamily {
  let best: VisualFamily = 'skip-prose-only'
  let bestScore = -1
  for (const family of FAMILIES) {
    if (scores[family] > bestScore) {
      best = family
      bestScore = scores[family]
    }
  }
  if (bestScore <= 0) {
    return 'skip-prose-only'
  }
  return best
}

function reasonFor(family: VisualFamily, scores: Record<VisualFamily, number>): string {
  switch (family) {
    case 'native-table':
      return 'Бриф просит перечень параметров. Правило маршрутизации оставляет таблицу нативным Markdown или HTML и не переводит её в PNG.'
    case 'svg-small-multiples':
      return 'Бриф сравнивает несколько рядов с единицами. Малые кратные держат одну шкалу на панель и не ставят вторую ось.'
    case 'hardware-cutaway':
      return 'Бриф описывает слои узла. Разрез ставит предмет без рамки, а подписи уводит в поля на волосяных выносках.'
    case 'architecture-flow':
      return 'Бриф задаёт конвейер с задержкой и пропуском. Схема потока пишет числа прямо на узлах и рёбрах.'
    case 'skip-prose-only':
      return scores['skip-prose-only'] > 0
        ? 'Бриф просит обойтись прозой. Визуал не добавляет понимания, поэтому маршрутизатор его пропускает.'
        : 'В брифе нет таблицы, ряда, слоёв узла или конвейера. Проза достаточна.'
    default: {
      const exhaustive: never = family
      return exhaustive
    }
  }
}
