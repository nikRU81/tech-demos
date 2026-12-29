import { requiredApprover, type ApprovalRule } from './approval'
import { costOf } from './dataset'
import { bandPosition, peerBand, priceWaterfall, type PeerBand, type PriceWaterfall } from './priceWaterfall'
import { winCurve, winProbability, type WinCurvePoint, type WinModel } from './winProbability'
import type { Deal, OpenDeal } from './schemas'
import { kopecks, type Kopecks } from './money'

export type RiskLevel = 'низкий' | 'средний' | 'высокий'

export interface DealScore {
  marginRate: number
  marginScore: number
  winProbability: number
  winScore: number
  risk: RiskLevel
  riskScore: number
  composite: number
}

export interface TradeOff {
  give: string
  get: string
}

export interface Guidance {
  dealId: string
  waterfall: PriceWaterfall
  band: PeerBand
  position: ReturnType<typeof bandPosition>
  score: DealScore
  curve: WinCurvePoint[]
  recommendedDiscountBps: number
  recommendedPocketKopecks: Kopecks
  walkAwayDiscountBps: number
  walkAwayPocketKopecks: Kopecks
  approver: ApprovalRule
  trades: TradeOff[]
  rationale: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function scoreDeal(
  deal: OpenDeal | Deal,
  model: WinModel,
  band: PeerBand,
): DealScore {
  const waterfall = priceWaterfall(deal)
  const probability = winProbability(model, deal)
  const marginScore = clamp((waterfall.marginRate / 0.28) * 100, 0, 100)
  const winScore = probability * 100
  const belowBand = waterfall.pocketKopecks < band.p25
  const thinMargin = waterfall.marginRate < 0.08
  const weakWin = probability < 0.35
  let riskScore = 20
  if (belowBand) riskScore += 30
  if (thinMargin) riskScore += 30
  if (weakWin) riskScore += 20
  if (deal.invoiceDiscountBps > band.discountP50Bps + 800) riskScore += 15
  riskScore = clamp(riskScore, 0, 100)
  const risk: RiskLevel = riskScore >= 70 ? 'высокий' : riskScore >= 40 ? 'средний' : 'низкий'
  const composite = clamp(0.4 * marginScore + 0.4 * winScore + 0.2 * (100 - riskScore), 0, 100)
  return {
    marginRate: waterfall.marginRate,
    marginScore,
    winProbability: probability,
    winScore,
    risk,
    riskScore,
    composite,
  }
}

function pocketAt(deal: OpenDeal, discountBps: number): { pocket: Kopecks; margin: number } {
  const waterfall = priceWaterfall({ ...deal, invoiceDiscountBps: discountBps })
  return { pocket: waterfall.pocketKopecks, margin: waterfall.marginKopecks }
}

export function guideDeal(deal: OpenDeal, history: readonly Deal[], model: WinModel): Guidance {
  const waterfall = priceWaterfall(deal)
  const band = peerBand(history, deal)
  const score = scoreDeal(deal, model, band)
  const curve = winCurve(model, deal, (discountBps) => pocketAt(deal, discountBps).margin)

  let best = curve[0]!
  for (const point of curve) {
    if (point.expectedMarginKopecks > best.expectedMarginKopecks) best = point
  }

  const floorMargin = Math.round(costOf(deal) * 0.08)
  let walkAwayDiscountBps = 0
  for (const point of curve) {
    const margin = pocketAt(deal, point.discountBps).margin
    if (margin >= floorMargin) walkAwayDiscountBps = point.discountBps
  }

  const recommendedDiscountBps = Math.min(best.discountBps, walkAwayDiscountBps)
  const recommended = pocketAt(deal, recommendedDiscountBps)
  const walkAway = pocketAt(deal, walkAwayDiscountBps)
  const approver = requiredApprover(recommendedDiscountBps)
  const position = bandPosition(waterfall.pocketKopecks, band)

  const trades: TradeOff[] = [
    {
      give: 'Дополнительная скидка 2 п.п.',
      get: 'Сократить отсрочку оплаты с 30 до 15 календарных дней.',
    },
    {
      give: 'Дополнительная скидка 1,5 п.п.',
      get: 'Увеличить объём поставки на 8% в том же квартале.',
    },
    {
      give: 'Бесплатный шефмонтаж',
      get: 'Зафиксировать цену без дополнительной скидки и принять стандартную неустойку.',
    },
  ]

  const rationale = [
    `Карманная цена сделки ${position} группы сравнения из ${band.sampleSize} сделок.`,
    `Модель победы на истории из ${model.sampleSize} сделок даёт шанс ${(score.winProbability * 100).toFixed(1).replace('.', ',')}% при текущей скидке.`,
    `Целевая скидка ${(recommendedDiscountBps / 100).toFixed(1).replace('.', ',')}% максимизирует ожидаемую маржу и не опускает маржу ниже 8% от себестоимости.`,
    `Согласование: ${approver.role}.`,
  ].join(' ')

  return {
    dealId: deal.id,
    waterfall,
    band,
    position,
    score,
    curve,
    recommendedDiscountBps,
    recommendedPocketKopecks: recommended.pocket,
    walkAwayDiscountBps,
    walkAwayPocketKopecks: walkAway.pocket,
    approver,
    trades,
    rationale,
  }
}

export function withDiscount(deal: OpenDeal, discountBps: number): OpenDeal {
  return { ...deal, invoiceDiscountBps: discountBps }
}

export { kopecks }
