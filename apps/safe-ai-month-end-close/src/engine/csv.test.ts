import { describe, expect, test } from 'bun:test'
import { exportStagedJournalCsv } from './csv'
import { formatRub } from './money'
import { defaultCloseInput, runClose } from './pipeline'
import { CODE_COMMIT, RUN_ID } from './types'

describe('CSV export', () => {
  test('approved staged journal uses semicolon columns and Russian money', () => {
    const result = runClose(defaultCloseInput())
    expect(result.phase).toBe('ready')
    if (result.phase !== 'ready') return
    const csv = exportStagedJournalCsv(result.exportable)
    const [header, first] = csv.trim().split('\n')
    expect(header).toBe(
      'Дата;Документ;Счёт_Дт;Счёт_Кт;Сумма_коп;Сумма;Контрагент;run_id;Коммит;Правило;Источник',
    )
    expect(first).toContain(RUN_ID)
    expect(first).toContain(CODE_COMMIT)
    expect(csv).toContain(formatRub(result.exportable[0]?.legs[0]?.amountKopecks ?? 0))
    expect(csv.endsWith('\n')).toBe(true)
  })
})
