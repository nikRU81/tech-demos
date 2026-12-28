import type { ResolveConfig } from './types.ts'

const LEGAL_FORMS = [
  'общество с ограниченной ответственностью',
  'акционерное общество',
  'ооо',
  'пао',
  'зао',
  'ао',
]

export function normalizeEntity(value: string, config: ResolveConfig): string {
  let text = value.toLocaleLowerCase('ru-RU')
  if (config.normalizeHyphensQuotes) {
    text = text.replace(/[«»""„"'`]/g, ' ')
    text = text.replace(/[-–—]/g, ' ')
    text = text.replace(/[.,]/g, ' ')
  }
  if (config.stripLegalForm) {
    for (const form of LEGAL_FORMS) {
      const pattern = new RegExp(`(?:^|\\s)${form}(?:\\s|$)`, 'g')
      text = text.replace(pattern, ' ')
    }
  }
  return text.replace(/\s+/g, ' ').trim()
}

export function compactEntity(value: string, config: ResolveConfig): string {
  return normalizeEntity(value, config).replace(/\s+/g, '')
}

function bigrams(value: string): string[] {
  if (value.length < 2) return value ? [value] : []
  const grams: string[] = []
  for (let i = 0; i < value.length - 1; i += 1) {
    grams.push(value.slice(i, i + 2))
  }
  return grams
}

export function diceCoefficient(a: string, b: string): number {
  if (!a && !b) return 1
  if (!a || !b) return 0
  const left = bigrams(a)
  const right = bigrams(b)
  const counts = new Map<string, number>()
  for (const gram of left) {
    counts.set(gram, (counts.get(gram) ?? 0) + 1)
  }
  let overlap = 0
  for (const gram of right) {
    const leftCount = counts.get(gram) ?? 0
    if (leftCount > 0) {
      overlap += 1
      counts.set(gram, leftCount - 1)
    }
  }
  return (2 * overlap) / (left.length + right.length)
}

export function entitySimilarity(a: string, b: string, config: ResolveConfig): number {
  const compactA = compactEntity(a, config)
  const compactB = compactEntity(b, config)
  if (compactA && compactA === compactB) return 1
  return diceCoefficient(compactA, compactB)
}

export function pickCanonical(variants: string[], kind: 'supplier' | 'sku'): string {
  const ranked = [...variants].sort((a, b) => {
    if (kind === 'supplier') {
      const score = (name: string) => {
        if (/^(ООО|АО) «.+»$/.test(name)) return 3
        if (name.includes('«')) return 2
        return 1
      }
      const delta = score(b) - score(a)
      if (delta !== 0) return delta
    }
    if (b.length !== a.length) return b.length - a.length
    return a.localeCompare(b, 'ru')
  })
  return ranked[0] ?? variants[0] ?? ''
}
