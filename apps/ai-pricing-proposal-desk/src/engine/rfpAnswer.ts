import type { ClauseKind } from './schemas'
import { KNOWLEDGE_BASE, type KnowledgeChunk } from './corpus'
import {
  createBm25Index,
  searchBm25,
  searchHybrid,
  type Embedder,
  type RetrievalEngine,
  type RetrievalHit,
} from './retrieval'
import type { LlmProvider } from './llm'

export interface Clause {
  id: string
  index: number
  title: string
  text: string
  kind: ClauseKind
}

export type AnswerStatus = 'ожидает' | 'утверждён' | 'отклонён'

export interface Citation {
  chunkId: string
  proposalId: string
  year: number
  excerpt: string
}

export interface AnswerDraft {
  clauseId: string
  text: string
  citations: Citation[]
  status: AnswerStatus
  engine: RetrievalEngine
}

const KIND_RULES: Array<{ kind: ClauseKind; pattern: RegExp }> = [
  { kind: 'payment', pattern: /оплат|аванс|отсрочк/i },
  { kind: 'penalty', pattern: /неустойк|штраф/i },
  { kind: 'liability', pattern: /ответственност|убытк/i },
  { kind: 'delivery', pattern: /срок поставки|поставк|пусконалад/i },
  { kind: 'price', pattern: /цен[аые]|индексац/i },
  { kind: 'scope', pattern: /предмет|гарант|документ|бригад|зип|приёмк|спор|безопасн|состав/i },
]

export function classifyClause(text: string): ClauseKind {
  for (const rule of KIND_RULES) {
    if (rule.pattern.test(text)) return rule.kind
  }
  return 'other'
}

export function splitClauses(text: string): Clause[] {
  const normalized = text.replace(/\r/g, '\n')
  const chunks = normalized
    .split(/(?:^|\n|\s)(?=\d+\.\s+\S)/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => /^\d+\.\s+/.test(chunk))

  return chunks.map((chunk) => {
    const match = chunk.match(/^(\d+)\.\s+([\s\S]+)$/)
    const index = Number(match?.[1] ?? 0)
    const body = (match?.[2] ?? chunk).replace(/\s+/g, ' ').trim()
    const title = body.split(/(?<=\.)\s/)[0] ?? body
    return {
      id: `C-${index}`,
      index,
      title,
      text: body,
      kind: classifyClause(body),
    }
  })
}

function citationOf(hit: RetrievalHit): Citation {
  return {
    chunkId: hit.chunk.id,
    proposalId: hit.chunk.proposalId,
    year: hit.chunk.year,
    excerpt: hit.chunk.text,
  }
}

function templateAnswer(clause: Clause, hits: RetrievalHit[]): string {
  const lead = hits[0]?.chunk.text ?? 'В базе прошлых предложений нет близкого ответа.'
  const cites = hits.map((hit) => `${hit.chunk.proposalId} (${hit.chunk.year})`).join(', ')
  return `По пункту «${clause.title}» отвечаем на основании прошлых предложений ${cites}. ${lead}`
}

export async function draftAnswers(
  clauses: readonly Clause[],
  options: {
    embedder?: Embedder | null
    chunkVectors?: Map<string, number[]> | null
    llm?: LlmProvider | null
    chunks?: readonly KnowledgeChunk[]
  } = {},
): Promise<AnswerDraft[]> {
  const chunks = options.chunks ?? KNOWLEDGE_BASE
  const index = createBm25Index(chunks)
  const drafts: AnswerDraft[] = []

  for (const clause of clauses) {
    const hits =
      options.embedder && options.chunkVectors
        ? await searchHybrid(index, clause.text, options.embedder, options.chunkVectors, chunks)
        : searchBm25(index, clause.text, chunks)
    let text = templateAnswer(clause, hits)
    if (options.llm) {
      const grounded = await options.llm.complete([
        {
          role: 'system',
          content:
            'Ответь по-русски только фактами из приложенных фрагментов. В конце перечисли идентификаторы предложений.',
        },
        {
          role: 'user',
          content: `${clause.text}\n\n${hits.map((hit) => `${hit.chunk.proposalId}: ${hit.chunk.text}`).join('\n')}`,
        },
      ])
      if (grounded.trim()) text = grounded.trim()
    }
    drafts.push({
      clauseId: clause.id,
      text,
      citations: hits.map(citationOf),
      status: 'ожидает',
      engine: hits[0]?.engine ?? 'bm25',
    })
  }
  return drafts
}

export function setAnswerStatus(
  drafts: readonly AnswerDraft[],
  clauseId: string,
  status: AnswerStatus,
): AnswerDraft[] {
  return drafts.map((draft) => (draft.clauseId === clauseId ? { ...draft, status } : draft))
}
