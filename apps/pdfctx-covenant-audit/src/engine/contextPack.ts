import { sectionPath } from './corpus'
import { searchCorpus } from './search'
import { tokens } from './tokens'
import type { ContextPack, CorpusIndex, PackedBlock } from './types'

export function buildContextPack(corpus: CorpusIndex, query: string, budgetTokens: number): ContextPack {
  const hits = searchCorpus(corpus, query, { k: 50, perPageCap: 3, headingWeight: 0.5 })
  const selected: PackedBlock[] = []
  let used = 0
  let dropped = 0
  const seen = new Set<string>()

  for (const hit of hits) {
    const block = corpus.blocks.find((item) => item.id === hit.blockId)
    if (!block) continue
    const key = hit.kind === 'row' ? `${hit.blockId}:${hit.unitId}` : hit.blockId
    if (seen.has(key)) continue
    const text =
      hit.kind === 'row'
        ? hit.text
        : block.kind === 'table'
          ? [block.caption, block.header?.join(' | ') ?? '', ...(block.rows ?? []).map((row) => row.join(' | '))].join('\n')
          : block.text
    const cost = tokens(text)
    if (used + cost > budgetTokens) {
      dropped += 1
      continue
    }
    seen.add(key)
    used += cost
    selected.push({
      blockId: block.id,
      unitId: hit.unitId,
      kind: hit.kind,
      page: hit.page,
      bbox: hit.bbox,
      text,
      citation: {
        docId: hit.docId,
        blockId: hit.blockId,
        unitId: hit.unitId,
        page: hit.page,
        bbox: hit.bbox,
        text: hit.text,
      },
    })
  }

  const groups = new Map<string, ContextPack['sections'][number]>()
  for (const item of selected) {
    const block = corpus.blocks.find((entry) => entry.id === item.blockId)
    const path = sectionPath(corpus, block?.sectionId ?? null)
    const key = `${item.citation.docId}:${path.join('/')}`
    const group = groups.get(key) ?? { docId: item.citation.docId, path, blocks: [] }
    group.blocks.push(item)
    groups.set(key, group)
  }

  return {
    query,
    budgetTokens,
    usedTokens: used,
    dropped,
    corpusTokens: corpus.corpusTokens,
    savedTokens: Math.max(0, corpus.corpusTokens - used),
    sections: [...groups.values()],
  }
}
