import MiniSearch from 'minisearch'
import { KNOWLEDGE_BASE, type KnowledgeChunk } from './corpus'

export type RetrievalEngine = 'bm25' | 'bm25+embeddings'

export interface RetrievalHit {
  chunk: KnowledgeChunk
  score: number
  engine: RetrievalEngine
}

export interface Embedder {
  embed(texts: string[]): Promise<number[][]>
}

const RU_STOP = new Set([
  'и', 'в', 'на', 'по', 'с', 'к', 'о', 'от', 'для', 'из', 'за', 'не', 'что', 'как', 'при', 'или', 'а', 'но', 'до', 'же', 'бы', 'это', 'то',
])

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/[^a-zа-я0-9]+/i)
    .filter((token) => token.length > 2 && !RU_STOP.has(token))
}

export function createBm25Index(chunks: readonly KnowledgeChunk[] = KNOWLEDGE_BASE): MiniSearch<KnowledgeChunk> {
  const index = new MiniSearch<KnowledgeChunk>({
    fields: ['topic', 'text', 'account'],
    storeFields: ['id'],
    tokenize,
    searchOptions: { boost: { topic: 2 }, prefix: true },
  })
  index.addAll([...chunks])
  return index
}

export function searchBm25(
  index: MiniSearch<KnowledgeChunk>,
  query: string,
  chunks: readonly KnowledgeChunk[] = KNOWLEDGE_BASE,
  limit = 3,
): RetrievalHit[] {
  const byId = new Map(chunks.map((chunk) => [chunk.id, chunk]))
  return index
    .search(query)
    .slice(0, limit)
    .flatMap((hit) => {
      const chunk = byId.get(String(hit.id))
      if (!chunk) return []
      return [{ chunk, score: hit.score, engine: 'bm25' as const }]
    })
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i += 1) {
    dot += a[i]! * b[i]!
    na += a[i]! * a[i]!
    nb += b[i]! * b[i]!
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

export async function searchHybrid(
  index: MiniSearch<KnowledgeChunk>,
  query: string,
  embedder: Embedder | null,
  chunkVectors: Map<string, number[]> | null,
  chunks: readonly KnowledgeChunk[] = KNOWLEDGE_BASE,
  limit = 3,
): Promise<RetrievalHit[]> {
  const lexical = searchBm25(index, query, chunks, 8)
  if (!embedder || !chunkVectors) return lexical.slice(0, limit)

  const [queryVector] = await embedder.embed([query])
  if (!queryVector) return lexical.slice(0, limit)

  const scored = chunks.map((chunk) => {
    const vector = chunkVectors.get(chunk.id)
    const semantic = vector ? cosine(queryVector, vector) : 0
    const lexicalScore = lexical.find((hit) => hit.chunk.id === chunk.id)?.score ?? 0
    const score = semantic * 0.65 + Math.min(1, lexicalScore / 8) * 0.35
    return { chunk, score, engine: 'bm25+embeddings' as const }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit)
}
