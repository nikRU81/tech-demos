import { applyBps, assertKopecks, type Kopecks } from './money'
import { applyTerms } from './contracts'
import {
  CODE_COMMIT,
  RUN_ID,
  VAT_BPS,
  type AppliedTerms,
  type ContractRule,
  type JournalLeg,
  type SourceDocument,
  type StagedDocument,
  type TieOut,
} from './types'

export function computeVat(netKopecks: Kopecks): Kopecks {
  return applyBps(netKopecks, VAT_BPS)
}

export function tieOut(legs: JournalLeg[]): TieOut {
  let debitKopecks = 0
  let creditKopecks = 0
  for (const leg of legs) {
    assertKopecks(leg.amountKopecks)
    debitKopecks += leg.amountKopecks
    creditKopecks += leg.amountKopecks
  }
  return {
    debitKopecks,
    creditKopecks,
    balanced: debitKopecks === creditKopecks,
  }
}

export function postDocument(
  document: SourceDocument,
  rules: ContractRule[],
  cutoffDate: string,
): Omit<StagedDocument, 'status' | 'decision' | 'materialityKopecks'> {
  const extracted = document.extracted
  assertKopecks(extracted.net_kopecks, 'нетто')
  assertKopecks(extracted.vat_kopecks, 'НДС')
  assertKopecks(extracted.gross_kopecks, 'брутто')

  const terms = applyTerms(rules, document.counterparty, cutoffDate, extracted.net_kopecks)
  const discount = terms.rebateKopecks + terms.volumeDiscountKopecks
  const netAfterTermsKopecks = extracted.net_kopecks - discount
  const vatComputedKopecks = computeVat(netAfterTermsKopecks)
  const roundingAdjustmentKopecks = vatComputedKopecks - extracted.vat_kopecks
  const payableKopecks = netAfterTermsKopecks + vatComputedKopecks

  const sourcePointer = `${document.subsidiaryId}/${document.id}`
  const legs: JournalLeg[] = [
    {
      id: `${document.id}-EXP`,
      documentId: document.id,
      date: document.date,
      counterparty: document.counterparty,
      accountDebit: '20',
      accountCredit: '60',
      amountKopecks: netAfterTermsKopecks,
      memo: `Расходы по ${document.id}`,
      roundingAdjustmentKopecks: 0,
      ruleId: terms.rule.id,
      sourcePointer,
    },
    {
      id: `${document.id}-VAT`,
      documentId: document.id,
      date: document.date,
      counterparty: document.counterparty,
      accountDebit: '19',
      accountCredit: '60',
      amountKopecks: vatComputedKopecks,
      memo: `НДС по ${document.id}`,
      roundingAdjustmentKopecks,
      ruleId: terms.rule.id,
      sourcePointer,
    },
  ]

  return {
    document,
    terms,
    legs,
    netAfterTermsKopecks,
    vatComputedKopecks,
    vatExtractedKopecks: extracted.vat_kopecks,
    roundingAdjustmentKopecks,
    payableKopecks,
  }
}

export function lineageFor(leg: JournalLeg) {
  return {
    runId: RUN_ID,
    commit: CODE_COMMIT,
    sourcePointer: leg.sourcePointer,
    ruleId: leg.ruleId,
    roundingAdjustmentKopecks: leg.roundingAdjustmentKopecks,
    documentId: leg.documentId,
    amountKopecks: leg.amountKopecks,
  }
}

export type { AppliedTerms }
