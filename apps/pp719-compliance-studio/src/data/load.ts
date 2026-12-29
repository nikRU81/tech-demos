import type { CompiledGroups, CompiledIndex, CompiledNotes } from "@/data/types"
import type { GispSource } from "@/engine/gisp"

export type RulesBundle = {
  routes: {
    decisionTree: { step: number; question: string; yes: string; no: string }[]
    criteria: Record<string, unknown>
    yearOfRequirements: {
      postClaim: string
      officialRule: string
      assessment: string
      supplierChange: string
      localizationChangeWindow: string
    }
    validity: Record<string, string>
    st1OriginRules: Record<string, string>
    procedureTimelines: { rule: string; legalRef: string }[]
    requiredDocuments: {
      applicationFields: string[]
      applicationLegalRef: string
      tppAttachments: { item: string; legalRef: string }[]
      sourceUrl: string
    }
    supplierChangeImpactModel: { purpose: string; steps: string[]; checks: string[] }
    typicalFailureReasons: { reason: string; source: string }[]
    nationalRegimeAndMemorandum: Record<string, string>
  }
  gisp: GispSource & {
    registryUiColumnsFromInstruction: { columns: string[]; catalogSelectionColumns: string[] }
    digitalPassport: { legalRef: string; facts: string[] }
    buyerChecklistFromPost: string[]
    catalogProductFields: GispSource["catalogProductFields"] & {
      notVerifiedInLiveCard: string[]
      notVerifiedNote: string
    }
    meta: GispSource["meta"] & {
      reachability: {
        conclusion: string
        results: { url: string; result: string }[]
      }
    }
  }
  memo: string
}

export type RuntimeCatalog = {
  index: CompiledIndex
  groups: CompiledGroups
  notes: CompiledNotes
  rules: RulesBundle
}

async function readJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`Не удалось загрузить ${path}: ${response.status}`)
  }
  return (await response.json()) as T
}

export async function loadCatalog(): Promise<RuntimeCatalog> {
  const [index, groups, notes, rules] = await Promise.all([
    readJson<CompiledIndex>(`${import.meta.env.BASE_URL}data/index.json`),
    readJson<CompiledGroups>(`${import.meta.env.BASE_URL}data/groups.json`),
    readJson<CompiledNotes>(`${import.meta.env.BASE_URL}data/notes.json`),
    readJson<RulesBundle>(`${import.meta.env.BASE_URL}data/rules.json`),
  ])
  return { index, groups, notes, rules }
}
