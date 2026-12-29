import { describe, expect, test } from 'bun:test'
import { buildHistory, buildOpenDeals } from './dataset'
import { bandPosition, peerBand, priceWaterfall } from './priceWaterfall'

describe('priceWaterfall', () => {
  test('invoice and pocket follow list, on-invoice discount and off-invoice concessions', () => {
    const waterfall = priceWaterfall({
      listKopecks: 10_000_00,
      invoiceDiscountBps: 1_000,
      offInvoiceBps: 500,
      costRatioBps: 7_000,
    })
    expect(waterfall.invoiceDiscountKopecks).toBe(1_000_00)
    expect(waterfall.invoiceKopecks).toBe(9_000_00)
    expect(waterfall.offInvoiceKopecks).toBe(450_00)
    expect(waterfall.pocketKopecks).toBe(8_550_00)
    expect(waterfall.costKopecks).toBe(7_000_00)
    expect(waterfall.marginKopecks).toBe(1_550_00)
  })

  test('peer band uses a comparable sample and orders percentiles', () => {
    const history = buildHistory()
    const deal = buildOpenDeals()[0]!
    const band = peerBand(history, deal)
    expect(history).toHaveLength(3000)
    expect(band.sampleSize).toBeGreaterThanOrEqual(12)
    expect(band.p10).toBeLessThanOrEqual(band.p25)
    expect(band.p25).toBeLessThanOrEqual(band.p50)
    expect(band.p50).toBeLessThanOrEqual(band.p75)
    expect(band.p75).toBeLessThanOrEqual(band.p90)
    const pocket = priceWaterfall(deal).pocketKopecks
    expect(['ниже коридора', 'в коридоре', 'выше коридора']).toContain(bandPosition(pocket, band))
  })

  test('peer band stays comparable to the deal ticket size', () => {
    const history = buildHistory()
    for (const deal of buildOpenDeals()) {
      const band = peerBand(history, deal)
      expect(band.sampleSize).toBeGreaterThanOrEqual(12)
      expect(band.p10).toBeGreaterThan(deal.listKopecks * 0.5)
      expect(band.p90).toBeLessThan(deal.listKopecks * 1.05)
      expect(band.p90 - band.p10).toBeLessThan(deal.listKopecks * 0.55)
    }
  })
})
