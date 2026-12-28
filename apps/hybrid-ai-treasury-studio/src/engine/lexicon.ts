import { FIO_LEXICON } from "../domain/seed"
import type { TreasurySession } from "../domain/types"
import type { MaskLexicon } from "./mask"

export function buildLexicon(session: TreasurySession): MaskLexicon {
  return {
    orgs: [
      session.holdingName,
      ...session.entities.map((item) => item.name),
      ...session.counterparties.map((item) => item.name),
      ...session.debtors.map((item) => item.name),
    ],
    inns: [
      ...session.entities.map((item) => item.inn),
      ...session.counterparties.map((item) => item.inn),
      ...session.debtors.map((item) => item.inn),
    ],
    accounts: [
      ...session.entities.map((item) => item.account),
      ...session.counterparties.map((item) => item.account),
      ...session.debtors.map((item) => item.account),
    ],
    contracts: [
      ...session.invoices.map((item) => item.contractNo),
      ...session.debtors.map((item) => item.contractNo),
      ...session.invoices.map((item) => item.number),
      ...session.debtors.flatMap((item) => item.invoices.map((invoice) => invoice.number)),
    ],
    fios: FIO_LEXICON,
  }
}

export function sessionSecrets(session: TreasurySession): string[] {
  const lexicon = buildLexicon(session)
  return [...lexicon.inns, ...lexicon.accounts]
}
