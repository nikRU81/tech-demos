import { tokens } from './tokens'
import type { BBox, CorpusBlock, CorpusIndex, CorpusSection, CorpusUnit, TableRow } from './types'

export type PageWord = {
  text: string
  x0: number
  top: number
  x1: number
  bottom: number
}

export type PageExtract = {
  page: number
  width: number
  height: number
  words: PageWord[]
}

const NUMBER = /^[(\-–—]?[$€£]?\(?-?\d[\d,]*(\.\d+)?%?\)?[)%]?$/

function union(boxes: BBox[]): BBox {
  return [
    Math.min(...boxes.map((b) => b[0])),
    Math.min(...boxes.map((b) => b[1])),
    Math.max(...boxes.map((b) => b[2])),
    Math.max(...boxes.map((b) => b[3])),
  ]
}

function linesOf(words: PageWord[]): PageWord[][] {
  const sorted = [...words].sort((a, b) => a.top - b.top || a.x0 - b.x0)
  const lines: PageWord[][] = []
  for (const word of sorted) {
    const last = lines[lines.length - 1]
    if (last && Math.abs(last[0]!.top - word.top) < 3) last.push(word)
    else lines.push([word])
  }
  return lines.map((line) => line.sort((a, b) => a.x0 - b.x0))
}

function isHeading(text: string): boolean {
  return /^\d+(\.\d+)*\.?\s+\S/.test(text) || /^(раздел|статья)\s+\d+/i.test(text)
}

export function indexExtractedPages(title: string, file: string, pages: PageExtract[]): CorpusIndex {
  const docId = 'local'
  const blocks: CorpusBlock[] = []
  const units: CorpusUnit[] = []
  const rows: TableRow[] = []
  const sections: CorpusSection[] = []
  let sectionId: string | null = null
  let blockIdx = 0
  let unitIdx = 0
  let sectionIdx = 0

  for (const page of pages) {
    const lines = linesOf(page.words)
    let i = 0
    while (i < lines.length) {
      const line = lines[i]!
      const text = line.map((w) => w.text).join(' ')
      const bbox = union(line.map((w) => [w.x0, w.top, w.x1, w.bottom] as BBox))
      const numeric = line.filter((w) => NUMBER.test(w.text.replace(/\s/g, '')))
      const maybeTable = numeric.length >= 2 && line.length >= 3
      if (maybeTable) {
        const tableLines = [line]
        let j = i + 1
        while (j < lines.length) {
          const next = lines[j]!
          const nums = next.filter((w) => NUMBER.test(w.text.replace(/\s/g, '')))
          if (nums.length < 1 || next.length < 2) break
          tableLines.push(next)
          j += 1
        }
        if (tableLines.length >= 2) {
          const header = tableLines[0]!.map((w) => w.text)
          const body = tableLines.slice(1).map((row) => row.map((w) => w.text))
          const tableBox = union(tableLines.flat().map((w) => [w.x0, w.top, w.x1, w.bottom] as BBox))
          const id = `${docId}:b${blockIdx++}`
          blocks.push({
            id,
            docId,
            idx: blockIdx,
            sectionId,
            kind: 'table',
            page: page.page,
            bbox: tableBox,
            text: tableLines.map((row) => row.map((w) => w.text).join(' ')).join('\n'),
            tokens: tokens(text),
            header,
            rows: body,
            caption: '',
            leadIn: '',
          })
          units.push({
            id: `${docId}:u${unitIdx++}`,
            docId,
            blockId: id,
            kind: 'table',
            text: blocks[blocks.length - 1]!.text,
            context: title,
            page: page.page,
            bbox: tableBox,
            rowIndex: null,
            tokens: tokens(blocks[blocks.length - 1]!.text),
          })
          tableLines.slice(1).forEach((rowWords, rowIndex) => {
            const rowBox = union(rowWords.map((w) => [w.x0, w.top, w.x1, w.bottom] as BBox))
            const label = rowWords.find((w) => !NUMBER.test(w.text))?.text ?? rowWords[0]!.text
            const values = rowWords.filter((w) => NUMBER.test(w.text)).map((w) => w.text)
            rows.push({
              blockId: id,
              rowIndex,
              label,
              values,
              page: page.page,
              bbox: rowBox,
              cells: rowWords.map((w) => ({
                text: w.text,
                bbox: [w.x0, w.top, w.x1, w.bottom],
                role: NUMBER.test(w.text) ? 'value' : 'label',
              })),
            })
            units.push({
              id: `${docId}:u${unitIdx++}`,
              docId,
              blockId: id,
              kind: 'row',
              text: `${label} | ${values.join(' | ')}`,
              context: title,
              page: page.page,
              bbox: rowBox,
              rowIndex,
              tokens: tokens(label),
            })
          })
          i = j
          continue
        }
      }

      const kind = isHeading(text) ? 'heading' : 'paragraph'
      if (kind === 'heading') {
        sectionId = `${docId}:s${sectionIdx}`
        sections.push({
          id: sectionId,
          docId,
          idx: sectionIdx++,
          parentId: null,
          level: 1,
          title: text,
          page: page.page,
          pageEnd: page.page,
          tokens: tokens(text),
        })
      }
      const id = `${docId}:b${blockIdx++}`
      blocks.push({
        id,
        docId,
        idx: blockIdx,
        sectionId,
        kind,
        page: page.page,
        bbox,
        text,
        tokens: tokens(text),
        header: null,
        rows: null,
        caption: '',
        leadIn: '',
      })
      units.push({
        id: `${docId}:u${unitIdx++}`,
        docId,
        blockId: id,
        kind: 'block',
        text,
        context: title,
        page: page.page,
        bbox,
        rowIndex: null,
        tokens: tokens(text),
      })
      i += 1
    }
  }

  const corpusTokens = blocks.reduce((sum, block) => sum + block.tokens, 0)
  return {
    version: 1,
    pdfctxVersion: 'client-index',
    bboxUnits: 'pdf-points-top-left',
    documents: [
      {
        id: docId,
        slug: 'local',
        title,
        file,
        pages: pages.length,
        pageWidth: pages[0]?.width ?? 595,
        pageHeight: pages[0]?.height ?? 842,
        tokens: corpusTokens,
      },
    ],
    sections,
    blocks,
    units,
    rows,
    corpusTokens,
  }
}
