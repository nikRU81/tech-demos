import { z } from 'zod'

export const industrySchema = z.enum([
  'construction',
  'energy',
  'manufacturing',
  'logistics',
])

export const coverageTierSchema = z.enum(['strategic', 'growth', 'transactional'])

export const channelSchema = z.enum(['field', 'inside', 'digital'])

export const intentLabelSchema = z.enum([
  'interested',
  'objection',
  'not_now',
  'unsubscribe',
])

export const factKindSchema = z.enum([
  'need',
  'constraint',
  'history',
  'contact',
  'risk',
])

export const accountFactSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  kind: factKindSchema,
  text: z.string(),
})

export const accountSchema = z.object({
  id: z.string(),
  name: z.string(),
  industry: industrySchema,
  region: z.string(),
  annualPotentialRub: z.number().nonnegative(),
  currentRevenueRub: z.number().nonnegative(),
  marginPct: z.number().min(0).max(1),
  conversionLikelihood: z.number().min(0).max(1),
  costToServeRub: z.number().nonnegative(),
  sellerHoursMonth: z.number().nonnegative(),
  currentChannel: channelSchema,
  employees: z.number().int().positive(),
  lastOrderDaysAgo: z.number().int().nonnegative(),
  contactName: z.string(),
  contactRole: z.string(),
  facts: z.array(accountFactSchema),
})

export const citationSchema = z.object({
  factId: z.string(),
  accountId: z.string(),
  quote: z.string(),
})

export const opportunitySchema = z.object({
  id: z.string(),
  accountId: z.string(),
  title: z.string(),
  amountRub: z.number().nonnegative(),
  stage: z.enum(['qualify', 'propose', 'negotiate']),
  competitor: z.string(),
  requestedDiscountPct: z.number().min(0).max(1),
})

export type Industry = z.infer<typeof industrySchema>
export type CoverageTier = z.infer<typeof coverageTierSchema>
export type Channel = z.infer<typeof channelSchema>
export type IntentLabel = z.infer<typeof intentLabelSchema>
export type FactKind = z.infer<typeof factKindSchema>
export type AccountFact = z.infer<typeof accountFactSchema>
export type Account = z.infer<typeof accountSchema>
export type Citation = z.infer<typeof citationSchema>
export type Opportunity = z.infer<typeof opportunitySchema>
