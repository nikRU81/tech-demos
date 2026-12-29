import { z } from 'zod'

export const IndustrySchema = z.enum([
  'construction',
  'energy',
  'manufacturing',
  'logistics',
])
export type Industry = z.infer<typeof IndustrySchema>

export const RegionSchema = z.enum([
  'cfo',
  'szfo',
  'yufo',
  'pfo',
  'urfo',
  'sfo',
  'dfo',
  'skfo',
])
export type Region = z.infer<typeof RegionSchema>

export const CompanySizeSchema = z.enum(['mid', 'large', 'enterprise'])
export type CompanySize = z.infer<typeof CompanySizeSchema>

export const ProductIdSchema = z.enum([
  'pumps',
  'valves',
  'cables',
  'automation',
  'heat',
  'commissioning',
  'maintenance',
  'composites',
])
export type ProductId = z.infer<typeof ProductIdSchema>

export const SignalKindSchema = z.enum([
  'news',
  'tender',
  'hiring',
  'capex',
  'site',
  'regulatory',
])
export type SignalKind = z.infer<typeof SignalKindSchema>

export const TriggerKindSchema = z.enum([
  'capacity_expansion',
  'new_site',
  'procurement_window',
  'maintenance_cycle',
  'compliance_upgrade',
  'leadership_change',
  'none',
])
export type TriggerKind = z.infer<typeof TriggerKindSchema>

export const DecisionMakerSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  influence: z.enum(['economic', 'technical', 'user']),
})
export type DecisionMaker = z.infer<typeof DecisionMakerSchema>

export const CompanySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  industry: IndustrySchema,
  size: CompanySizeSchema,
  region: RegionSchema,
  employees: z.number().int().positive(),
  revenueMln: z.number().positive(),
  currentProducts: z.array(ProductIdSchema),
  likelyNeeds: z.array(ProductIdSchema),
  decisionMakers: z.array(DecisionMakerSchema).min(1),
  relationship: z.enum(['new', 'known', 'active']),
})
export type Company = z.infer<typeof CompanySchema>

export const SignalSchema = z.object({
  id: z.string().min(1),
  companyId: z.string().min(1),
  kind: SignalKindSchema,
  title: z.string().min(1),
  body: z.string().min(1),
  publishedAt: z.string().min(1),
  source: z.string().min(1),
  amountMln: z.number().nonnegative().nullable(),
})
export type Signal = z.infer<typeof SignalSchema>

export const SellerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  territory: RegionSchema,
  capacity: z.number().int().positive(),
})
export type Seller = z.infer<typeof SellerSchema>

export const ProductSchema = z.object({
  id: ProductIdSchema,
  name: z.string().min(1),
  adjacent: z.array(ProductIdSchema),
  industries: z.array(IndustrySchema),
  ticketMln: z.number().positive(),
})
export type Product = z.infer<typeof ProductSchema>

export const FactorBreakdownSchema = z.object({
  key: z.enum(['value', 'fit', 'timing', 'conversion']),
  label: z.string(),
  score: z.number().min(0).max(100),
  weight: z.number().min(0).max(1),
  reasons: z.array(z.string()),
})
export type FactorBreakdown = z.infer<typeof FactorBreakdownSchema>

export const OpportunitySchema = z.object({
  id: z.string().min(1),
  companyId: z.string().min(1),
  productId: ProductIdSchema,
  trigger: TriggerKindSchema,
  signalIds: z.array(z.string()),
  whitespace: z.boolean(),
  valuePotential: z.number().min(0).max(100),
  fit: z.number().min(0).max(100),
  timing: z.number().min(0).max(100),
  conversion: z.number().min(0).max(100),
  score: z.number().min(0).max(100),
  factors: z.array(FactorBreakdownSchema).length(4),
  estimatedMln: z.number().nonnegative(),
})
export type Opportunity = z.infer<typeof OpportunitySchema>

export const CitationSchema = z.object({
  signalId: z.string(),
  quote: z.string(),
  source: z.string(),
})
export type Citation = z.infer<typeof CitationSchema>

export const BattlecardSchema = z.object({
  opportunityId: z.string(),
  who: z.string(),
  what: z.string(),
  why: z.string(),
  play: z.string(),
  angle: z.string(),
  firstMessage: z.string(),
  citations: z.array(CitationSchema).min(1),
})
export type Battlecard = z.infer<typeof BattlecardSchema>

export const AssignmentStatusSchema = z.enum([
  'pending',
  'approved',
  'rejected',
  'reassigned',
])
export type AssignmentStatus = z.infer<typeof AssignmentStatusSchema>

export const AssignmentSchema = z.object({
  opportunityId: z.string(),
  sellerId: z.string(),
  reason: z.string(),
  status: AssignmentStatusSchema,
})
export type Assignment = z.infer<typeof AssignmentSchema>

export const AgentPhaseSchema = z.enum(['plan', 'tool', 'observation', 'decision'])
export type AgentPhase = z.infer<typeof AgentPhaseSchema>

export const AgentStepSchema = z.object({
  id: z.string(),
  index: z.number().int().nonnegative(),
  phase: AgentPhaseSchema,
  title: z.string(),
  detail: z.string(),
  tool: z.string().nullable(),
})
export type AgentStep = z.infer<typeof AgentStepSchema>

export const MarketCellSchema = z.object({
  industry: IndustrySchema,
  region: RegionSchema,
  tamMln: z.number().nonnegative(),
  samMln: z.number().nonnegative(),
  somMln: z.number().nonnegative(),
  accounts: z.number().int().nonnegative(),
  hot: z.number().int().nonnegative(),
})
export type MarketCell = z.infer<typeof MarketCellSchema>

export const MarketFunnelSchema = z.object({
  tamMln: z.number().nonnegative(),
  samMln: z.number().nonnegative(),
  somMln: z.number().nonnegative(),
})
export type MarketFunnel = z.infer<typeof MarketFunnelSchema>

export const DatasetSchema = z.object({
  seed: z.number().int(),
  asOf: z.string(),
  products: z.array(ProductSchema),
  companies: z.array(CompanySchema),
  signals: z.array(SignalSchema),
  sellers: z.array(SellerSchema),
})
export type Dataset = z.infer<typeof DatasetSchema>

export const SessionStatusSchema = z.enum(['idle', 'running', 'review', 'committed'])
export type SessionStatus = z.infer<typeof SessionStatusSchema>
