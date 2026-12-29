import { z } from "zod"

export const StageSchema = z.enum([
  "lead",
  "qualified",
  "proposal",
  "negotiation",
  "won",
  "lost",
])
export type Stage = z.infer<typeof StageSchema>

export const OpenStageSchema = z.enum(["lead", "qualified", "proposal", "negotiation"])
export type OpenStage = z.infer<typeof OpenStageSchema>

export const SegmentSchema = z.enum(["construction", "energy", "manufacturing", "logistics"])
export type Segment = z.infer<typeof SegmentSchema>

export const SellerSchema = z.object({
  id: z.string(),
  name: z.string(),
  region: z.string(),
  team: z.string(),
  quotaRub: z.number().positive(),
  skill: z.number().min(0).max(1),
})
export type Seller = z.infer<typeof SellerSchema>

export const AccountSchema = z.object({
  id: z.string(),
  name: z.string(),
  segment: SegmentSchema,
  city: z.string(),
})
export type Account = z.infer<typeof AccountSchema>

export const ProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  family: z.string(),
  listPriceRub: z.number().positive(),
})
export type Product = z.infer<typeof ProductSchema>

export const StageEventSchema = z.object({
  stage: StageSchema,
  enteredAt: z.string(),
  leftAt: z.string().nullable(),
})
export type StageEvent = z.infer<typeof StageEventSchema>

export const OpportunitySchema = z.object({
  id: z.string(),
  name: z.string(),
  accountId: z.string(),
  sellerId: z.string(),
  productId: z.string(),
  amountRub: z.number().positive(),
  discountPct: z.number().min(0).max(40),
  stage: StageSchema,
  createdAt: z.string(),
  expectedCloseAt: z.string(),
  closedAt: z.string().nullable(),
  forecastRub: z.number().nonnegative(),
  history: z.array(StageEventSchema).min(1),
})
export type Opportunity = z.infer<typeof OpportunitySchema>

export const WorkspaceSchema = z.object({
  companyName: z.string(),
  asOf: z.string(),
  seed: z.number(),
  sellers: z.array(SellerSchema),
  accounts: z.array(AccountSchema),
  products: z.array(ProductSchema),
  opportunities: z.array(OpportunitySchema),
})
export type Workspace = z.infer<typeof WorkspaceSchema>

export const OPEN_STAGES: OpenStage[] = ["lead", "qualified", "proposal", "negotiation"]
export const FUNNEL_STAGES: Stage[] = ["lead", "qualified", "proposal", "negotiation", "won"]

export const STAGE_LABEL: Record<Stage, string> = {
  lead: "Лид",
  qualified: "Квалификация",
  proposal: "КП",
  negotiation: "Переговоры",
  won: "Выиграна",
  lost: "Проиграна",
}

export const SEGMENT_LABEL: Record<Segment, string> = {
  construction: "Строительство",
  energy: "Энергетика",
  manufacturing: "Производство",
  logistics: "Логистика",
}

export type FunnelFilter = {
  sellerId?: string
  segment?: Segment
  productId?: string
}

export type StageMetric = {
  stage: Stage
  entered: number
  converted: number
  conversion: number
  medianDays: number
}

export type WeeklyPoint = {
  weekStart: string
  leads: number
  wins: number
  losses: number
  winRate: number
  avgDiscount: number
  pipelineRub: number
  bookedRub: number
}

export type FunnelSnapshot = {
  asOf: string
  filter: FunnelFilter
  opportunityCount: number
  openCount: number
  wonCount: number
  lostCount: number
  winRate: number
  avgDealRub: number
  pipelineRub: number
  quotaRub: number
  coverage: number
  forecastRub: number
  actualRub: number
  forecastAccuracy: number
  stages: StageMetric[]
  weekly: WeeklyPoint[]
}

export const AnomalyKindSchema = z.enum([
  "seasonal_z",
  "iqr",
  "stalled",
  "stage_skip",
  "discount_growth",
])
export type AnomalyKind = z.infer<typeof AnomalyKindSchema>

export type Contribution = {
  key: string
  label: string
  share: number
  value: number
}

export type Anomaly = {
  id: string
  kind: AnomalyKind
  severity: "high" | "medium" | "low"
  metric: string
  title: string
  detail: string
  weekStart: string | null
  score: number
  opportunityIds: string[]
  bySeller: Contribution[]
  bySegment: Contribution[]
  byProduct: Contribution[]
}

export type DigestAction = {
  id: string
  priority: 1 | 2 | 3
  title: string
  rationale: string
  citations: string[]
  ownerHint: string
}

export type Digest = {
  weekStart: string
  weekEnd: string
  headline: string
  kpis: { label: string; value: string; delta: string }[]
  anomalies: Anomaly[]
  actions: DigestAction[]
  narrative: string
}

export type CoachScenarioId = "discount" | "pitch" | "objection" | "value"

export type CoachIntent = {
  id: string
  label: string
  exemplars: string[]
  buyerReply: string
  nextNodeId: string | null
  quality: "strong" | "mixed" | "weak"
}

export type CoachNode = {
  id: string
  buyerLine: string
  intents: CoachIntent[]
}

export type CoachScenario = {
  id: CoachScenarioId
  title: string
  persona: string
  role: string
  goal: string
  openingNodeId: string
  nodes: CoachNode[]
}

export type RubricScore = {
  discovery: number
  value: number
  objection: number
  nextStep: number
  total: number
  feedback: string[]
}

export type IntentMatch = {
  intentId: string
  label: string
  score: number
  engine: "embeddings" | "bm25"
  quality: CoachIntent["quality"]
  buyerReply: string
  nextNodeId: string | null
}

export type AgentStepKind = "plan" | "tool" | "observation" | "decision" | "gate"

export type AgentStep = {
  id: string
  kind: AgentStepKind
  title: string
  detail: string
  citations: string[]
}

export type Recommendation = {
  id: string
  title: string
  rationale: string
  citations: string[]
  status: "pending" | "approved" | "rejected"
}

export type AgentRunStatus = "idle" | "running" | "awaiting_approval" | "approved" | "rejected"

export type AgentRun = {
  id: string
  status: AgentRunStatus
  steps: AgentStep[]
  recommendations: Recommendation[]
  digest: Digest | null
}

export type LLMProvider = {
  id: string
  enabled: boolean
  complete: (prompt: string) => Promise<string>
}
