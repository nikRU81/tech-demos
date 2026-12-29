import type { Catalog, Product } from "./schemas"

export type CrossSellHit = {
  productId: string
  productName: string
  support: number
  confidence: number
  lift: number
  peerAccounts: number
  expectedRevenueRub: number
  expectedMarginRub: number
  reason: string
}

function basketOf(catalog: Catalog, accountId: string): Set<string> {
  const set = new Set<string>()
  for (const order of catalog.orders) {
    if (order.accountId === accountId && order.qty > 0) {
      set.add(order.productId)
    }
  }
  return set
}

function productById(catalog: Catalog, productId: string): Product | undefined {
  return catalog.products.find((item) => item.id === productId)
}

export function findCrossSell(catalog: Catalog, accountId: string, limit = 5): CrossSellHit[] {
  const account = catalog.accounts.find((item) => item.id === accountId)
  if (!account) {
    throw new Error(`unknown account ${accountId}`)
  }
  const peers = catalog.accounts.filter((item) => item.industry === account.industry)
  const baskets = new Map(peers.map((peer) => [peer.id, basketOf(catalog, peer.id)]))
  const own = baskets.get(accountId) ?? new Set<string>()
  const n = peers.length
  const hits: CrossSellHit[] = []

  for (const product of catalog.products) {
    if (own.has(product.id)) continue
    let withProduct = 0
    let withAnchorAndProduct = 0
    let withAnchor = 0
    const anchors = [...own]
    for (const peer of peers) {
      const basket = baskets.get(peer.id) ?? new Set<string>()
      const hasProduct = basket.has(product.id)
      const hasAnchor = anchors.some((anchor) => basket.has(anchor))
      if (hasProduct) withProduct += 1
      if (hasAnchor) withAnchor += 1
      if (hasProduct && hasAnchor) withAnchorAndProduct += 1
    }
    if (withProduct < 3 || withAnchor === 0) continue
    const support = withProduct / n
    const confidence = withAnchorAndProduct / withAnchor
    const baseline = withProduct / n
    const lift = baseline === 0 ? 0 : confidence / baseline
    if (confidence < 0.35) continue
    if (lift < 1.02 && support < 0.45) continue
    const peerQty =
      catalog.orders
        .filter((order) => order.productId === product.id && peers.some((peer) => peer.id === order.accountId))
        .reduce((sum, order) => sum + order.qty, 0) / Math.max(1, withProduct)
    const monthlyQty = Math.max(1, Math.round(peerQty / 24))
    const expectedRevenueRub = Math.round(product.listPriceRub * monthlyQty * 6)
    const expectedMarginRub = Math.round((product.listPriceRub - product.unitCostRub) * monthlyQty * 6)
    hits.push({
      productId: product.id,
      productName: product.name,
      support,
      confidence,
      lift,
      peerAccounts: withProduct,
      expectedRevenueRub,
      expectedMarginRub,
      reason: `${withProduct} похожих клиентов отрасли уже берут «${product.name}» вместе с текущей корзиной. Lift ${lift.toFixed(2)}.`,
    })
  }

  return hits.sort((a, b) => b.expectedMarginRub - a.expectedMarginRub || b.lift - a.lift).slice(0, limit)
}

export function coPurchaseLift(catalog: Catalog, productA: string, productB: string): number {
  const baskets = catalog.accounts.map((account) => basketOf(catalog, account.id))
  const n = baskets.length
  const a = baskets.filter((basket) => basket.has(productA)).length
  const b = baskets.filter((basket) => basket.has(productB)).length
  const both = baskets.filter((basket) => basket.has(productA) && basket.has(productB)).length
  if (a === 0 || b === 0 || n === 0) return 0
  return both / n / ((a / n) * (b / n))
}

export function productName(catalog: Catalog, productId: string): string {
  return productById(catalog, productId)?.name ?? productId
}
