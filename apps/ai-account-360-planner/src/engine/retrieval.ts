import MiniSearch from "minisearch"
import type { IntelEvent } from "./schemas"

export type SearchEngineName = "bm25" | "hybrid-embeddings"

export type RankedIntel = IntelEvent & { score: number }

export function createIntelIndex(events: IntelEvent[]): MiniSearch<IntelEvent> {
  const index = new MiniSearch<IntelEvent>({
    fields: ["title", "body", "source"],
    storeFields: ["id", "accountId", "date", "kind", "title", "body", "source"],
    searchOptions: { boost: { title: 2 }, prefix: true, fuzzy: 0.15 },
  })
  index.addAll(events)
  return index
}

export function searchIntelBm25(index: MiniSearch<IntelEvent>, query: string, accountId?: string): RankedIntel[] {
  const hits = index.search(query)
  return hits
    .filter((hit) => (accountId ? hit.accountId === accountId : true))
    .map((hit) => ({
      id: String(hit.id),
      accountId: String(hit.accountId),
      date: String(hit.date),
      kind: hit.kind as IntelEvent["kind"],
      title: String(hit.title),
      body: String(hit.body),
      source: String(hit.source),
      score: hit.score,
    }))
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  const n = Math.min(a.length, b.length)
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

export function rerankWithEmbeddings(
  bm25: RankedIntel[],
  queryVec: number[],
  docVecs: Map<string, number[]>,
): RankedIntel[] {
  return bm25
    .map((hit) => {
      const vec = docVecs.get(hit.id)
      const semantic = vec ? cosine(queryVec, vec) : 0
      return { ...hit, score: hit.score * 0.55 + semantic * 10 }
    })
    .sort((a, b) => b.score - a.score)
}
