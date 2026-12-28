import { describe, expect, test } from 'bun:test'
import { rublesToKopecks } from './money'
import { defaultCloseInput, runClose } from './pipeline'

describe('materiality routing', () => {
  test('low threshold queues large payables and leaves small ones ready', () => {
    const result = runClose({
      ...defaultCloseInput(),
      materialityKopecks: rublesToKopecks(50_000),
    })
    expect(result.phase).toBe('ready')
    if (result.phase !== 'ready') return
    const office = result.documents.find((item) => item.document.id === 'СФ-0194')
    const metal = result.documents.find((item) => item.document.id === 'СФ-2208')
    expect(office?.status).toBe('ready')
    expect(metal?.status).toBe('queued')
  })

  test('raising the threshold to one million rubles releases mid-size documents', () => {
    const low = runClose({
      ...defaultCloseInput(),
      materialityKopecks: rublesToKopecks(250_000),
    })
    const high = runClose({
      ...defaultCloseInput(),
      materialityKopecks: rublesToKopecks(1_000_000),
    })
    expect(low.phase).toBe('ready')
    expect(high.phase).toBe('ready')
    if (low.phase !== 'ready' || high.phase !== 'ready') return
    const fleetLow = low.documents.find((item) => item.document.id === 'СФ-0771')
    const fleetHigh = high.documents.find((item) => item.document.id === 'СФ-0771')
    expect(fleetLow?.status).toBe('queued')
    expect(fleetHigh?.status).toBe('ready')
  })

  test('controller approval moves a queued document into the export set', () => {
    const queued = runClose({
      ...defaultCloseInput(),
      materialityKopecks: rublesToKopecks(50_000),
    })
    expect(queued.phase).toBe('ready')
    if (queued.phase !== 'ready') return
    const target = queued.queued[0]
    expect(target).toBeDefined()
    if (!target) return

    const approved = runClose({
      ...defaultCloseInput(),
      materialityKopecks: rublesToKopecks(50_000),
      decisions: {
        [target.document.id]: { status: 'approved', reason: 'Сумма сверена с актом' },
      },
    })
    expect(approved.phase).toBe('ready')
    if (approved.phase !== 'ready') return
    const after = approved.documents.find((item) => item.document.id === target.document.id)
    expect(after?.status).toBe('approved')
    expect(approved.exportable.some((item) => item.document.id === target.document.id)).toBe(true)
    expect(approved.tieOutExportable.balanced).toBe(true)
  })
})
