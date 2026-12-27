import { formatRub } from './money'
import { CODE_COMMIT, RUN_ID, type StagedDocument } from './types'

const HEADER = [
  'Дата',
  'Документ',
  'Счёт_Дт',
  'Счёт_Кт',
  'Сумма_коп',
  'Сумма',
  'Контрагент',
  'run_id',
  'Коммит',
  'Правило',
  'Источник',
].join(';')

export function exportStagedJournalCsv(documents: StagedDocument[]): string {
  const lines = [HEADER]
  for (const item of documents) {
    for (const leg of item.legs) {
      lines.push(
        [
          leg.date,
          leg.documentId,
          leg.accountDebit,
          leg.accountCredit,
          String(leg.amountKopecks),
          formatRub(leg.amountKopecks),
          csvCell(leg.counterparty),
          RUN_ID,
          CODE_COMMIT,
          leg.ruleId,
          leg.sourcePointer,
        ].join(';'),
      )
    }
  }
  return `${lines.join('\n')}\n`
}

function csvCell(value: string): string {
  if (value.includes(';') || value.includes('"') || value.includes('\n')) {
    return `"${value.replaceAll('"', '""')}"`
  }
  return value
}
