import type { BBox, BlockKind, CorpusIndex, UnitKind } from './types'

function isBBox(value: unknown): value is BBox {
  return Array.isArray(value) && value.length === 4 && value.every((n) => typeof n === 'number')
}

function isBlockKind(value: unknown): value is BlockKind {
  return value === 'heading' || value === 'paragraph' || value === 'table'
}

function isUnitKind(value: unknown): value is UnitKind {
  return value === 'block' || value === 'table' || value === 'row'
}

export function parseCorpus(data: unknown): CorpusIndex {
  if (!data || typeof data !== 'object') {
    throw new Error('Индекс повреждён')
  }
  const raw = data as CorpusIndex
  if (!Array.isArray(raw.documents) || !Array.isArray(raw.blocks) || !Array.isArray(raw.units)) {
    throw new Error('В индексе нет документов, блоков или единиц поиска')
  }
  for (const block of raw.blocks) {
    if (!isBlockKind(block.kind) || !isBBox(block.bbox)) {
      throw new Error(`Блок ${block.id} без рамки`)
    }
  }
  for (const unit of raw.units) {
    if (!isUnitKind(unit.kind) || !isBBox(unit.bbox)) {
      throw new Error(`Единица ${unit.id} без рамки`)
    }
  }
  return raw
}

export function documentBySlug(corpus: CorpusIndex, slug: string) {
  const doc = corpus.documents.find((item) => item.slug === slug)
  if (!doc) throw new Error(`Нет документа ${slug}`)
  return doc
}

export function blockById(corpus: CorpusIndex, id: string) {
  return corpus.blocks.find((item) => item.id === id) ?? null
}

export function sectionPath(corpus: CorpusIndex, sectionId: string | null): string[] {
  const path: string[] = []
  let current = sectionId
  while (current) {
    const section = corpus.sections.find((item) => item.id === current)
    if (!section) break
    path.push(section.title)
    current = section.parentId
  }
  return path.reverse()
}
