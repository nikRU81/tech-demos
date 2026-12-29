import type { Family, Region, Segment } from './catalog'
import { costOf, type PricedDeal } from './dataset'
import { kopecks, type Kopecks } from './money'
import type { Deal } from './schemas'

export interface WaterfallStep {
  id: 'list' | 'invoice-discount' | 'invoice' | 'off-invoice' | 'pocket' | 'cost' | 'margin'
  label: string
  amountKopecks: Kopecks
}

export interface PriceWaterfall {
  listKopecks: Kopecks
  invoiceDiscountKopecks: Kopecks
  invoiceKopecks: Kopecks
  offInvoiceKopecks: Kopecks
  pocketKopecks: Kopecks
  costKopecks: Kopecks
  marginKopecks: Kopecks
  marginRate: number
  steps: WaterfallStep[]
}

export function priceWaterfall(deal: PricedDeal): PriceWaterfall {
  const list = kopecks(deal.listKopecks)
  const invoiceDiscount = kopecks(Math.round((list * deal.invoiceDiscountBps) / 10_000))
  const invoice = kopecks(list - invoiceDiscount)
  const offInvoice = kopecks(Math.round((invoice * deal.offInvoiceBps) / 10_000))
  const pocket = kopecks(invoice - offInvoice)
  const cost = costOf(deal)
  const margin = kopecks(pocket - cost)
  const marginRate = pocket === 0 ? 0 : margin / pocket
  return {
    listKopecks: list,
    invoiceDiscountKopecks: invoiceDiscount,
    invoiceKopecks: invoice,
    offInvoiceKopecks: offInvoice,
    pocketKopecks: pocket,
    costKopecks: cost,
    marginKopecks: margin,
    marginRate,
    steps: [
      { id: 'list', label: 'Прайс', amountKopecks: list },
      { id: 'invoice-discount', label: 'Скидка в счёте', amountKopecks: kopecks(-invoiceDiscount) },
      { id: 'invoice', label: 'Цена счёта', amountKopecks: invoice },
      { id: 'off-invoice', label: 'Внереализационные уступки', amountKopecks: kopecks(-offInvoice) },
      { id: 'pocket', label: 'Карманная цена', amountKopecks: pocket },
      { id: 'cost', label: 'Себестоимость', amountKopecks: kopecks(-cost) },
      { id: 'margin', label: 'Маржа', amountKopecks: margin },
    ],
  }
}

export type VolumeBucket = 'малый' | 'средний' | 'крупный'

export function volumeBucket(listKopecks: number): VolumeBucket {
  if (listKopecks < 12_000_000_00) return 'малый'
  if (listKopecks < 24_000_000_00) return 'средний'
  return 'крупный'
}

export interface PeerKey {
  segment: Segment
  region: Region
  family: Family
  volume: VolumeBucket
}

export interface PeerBand {
  key: PeerKey
  sampleSize: number
  widened: boolean
  p10: Kopecks
  p25: Kopecks
  p50: Kopecks
  p75: Kopecks
  p90: Kopecks
  discountP50Bps: number
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  const index = (sorted.length - 1) * p
  const low = Math.floor(index)
  const high = Math.ceil(index)
  if (low === high) return sorted[low]!
  const weight = index - low
  return sorted[low]! * (1 - weight) + sorted[high]! * weight
}

function bandFrom(deals: Deal[], key: PeerKey, widened: boolean): PeerBand {
  const pockets = deals.map((deal) => priceWaterfall(deal).pocketKopecks).sort((a, b) => a - b)
  const discounts = deals.map((deal) => deal.invoiceDiscountBps).sort((a, b) => a - b)
  return {
    key,
    sampleSize: deals.length,
    widened,
    p10: kopecks(Math.round(percentile(pockets, 0.1))),
    p25: kopecks(Math.round(percentile(pockets, 0.25))),
    p50: kopecks(Math.round(percentile(pockets, 0.5))),
    p75: kopecks(Math.round(percentile(pockets, 0.75))),
    p90: kopecks(Math.round(percentile(pockets, 0.9))),
    discountP50Bps: Math.round(percentile(discounts, 0.5)),
  }
}

export function peerBand(
  history: readonly Deal[],
  deal: { segment: Segment; region: Region; family: Family; listKopecks: number },
): PeerBand {
  const volume = volumeBucket(deal.listKopecks)
  const key: PeerKey = {
    segment: deal.segment,
    region: deal.region,
    family: deal.family,
    volume,
  }
  const comparable = history.filter(
    (row) => row.listKopecks >= deal.listKopecks * 0.75 && row.listKopecks <= deal.listKopecks * 1.25,
  )
  const exact = comparable.filter(
    (row) => row.segment === deal.segment && row.region === deal.region && row.family === deal.family,
  )
  if (exact.length >= 12) return bandFrom(exact, key, false)

  const bySegment = comparable.filter((row) => row.segment === deal.segment && row.family === deal.family)
  if (bySegment.length >= 12) return bandFrom(bySegment, key, true)

  const byFamily = comparable.filter((row) => row.family === deal.family)
  if (byFamily.length >= 12) return bandFrom(byFamily, key, true)

  return bandFrom(comparable.length > 0 ? comparable : [...history], key, true)
}

export function bandPosition(pocket: Kopecks, band: PeerBand): 'ниже коридора' | 'в коридоре' | 'выше коридора' {
  if (pocket < band.p25) return 'ниже коридора'
  if (pocket > band.p75) return 'выше коридора'
  return 'в коридоре'
}
