import { parseNumber } from './numbers'
import type { Citation, CorpusIndex, TableRow } from './types'

export function rowsForDoc(corpus: CorpusIndex, slug: string): TableRow[] {
  const doc = corpus.documents.find((item) => item.slug === slug)
  if (!doc) return []
  const blockIds = new Set(corpus.blocks.filter((block) => block.docId === doc.id).map((block) => block.id))
  return corpus.rows.filter((row) => blockIds.has(row.blockId))
}

export function findRow(corpus: CorpusIndex, slug: string, label: string, captionIncludes?: string): TableRow | null {
  const rows = rowsForDoc(corpus, slug).filter((row) => row.label === label)
  if (!captionIncludes) return rows[0] ?? null
  return (
    rows.find((row) => {
      const block = corpus.blocks.find((item) => item.id === row.blockId)
      return (block?.caption ?? '').includes(captionIncludes)
    }) ?? null
  )
}

export function cellCitation(corpus: CorpusIndex, row: TableRow, role: string): Citation | null {
  const cell = row.cells.find((item) => item.role === role) ?? row.cells.find((item) => item.text === role)
  const block = corpus.blocks.find((item) => item.id === row.blockId)
  if (!block) return null
  return {
    docId: block.docId,
    blockId: row.blockId,
    page: row.page,
    bbox: cell?.bbox ?? row.bbox,
    text: cell ? `${row.label} · ${cell.role}: ${cell.text}` : row.label,
    label: row.label,
  }
}

export function rowValue(row: TableRow, role: string): { raw: string; value: number | null } {
  const cell = row.cells.find((item) => item.role === role)
  const raw = cell?.text ?? ''
  return { raw, value: parseNumber(raw) }
}
