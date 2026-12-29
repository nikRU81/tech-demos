import type { Deal } from './schemas'

export interface WinModel {
  weights: number[]
  featureNames: string[]
  sampleSize: number
  logLoss: number
  accuracy: number
}

export interface WinCurvePoint {
  discountBps: number
  winProbability: number
  expectedMarginKopecks: number
}

function sigmoid(z: number): number {
  if (z > 30) return 1
  if (z < -30) return 0
  return 1 / (1 + Math.exp(-z))
}

export function featuresOf(deal: Pick<Deal, 'invoiceDiscountBps' | 'listKopecks' | 'segment'>): number[] {
  const discount = deal.invoiceDiscountBps / 10_000
  const volume = Math.log(deal.listKopecks / 100) / 20
  return [
    1,
    discount,
    volume,
    deal.segment === 'энергетика' ? 1 : 0,
    deal.segment === 'строительство' ? 1 : 0,
    deal.segment === 'логистика' ? 1 : 0,
  ]
}

function predict(weights: number[], features: number[]): number {
  let z = 0
  for (let i = 0; i < weights.length; i += 1) z += weights[i]! * features[i]!
  return sigmoid(z)
}

export function fitWinModel(history: readonly Deal[], steps = 900, learningRate = 0.8): WinModel {
  const rows = history.map((deal) => ({
    x: featuresOf(deal),
    y: deal.won ? 1 : 0,
  }))
  const dim = rows[0]?.x.length ?? 1
  const weights = new Array<number>(dim).fill(0)
  for (let step = 0; step < steps; step += 1) {
    const grad = new Array<number>(dim).fill(0)
    for (const row of rows) {
      const error = predict(weights, row.x) - row.y
      for (let j = 0; j < dim; j += 1) grad[j]! += error * row.x[j]!
    }
    for (let j = 0; j < dim; j += 1) {
      weights[j]! -= (learningRate * grad[j]!) / rows.length
    }
  }

  let logLoss = 0
  let correct = 0
  for (const row of rows) {
    const p = Math.min(1 - 1e-9, Math.max(1e-9, predict(weights, row.x)))
    logLoss += -(row.y * Math.log(p) + (1 - row.y) * Math.log(1 - p))
    if ((p >= 0.5 ? 1 : 0) === row.y) correct += 1
  }

  return {
    weights,
    featureNames: [
      'смещение',
      'скидка',
      'объём',
      'энергетика',
      'строительство',
      'логистика',
    ],
    sampleSize: rows.length,
    logLoss: logLoss / rows.length,
    accuracy: correct / rows.length,
  }
}

export function winProbability(
  model: WinModel,
  deal: Pick<Deal, 'invoiceDiscountBps' | 'listKopecks' | 'segment'>,
  discountBps = deal.invoiceDiscountBps,
): number {
  return predict(model.weights, featuresOf({ ...deal, invoiceDiscountBps: discountBps }))
}

export function winCurve(
  model: WinModel,
  deal: Pick<Deal, 'invoiceDiscountBps' | 'listKopecks' | 'segment' | 'offInvoiceBps' | 'costRatioBps'>,
  marginAt: (discountBps: number) => number,
): WinCurvePoint[] {
  const points: WinCurvePoint[] = []
  for (let discountBps = 0; discountBps <= 3_000; discountBps += 100) {
    const probability = winProbability(model, deal, discountBps)
    points.push({
      discountBps,
      winProbability: probability,
      expectedMarginKopecks: Math.round(probability * marginAt(discountBps)),
    })
  }
  return points
}
