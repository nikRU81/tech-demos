import MiniSearch from "minisearch"
import type { Opportunity, Workspace } from "./types"

export type SearchHit = {
  id: string
  score: number
  title: string
}

export function buildOpportunityIndex(workspace: Workspace): MiniSearch<{
  id: string
  title: string
  body: string
}> {
  const mini = new MiniSearch<{ id: string; title: string; body: string }>({
    fields: ["title", "body"],
    storeFields: ["title"],
    searchOptions: { boost: { title: 2 }, prefix: true, fuzzy: 0.15 },
  })
  mini.addAll(
    workspace.opportunities.map((opp) => ({
      id: opp.id,
      title: opp.name,
      body: `${opp.id} ${opp.stage} ${opp.sellerId} ${opp.accountId} ${opp.productId}`,
    })),
  )
  return mini
}

export function searchOpportunities(workspace: Workspace, query: string, limit = 8): SearchHit[] {
  const index = buildOpportunityIndex(workspace)
  return index.search(query).slice(0, limit).map((hit) => ({
    id: String(hit.id),
    score: hit.score,
    title: String(hit.title ?? hit.id),
  }))
}

export function citeOpportunity(opp: Opportunity): string {
  return `${opp.id} · ${opp.name} · ${opp.stage}`
}
