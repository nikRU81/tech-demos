import { PRODUCT_BY_ID } from './catalog'
import type { Company, ProductId } from './schemas'

export interface WhitespaceItem {
  productId: ProductId
  reason: string
  adjacentTo: ProductId | null
}

export function findWhitespace(company: Company): WhitespaceItem[] {
  const owned = new Set(company.currentProducts)
  const items: WhitespaceItem[] = []

  for (const need of company.likelyNeeds) {
    if (!owned.has(need)) {
      items.push({
        productId: need,
        reason: 'Потребность аккаунта ещё не закрыта текущей поставкой',
        adjacentTo: null,
      })
    }
  }

  for (const ownedId of company.currentProducts) {
    const product = PRODUCT_BY_ID[ownedId]
    for (const adjacent of product.adjacent) {
      if (owned.has(adjacent)) continue
      if (items.some((item) => item.productId === adjacent)) continue
      const candidate = PRODUCT_BY_ID[adjacent]
      if (!candidate.industries.includes(company.industry)) continue
      items.push({
        productId: adjacent,
        reason: `Смежное применение к уже поставленному продукту «${product.name}»`,
        adjacentTo: ownedId,
      })
    }
  }

  if (items.length === 0) {
    const fallback = company.likelyNeeds[0] ?? 'commissioning'
    items.push({
      productId: fallback,
      reason: 'Базовый вход через инжиниринг, даже если каталог уже частично закрыт',
      adjacentTo: company.currentProducts[0] ?? null,
    })
  }

  return items
}
