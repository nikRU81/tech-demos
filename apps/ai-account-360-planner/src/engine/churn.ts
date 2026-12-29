import type { Catalog } from "./schemas"
import { monthList } from "./months"

export type ChurnSignal = {
  kind: "volume_drop" | "lost_sku" | "win_back"
  productId: string | null
  productName: string | null
  baselineQty: number
  recentQty: number
  dropRatio: number
  lostRevenueRub: number
  lostMarginRub: number
  flagWinBack: boolean
  reason: string
}

function qtyInMonths(catalog: Catalog, accountId: string, months: string[], productId?: string): number {
  return catalog.orders
    .filter(
      (order) =>
        order.accountId === accountId &&
        months.includes(order.month) &&
        (productId === undefined || order.productId === productId),
    )
    .reduce((sum, order) => sum + order.qty, 0)
}

function moneyInMonths(
  catalog: Catalog,
  accountId: string,
  months: string[],
  productId?: string,
): { revenue: number; margin: number } {
  return catalog.orders
    .filter(
      (order) =>
        order.accountId === accountId &&
        months.includes(order.month) &&
        (productId === undefined || order.productId === productId),
    )
    .reduce(
      (acc, order) => ({
        revenue: acc.revenue + order.revenueRub,
        margin: acc.margin + order.marginRub,
      }),
      { revenue: 0, margin: 0 },
    )
}

export function detectChurn(catalog: Catalog, accountId: string): ChurnSignal[] {
  const months = monthList(catalog.asOfMonth, 24)
  const baselineMonths = months.slice(12, 21)
  const recentMonths = months.slice(21)
  const signals: ChurnSignal[] = []

  const baselineQty = qtyInMonths(catalog, accountId, baselineMonths)
  const recentQty = qtyInMonths(catalog, accountId, recentMonths)
  const baselineMonthly = baselineQty / Math.max(1, baselineMonths.length)
  const recentMonthly = recentQty / Math.max(1, recentMonths.length)
  const dropRatio = baselineMonthly === 0 ? 0 : 1 - recentMonthly / baselineMonthly
  if (dropRatio >= 0.28) {
    const recentMoney = moneyInMonths(catalog, accountId, recentMonths)
    const baselineMoney = moneyInMonths(catalog, accountId, baselineMonths)
    const lostRevenueRub = Math.max(
      0,
      Math.round((baselineMoney.revenue / baselineMonths.length - recentMoney.revenue / recentMonths.length) * 6),
    )
    const lostMarginRub = Math.max(
      0,
      Math.round((baselineMoney.margin / baselineMonths.length - recentMoney.margin / recentMonths.length) * 6),
    )
    signals.push({
      kind: "volume_drop",
      productId: null,
      productName: null,
      baselineQty: baselineMonthly,
      recentQty: recentMonthly,
      dropRatio,
      lostRevenueRub,
      lostMarginRub,
      flagWinBack: dropRatio >= 0.35,
      reason: `Средний месячный объём упал на ${Math.round(dropRatio * 100)}% относительно предыдущих девяти месяцев.`,
    })
  }

  const productIds = [...new Set(catalog.orders.filter((order) => order.accountId === accountId).map((order) => order.productId))]
  for (const productId of productIds) {
    const base = qtyInMonths(catalog, accountId, baselineMonths, productId)
    const recent = qtyInMonths(catalog, accountId, recentMonths, productId)
    if (base <= 0) continue
    const product = catalog.products.find((item) => item.id === productId)
    if (recent === 0) {
      const money = moneyInMonths(catalog, accountId, baselineMonths, productId)
      signals.push({
        kind: "lost_sku",
        productId,
        productName: product?.name ?? productId,
        baselineQty: base / baselineMonths.length,
        recentQty: 0,
        dropRatio: 1,
        lostRevenueRub: Math.round((money.revenue / baselineMonths.length) * 6),
        lostMarginRub: Math.round((money.margin / baselineMonths.length) * 6),
        flagWinBack: true,
        reason: `Позиция «${product?.name ?? productId}» пропала из заказов последних трёх месяцев.`,
      })
    }
  }

  if (signals.some((signal) => signal.flagWinBack)) {
    const top = signals.find((signal) => signal.flagWinBack)
    if (top) {
      signals.push({
        kind: "win_back",
        productId: top.productId,
        productName: top.productName,
        baselineQty: top.baselineQty,
        recentQty: top.recentQty,
        dropRatio: top.dropRatio,
        lostRevenueRub: top.lostRevenueRub,
        lostMarginRub: top.lostMarginRub,
        flagWinBack: true,
        reason: "Клиент помечен на возврат объёма: падение устойчивое, окно для питча сервиса и ЗИП открыто.",
      })
    }
  }

  return signals
}
