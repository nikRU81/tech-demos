import * as z from "zod"

export const IndustrySchema = z.enum([
  "construction",
  "energy",
  "manufacturing",
  "logistics",
])

export const IntelKindSchema = z.enum([
  "news",
  "leadership",
  "investment",
  "event",
])

export const ProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  listPriceRub: z.number().positive(),
  unitCostRub: z.number().positive(),
})

export const AccountSchema = z.object({
  id: z.string(),
  name: z.string(),
  industry: IndustrySchema,
  region: z.string(),
  owner: z.string(),
  inn: z.string(),
  employees: z.number().int().positive(),
})

export const OrderLineSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  productId: z.string(),
  month: z.string(),
  qty: z.number().nonnegative(),
  revenueRub: z.number().nonnegative(),
  marginRub: z.number(),
})

export const IntelEventSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  date: z.string(),
  kind: IntelKindSchema,
  title: z.string(),
  body: z.string(),
  source: z.string(),
})

export const MeetingSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  date: z.string(),
  title: z.string(),
  attendees: z.array(z.string()),
  status: z.enum(["planned", "done"]),
})

export const CatalogSchema = z.object({
  asOfMonth: z.string(),
  products: z.array(ProductSchema),
  accounts: z.array(AccountSchema),
  orders: z.array(OrderLineSchema),
  intel: z.array(IntelEventSchema),
  meetings: z.array(MeetingSchema),
})

export type Industry = z.infer<typeof IndustrySchema>
export type IntelKind = z.infer<typeof IntelKindSchema>
export type Product = z.infer<typeof ProductSchema>
export type Account = z.infer<typeof AccountSchema>
export type OrderLine = z.infer<typeof OrderLineSchema>
export type IntelEvent = z.infer<typeof IntelEventSchema>
export type Meeting = z.infer<typeof MeetingSchema>
export type Catalog = z.infer<typeof CatalogSchema>
