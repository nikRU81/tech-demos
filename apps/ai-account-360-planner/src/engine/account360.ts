import type { Account, Catalog, IntelEvent, OrderLine, Product } from "./schemas"
import { detectChurn, type ChurnSignal } from "./churn"
import { findCrossSell, type CrossSellHit } from "./crossSell"
import { monthList } from "./months"

export type HealthBand = "stable" | "watch" | "risk"

export type MonthPoint = {
  month: string
  revenueRub: number
  marginRub: number
  qty: number
}

export type PricePosition = {
  productId: string
  productName: string
  accountAspRub: number
  listPriceRub: number
  peerAspRub: number
  marginRate: number
  vsList: number
  vsPeer: number
}

export type Account360 = {
  account: Account
  healthScore: number
  healthBand: HealthBand
  revenue24mRub: number
  margin24mRub: number
  lastOrderMonth: string | null
  timeline: IntelEvent[]
  series: MonthPoint[]
  orders: OrderLine[]
  productsBought: Product[]
  crossSell: CrossSellHit[]
  churn: ChurnSignal[]
  prices: PricePosition[]
}

function bandFor(score: number): HealthBand {
  if (score >= 72) return "stable"
  if (score >= 48) return "watch"
  return "risk"
}

export function buildAccount360(catalog: Catalog, accountId: string): Account360 {
  const account = catalog.accounts.find((item) => item.id === accountId)
  if (!account) {
    throw new Error(`unknown account ${accountId}`)
  }
  const months = monthList(catalog.asOfMonth, 24)
  const orders = catalog.orders.filter((order) => order.accountId === accountId)
  const series = months.map((month) => {
    const slice = orders.filter((order) => order.month === month)
    return {
      month,
      revenueRub: slice.reduce((sum, order) => sum + order.revenueRub, 0),
      marginRub: slice.reduce((sum, order) => sum + order.marginRub, 0),
      qty: slice.reduce((sum, order) => sum + order.qty, 0),
    }
  })
  const revenue24mRub = series.reduce((sum, point) => sum + point.revenueRub, 0)
  const margin24mRub = series.reduce((sum, point) => sum + point.marginRub, 0)
  const lastOrderMonth = [...orders].sort((a, b) => a.month.localeCompare(b.month)).at(-1)?.month ?? null
  const churn = detectChurn(catalog, accountId)
  const crossSell = findCrossSell(catalog, accountId)
  const drop = churn.find((signal) => signal.kind === "volume_drop")?.dropRatio ?? 0
  const marginRate = revenue24mRub === 0 ? 0 : margin24mRub / revenue24mRub
  const recencyPenalty = lastOrderMonth === catalog.asOfMonth ? 0 : 8
  const healthScore = Math.max(
    8,
    Math.min(98, Math.round(78 - drop * 70 + marginRate * 30 - recencyPenalty + Math.min(8, crossSell.length))),
  )

  const productIds = [...new Set(orders.map((order) => order.productId))]
  const productsBought = catalog.products.filter((product) => productIds.includes(product.id))
  const peers = catalog.accounts.filter((item) => item.industry === account.industry && item.id !== accountId)
  const prices: PricePosition[] = productsBought.map((product) => {
    const own = orders.filter((order) => order.productId === product.id)
    const ownQty = own.reduce((sum, order) => sum + order.qty, 0)
    const ownRev = own.reduce((sum, order) => sum + order.revenueRub, 0)
    const ownMargin = own.reduce((sum, order) => sum + order.marginRub, 0)
    const peerOrders = catalog.orders.filter(
      (order) => order.productId === product.id && peers.some((peer) => peer.id === order.accountId),
    )
    const peerQty = peerOrders.reduce((sum, order) => sum + order.qty, 0)
    const peerRev = peerOrders.reduce((sum, order) => sum + order.revenueRub, 0)
    const accountAspRub = ownQty === 0 ? 0 : ownRev / ownQty
    const peerAspRub = peerQty === 0 ? product.listPriceRub : peerRev / peerQty
    return {
      productId: product.id,
      productName: product.name,
      accountAspRub,
      listPriceRub: product.listPriceRub,
      peerAspRub,
      marginRate: ownRev === 0 ? 0 : ownMargin / ownRev,
      vsList: product.listPriceRub === 0 ? 0 : accountAspRub / product.listPriceRub - 1,
      vsPeer: peerAspRub === 0 ? 0 : accountAspRub / peerAspRub - 1,
    }
  })

  return {
    account,
    healthScore,
    healthBand: bandFor(healthScore),
    revenue24mRub,
    margin24mRub,
    lastOrderMonth,
    timeline: catalog.intel
      .filter((event) => event.accountId === accountId)
      .sort((a, b) => b.date.localeCompare(a.date)),
    series,
    orders,
    productsBought,
    crossSell,
    churn,
    prices: prices.sort((a, b) => a.vsPeer - b.vsPeer),
  }
}

export function listAccountHealth(catalog: Catalog): Array<{
  account: Account
  healthScore: number
  healthBand: HealthBand
  revenue24mRub: number
  churnFlag: boolean
}> {
  return catalog.accounts
    .map((account) => {
      const view = buildAccount360(catalog, account.id)
      return {
        account,
        healthScore: view.healthScore,
        healthBand: view.healthBand,
        revenue24mRub: view.revenue24mRub,
        churnFlag: view.churn.some((signal) => signal.flagWinBack),
      }
    })
    .sort((a, b) => a.healthScore - b.healthScore)
}
