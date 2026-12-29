import { INDUSTRY_LABEL, PRODUCT_BY_ID, REGION_LABEL, SIZE_LABEL } from './catalog'
import { recencyDays } from './signals'
import type { WhitespaceItem } from './whitespace'
import type { TriggerHit } from './signals'
import type {
  Company,
  FactorBreakdown,
  Opportunity,
  Signal,
} from './schemas'

const WEIGHTS = {
  value: 0.3,
  fit: 0.25,
  timing: 0.25,
  conversion: 0.2,
} as const

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

function sizeScore(company: Company): number {
  switch (company.size) {
    case 'enterprise':
      return 92
    case 'large':
      return 74
    case 'mid':
      return 52
    default: {
      const exhaustive: never = company.size
      throw new Error(`unknown size: ${exhaustive}`)
    }
  }
}

export function scoreOpportunity(input: {
  company: Company
  whitespace: WhitespaceItem
  signals: Signal[]
  hits: TriggerHit[]
  asOf: string
}): Opportunity {
  const { company, whitespace, signals, hits, asOf } = input
  const product = PRODUCT_BY_ID[whitespace.productId]
  const companySignals = signals.filter((signal) => signal.companyId === company.id)
  const companyHits = hits.filter((hit) => hit.companyId === company.id)
  const strongest = [...companyHits].sort((a, b) => b.confidence - a.confidence)[0]
  const freshest = [...companySignals].sort(
    (a, b) => recencyDays(a, asOf) - recencyDays(b, asOf),
  )[0]
  const amount = companySignals.reduce((sum, signal) => sum + (signal.amountMln ?? 0), 0)
  const industryFit = product.industries.includes(company.industry) ? 88 : 42
  const relationshipBoost =
    company.relationship === 'active' ? 86 : company.relationship === 'known' ? 68 : 44
  const makerBoost = company.decisionMakers.some((maker) => maker.influence === 'economic') ? 12 : 4
  const days = freshest ? recencyDays(freshest, asOf) : 90
  const timingBase = days <= 14 ? 92 : days <= 30 ? 78 : days <= 60 ? 58 : 36
  const triggerBoost =
    strongest?.trigger === 'procurement_window' || strongest?.trigger === 'new_site' ? 10 : 4

  const value = clamp(sizeScore(company) * 0.55 + Math.min(40, amount / 3) + product.ticketMln)
  const fit = clamp(industryFit * 0.7 + (whitespace.adjacentTo ? 18 : 8) + (company.likelyNeeds.includes(product.id) ? 10 : 0))
  const timing = clamp(timingBase + triggerBoost)
  const conversion = clamp(relationshipBoost * 0.7 + makerBoost + (strongest?.confidence ?? 0.4) * 20)

  const factors: FactorBreakdown[] = [
    {
      key: 'value',
      label: 'Ценность',
      score: value,
      weight: WEIGHTS.value,
      reasons: [
        `Размер аккаунта: ${SIZE_LABEL[company.size]}, выручка ${company.revenueMln} млн руб.`,
        `Сумма сигналов с бюджетом: ${amount} млн руб.`,
        `Типовой чек продукта «${product.name}»: ${product.ticketMln} млн руб.`,
      ],
    },
    {
      key: 'fit',
      label: 'Соответствие',
      score: fit,
      weight: WEIGHTS.fit,
      reasons: [
        `Отрасль ${INDUSTRY_LABEL[company.industry]} ${product.industries.includes(company.industry) ? 'входит' : 'слабо входит'} в контур продукта`,
        whitespace.reason,
        `Регион ${REGION_LABEL[company.region]} покрыт территориальной моделью`,
      ],
    },
    {
      key: 'timing',
      label: 'Срок',
      score: timing,
      weight: WEIGHTS.timing,
      reasons: [
        freshest ? `Свежий сигнал ${days} дн. назад: ${freshest.title}` : 'Свежих сигналов нет',
        strongest ? `Ведущий триггер: ${strongest.trigger}` : 'Триггер не выделен',
      ],
    },
    {
      key: 'conversion',
      label: 'Конверсия',
      score: conversion,
      weight: WEIGHTS.conversion,
      reasons: [
        `Статус отношений: ${company.relationship}`,
        `ЛПР в карточке: ${company.decisionMakers.map((maker) => maker.role).join(', ')}`,
        strongest ? `Уверенность классификации ${Math.round(strongest.confidence * 100)}%` : 'Классификация слабая',
      ],
    },
  ]

  const score = clamp(
    value * WEIGHTS.value + fit * WEIGHTS.fit + timing * WEIGHTS.timing + conversion * WEIGHTS.conversion,
  )

  return {
    id: `opp-${company.id}-${product.id}`,
    companyId: company.id,
    productId: product.id,
    trigger: strongest?.trigger ?? 'none',
    signalIds: companySignals.map((signal) => signal.id),
    whitespace: company.currentProducts.includes(product.id) === false,
    valuePotential: value,
    fit,
    timing,
    conversion,
    score,
    factors,
    estimatedMln: Math.round(product.ticketMln * (company.size === 'enterprise' ? 2.4 : company.size === 'large' ? 1.5 : 1) * 10) / 10,
  }
}

export function rankOpportunities(opportunities: Opportunity[]): Opportunity[] {
  return [...opportunities].sort((a, b) => b.score - a.score || b.estimatedMln - a.estimatedMln)
}
