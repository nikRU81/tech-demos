import type {
  AgingBucket,
  ArInvoice,
  Debtor,
  IncomingPayment,
  MatchAllocation,
  MatchResult,
  MatchStrategy,
} from "../domain/types"

export function remainingRub(invoice: ArInvoice): number {
  return Math.max(0, invoice.amountRub - invoice.paidRub)
}

export function bucketOf(daysOverdue: number): AgingBucket {
  if (daysOverdue <= 0) return "current"
  if (daysOverdue <= 30) return "d1_30"
  if (daysOverdue <= 60) return "d31_60"
  if (daysOverdue <= 90) return "d61_90"
  return "d90_plus"
}

export function agingTotals(debtors: Debtor[]): Record<AgingBucket, number> {
  const totals: Record<AgingBucket, number> = {
    current: 0,
    d1_30: 0,
    d31_60: 0,
    d61_90: 0,
    d90_plus: 0,
  }
  for (const debtor of debtors) {
    for (const invoice of debtor.invoices) {
      totals[bucketOf(invoice.daysOverdue)] += remainingRub(invoice)
    }
  }
  return totals
}

export function debtorBalance(debtor: Debtor): number {
  return debtor.invoices.reduce((sum, invoice) => sum + remainingRub(invoice), 0)
}

export function portfolioBalance(debtors: Debtor[]): number {
  return debtors.reduce((sum, debtor) => sum + debtorBalance(debtor), 0)
}

export function expectedCollectionsByWeek(debtors: Debtor[]): number[] {
  const weeks = Array.from({ length: 13 }, () => 0)
  for (const debtor of debtors) {
    if (debtor.stopShipment && debtor.collectionRate < 0.3) {
      continue
    }
    const week = Math.min(12, Math.max(0, debtor.expectedCollectionWeek))
    weeks[week] += Math.round(debtorBalance(debtor) * debtor.collectionRate)
  }
  return weeks
}

function invoiceNumbersInPurpose(purpose: string): string[] {
  return purpose.match(/РН-\d+/gi)?.map((item) => item.toUpperCase()) ?? []
}

export function purposeLooksDirty(purpose: string): boolean {
  const text = purpose.toLowerCase()
  return (
    text.includes("частич") ||
    text.includes("без номера") ||
    text.trim() === "оплата" ||
    (!/рн-\d+/i.test(purpose) && text.includes("договор"))
  )
}

export function matchPartialPayment(
  payment: IncomingPayment,
  debtor: Debtor,
  strategy: MatchStrategy,
): MatchResult {
  const open = debtor.invoices
    .filter((invoice) => remainingRub(invoice) > 0)
    .slice()
    .sort((a, b) => {
      if (strategy === "fifo") return b.daysOverdue - a.daysOverdue
      return a.dueDate.localeCompare(b.dueDate)
    })

  const named = invoiceNumbersInPurpose(payment.purpose)
  const preferred =
    named.length > 0
      ? [
          ...open.filter((invoice) => named.includes(invoice.number.toUpperCase())),
          ...open.filter((invoice) => !named.includes(invoice.number.toUpperCase())),
        ]
      : strategy === "contract" && payment.purpose.includes(debtor.contractNo)
        ? open
        : open

  let left = payment.amountRub
  const allocations: MatchAllocation[] = []
  for (const invoice of preferred) {
    if (left <= 0) break
    const take = Math.min(left, remainingRub(invoice))
    if (take <= 0) continue
    allocations.push({
      invoiceId: invoice.id,
      invoiceNumber: invoice.number,
      allocatedRub: take,
    })
    left -= take
  }

  return {
    paymentId: payment.id,
    strategy,
    allocations,
    unmatchedRub: left,
    dirtyPurpose: purposeLooksDirty(payment.purpose),
  }
}

export function applyMatch(debtor: Debtor, match: MatchResult): Debtor {
  return {
    ...debtor,
    invoices: debtor.invoices.map((invoice) => {
      const allocated = match.allocations.find((item) => item.invoiceId === invoice.id)
      if (!allocated) return invoice
      return { ...invoice, paidRub: invoice.paidRub + allocated.allocatedRub }
    }),
  }
}

export function buildLetter(debtor: Debtor, kind: "reminder" | "claim"): string {
  const balance = debtorBalance(debtor)
  const overdue = debtor.invoices.filter((invoice) => invoice.daysOverdue > 0)
  const oldest = overdue.reduce((max, invoice) => Math.max(max, invoice.daysOverdue), 0)
  if (kind === "reminder") {
    return [
      `Кому: ${debtor.name}`,
      `Тема: Напоминание о сроке оплаты по договору ${debtor.contractNo}`,
      "",
      `Уважаемые коллеги,`,
      `по договору ${debtor.contractNo} открытый остаток составляет ${balance.toLocaleString("ru-RU")} руб.`,
      oldest > 0
        ? `Просрочка достигает ${oldest} дн. Просим подтвердить дату платежа в течение двух рабочих дней.`
        : `Срок оплаты текущий. Просим подтвердить платёж по графику.`,
      "",
      `Казначейство ГК «СеверМебель Холдинг»`,
    ].join("\n")
  }
  return [
    `Кому: ${debtor.name}`,
    `Тема: Досудебная претензия по договору ${debtor.contractNo}`,
    "",
    `Направляем претензию по просроченной дебиторской задолженности.`,
    `Открытый остаток: ${balance.toLocaleString("ru-RU")} руб.`,
    `Максимальная просрочка: ${oldest} дн.`,
    `При отсутствии оплаты в течение 10 рабочих дней холдинг оставляет за собой право ограничить отгрузку и передать материалы для взыскания.`,
    "",
    `Казначейство ГК «СеверМебель Холдинг»`,
  ].join("\n")
}
