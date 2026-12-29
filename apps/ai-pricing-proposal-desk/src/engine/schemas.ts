import { z } from 'zod'
import { FAMILIES, REGIONS, SEGMENTS } from './catalog'

export const dealSchema = z.object({
  id: z.string().min(1),
  closedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  account: z.string().min(1),
  segment: z.enum(SEGMENTS),
  region: z.enum(REGIONS),
  family: z.enum(FAMILIES),
  offering: z.string().min(1),
  listKopecks: z.number().int().positive(),
  invoiceDiscountBps: z.number().int().nonnegative(),
  offInvoiceBps: z.number().int().nonnegative(),
  costRatioBps: z.number().int().positive(),
  won: z.boolean(),
})

export const openDealSchema = dealSchema.omit({ won: true, closedOn: true }).extend({
  openedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  owner: z.string().min(1),
})

export type Deal = z.infer<typeof dealSchema>
export type OpenDeal = z.infer<typeof openDealSchema>

export const clauseKindSchema = z.enum([
  'payment',
  'penalty',
  'liability',
  'delivery',
  'price',
  'scope',
  'other',
])

export type ClauseKind = z.infer<typeof clauseKindSchema>
