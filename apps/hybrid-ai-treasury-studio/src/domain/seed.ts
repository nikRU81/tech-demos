import type {
  CfoBudget,
  Counterparty,
  Debtor,
  IncomingPayment,
  InvoiceCase,
  LegalEntity,
  RoiInputs,
} from "./types"

export const HOLDING_NAME = "ГК «СеверМебель Холдинг»"

export const entities: LegalEntity[] = [
  { id: "e01", name: "ООО «СеверМебель»", inn: "7704123891", account: "40702810100000011001" },
  { id: "e02", name: "ООО «СеверМебель Торг»", inn: "7704123892", account: "40702810100000011002" },
  { id: "e03", name: "ООО «СеверПлит»", inn: "7704123893", account: "40702810100000011003" },
  { id: "e04", name: "ООО «СеверФурнитура»", inn: "7704123894", account: "40702810100000011004" },
  { id: "e05", name: "ООО «СеверЛогистик»", inn: "7704123895", account: "40702810100000011005" },
  { id: "e06", name: "ООО «СеверДом»", inn: "7704123896", account: "40702810100000011006" },
  { id: "e07", name: "ООО «ВолгаМебель»", inn: "6317123401", account: "40702810100000011007" },
  { id: "e08", name: "ООО «УралСборка»", inn: "6678123402", account: "40702810100000011008" },
  { id: "e09", name: "ООО «СибирьСклад»", inn: "5408123403", account: "40702810100000011009" },
  { id: "e10", name: "ООО «ЮгДилер»", inn: "2311123404", account: "40702810100000011010" },
  { id: "e11", name: "ООО «СеверМебель Экспорт»", inn: "7704123897", account: "40702810100000011011" },
  { id: "e12", name: "ООО «СеверСервис»", inn: "7704123898", account: "40702810100000011012" },
]

export const counterparties: Counterparty[] = [
  { id: "c01", name: "ООО «Карельский щит»", inn: "1001124501", account: "40702810900000022001", kycScore: 86, lawsuits: 0, taxRisk: false, overdueHistory: false },
  { id: "c02", name: "ООО «Ладожский шпон»", inn: "4703124502", account: "40702810900000022002", kycScore: 81, lawsuits: 0, taxRisk: false, overdueHistory: false },
  { id: "c03", name: "АО «Волжский крепёж»", inn: "6316124503", account: "40702810900000022003", kycScore: 74, lawsuits: 1, taxRisk: false, overdueHistory: false },
  { id: "c04", name: "ООО «ПлитПром Урал»", inn: "6670124504", account: "40702810900000022004", kycScore: 69, lawsuits: 0, taxRisk: false, overdueHistory: true },
  { id: "c05", name: "ООО «ТрансЛес Сервис»", inn: "7805124505", account: "40702810900000022005", kycScore: 77, lawsuits: 0, taxRisk: false, overdueHistory: false },
  { id: "c06", name: "ООО «Северная кромка»", inn: "2901124506", account: "40702810900000022006", kycScore: 83, lawsuits: 0, taxRisk: false, overdueHistory: false },
  { id: "c07", name: "ООО «МетизКомплект»", inn: "5257124507", account: "40702810900000022007", kycScore: 71, lawsuits: 1, taxRisk: false, overdueHistory: false },
  { id: "c08", name: "ООО «ПакМастер»", inn: "5029124508", account: "40702810900000022008", kycScore: 79, lawsuits: 0, taxRisk: false, overdueHistory: false },
  { id: "c09", name: "ООО «РискСнаб Трейд»", inn: "7708124509", account: "40702810900000022009", kycScore: 28, lawsuits: 4, taxRisk: true, overdueHistory: true },
  { id: "c10", name: "ООО «Новый Реквизит»", inn: "7709124510", account: "40702810900000022999", kycScore: 41, lawsuits: 2, taxRisk: false, overdueHistory: false },
  { id: "c11", name: "ООО «ФанераОпт»", inn: "4401124511", account: "40702810900000022011", kycScore: 88, lawsuits: 0, taxRisk: false, overdueHistory: false },
  { id: "c12", name: "ООО «КлейТех»", inn: "7604124512", account: "40702810900000022012", kycScore: 84, lawsuits: 0, taxRisk: false, overdueHistory: false },
]

export const budgets: CfoBudget[] = [
  { code: "CFO-PROD", name: "Производство", limitRub: 18_000_000, spentRub: 11_420_000 },
  { code: "CFO-LOG", name: "Логистика", limitRub: 6_500_000, spentRub: 4_180_000 },
  { code: "CFO-SALE", name: "Сбыт", limitRub: 4_200_000, spentRub: 2_050_000 },
  { code: "CFO-ADM", name: "Администрация", limitRub: 2_800_000, spentRub: 1_640_000 },
]

function invoiceText(
  inv: Omit<InvoiceCase, "rawText" | "status" | "confidence" | "escalationReason">,
  supplier: Counterparty,
  payer: LegalEntity,
  incomplete = false,
): string {
  const lines = [
    `Счёт на оплату № ${inv.number} от ${inv.date}`,
    `Поставщик: ${supplier.name}`,
    `ИНН ${supplier.inn}`,
  ]
  if (!incomplete) lines.push(`р/с ${supplier.account}`)
  lines.push(`Покупатель: ${payer.name}`, `ИНН ${payer.inn}`)
  if (!incomplete) lines.push(`Договор ${inv.contractNo}`)
  lines.push(`Сумма: ${inv.amountRub.toLocaleString("ru-RU")} руб.`)
  if (!incomplete) lines.push(`в т.ч. НДС 20%: ${inv.vatRub.toLocaleString("ru-RU")} руб.`)
  lines.push(`Назначение: ${inv.purpose}`, `Подписант: Ковалёв А.С.`)
  return lines.join("\n")
}

const invoiceDrafts: Array<Omit<InvoiceCase, "rawText">> = [
  { id: "inv-01", number: "СЧ-4418", date: "22.12.2026", payerEntityId: "e03", counterpartyId: "c01", contractNo: "Д-2026/014", amountRub: 1_248_000, vatRub: 208_000, purpose: "Оплата по счёту СЧ-4418 за плиту МДФ, договор Д-2026/014", cfoCode: "CFO-PROD", weekIndex: 0, status: "auto_posted", confidence: 0.96, escalationReason: null },
  { id: "inv-02", number: "СЧ-4421", date: "22.12.2026", payerEntityId: "e03", counterpartyId: "c02", contractNo: "Д-2026/021", amountRub: 864_500, vatRub: 144_083, purpose: "Оплата по счёту СЧ-4421 за шпон дуба, договор Д-2026/021", cfoCode: "CFO-PROD", weekIndex: 0, status: "auto_posted", confidence: 0.94, escalationReason: null },
  { id: "inv-03", number: "СЧ-4427", date: "23.12.2026", payerEntityId: "e04", counterpartyId: "c03", contractNo: "Д-2026/008", amountRub: 412_300, vatRub: 68_717, purpose: "Оплата по счёту СЧ-4427 за крепёж, договор Д-2026/008", cfoCode: "CFO-PROD", weekIndex: 1, status: "auto_posted", confidence: 0.93, escalationReason: null },
  { id: "inv-04", number: "СЧ-4430", date: "23.12.2026", payerEntityId: "e05", counterpartyId: "c05", contractNo: "Д-2026/033", amountRub: 690_000, vatRub: 115_000, purpose: "Оплата по счёту СЧ-4430 за перевозку готовой продукции", cfoCode: "CFO-LOG", weekIndex: 1, status: "auto_posted", confidence: 0.91, escalationReason: null },
  { id: "inv-05", number: "СЧ-4434", date: "24.12.2026", payerEntityId: "e03", counterpartyId: "c06", contractNo: "Д-2026/019", amountRub: 538_200, vatRub: 89_700, purpose: "Оплата по счёту СЧ-4434 за кромку ПВХ, договор Д-2026/019", cfoCode: "CFO-PROD", weekIndex: 1, status: "auto_posted", confidence: 0.95, escalationReason: null },
  { id: "inv-06", number: "СЧ-4439", date: "24.12.2026", payerEntityId: "e01", counterpartyId: "c11", contractNo: "Д-2026/004", amountRub: 1_105_000, vatRub: 184_167, purpose: "Оплата по счёту СЧ-4439 за фанеру ФК, договор Д-2026/004", cfoCode: "CFO-PROD", weekIndex: 2, status: "auto_posted", confidence: 0.97, escalationReason: null },
  { id: "inv-07", number: "СЧ-4442", date: "25.12.2026", payerEntityId: "e04", counterpartyId: "c07", contractNo: "Д-2026/027", amountRub: 276_800, vatRub: 46_133, purpose: "Оплата по счёту СЧ-4442 за партию комплектующих для линии сборки", cfoCode: "CFO-PROD", weekIndex: 2, status: "review", confidence: 0.71, escalationReason: "low_confidence" },
  { id: "inv-08", number: "СЧ-4445", date: "25.12.2026", payerEntityId: "e02", counterpartyId: "c08", contractNo: "Д-2026/041", amountRub: 198_400, vatRub: 33_067, purpose: "оплата", cfoCode: "CFO-SALE", weekIndex: 2, status: "purpose_error", confidence: 0.62, escalationReason: "dirty_purpose" },
  { id: "inv-09", number: "СЧ-4448", date: "26.12.2026", payerEntityId: "e03", counterpartyId: "c04", contractNo: "Д-2026/011", amountRub: 7_850_000, vatRub: 1_308_333, purpose: "Оплата по счёту СЧ-4448 за партию ЛДСП, договор Д-2026/011", cfoCode: "CFO-PROD", weekIndex: 3, status: "blocked_limit", confidence: 0.92, escalationReason: "limit_exceeded" },
  { id: "inv-10", number: "СЧ-4451", date: "26.12.2026", payerEntityId: "e05", counterpartyId: "c09", contractNo: "Д-2026/052", amountRub: 945_000, vatRub: 157_500, purpose: "Оплата по счёту СЧ-4451 за складские услуги, договор Д-2026/052", cfoCode: "CFO-LOG", weekIndex: 3, status: "blocked_kyc", confidence: 0.9, escalationReason: "kyc_risk" },
  { id: "inv-11", number: "СЧ-4454", date: "26.12.2026", payerEntityId: "e06", counterpartyId: "c12", contractNo: "Д-2026/016", amountRub: 321_600, vatRub: 53_600, purpose: "Частичная оплата по счетам СЧ-4390 и СЧ-4402 без расшифровки", cfoCode: "CFO-PROD", weekIndex: 3, status: "review", confidence: 0.68, escalationReason: "partial_offset" },
  { id: "inv-12", number: "СЧ-4457", date: "27.12.2026", payerEntityId: "e01", counterpartyId: "c01", contractNo: "РД-2026/001", amountRub: 480_000, vatRub: 80_000, purpose: "Оплата по рамочному договору РД-2026/001 без спецификации", cfoCode: "CFO-PROD", weekIndex: 4, status: "review", confidence: 0.74, escalationReason: "framework_contract" },
  { id: "inv-13", number: "СЧ-4460", date: "27.12.2026", payerEntityId: "e03", counterpartyId: "c02", contractNo: "Д-2026/021", amountRub: 512_000, vatRub: 61_000, purpose: "Оплата по счёту СЧ-4460 за шпон, договор Д-2026/021", cfoCode: "CFO-PROD", weekIndex: 4, status: "review", confidence: 0.77, escalationReason: "vat_mismatch" },
  { id: "inv-14", number: "СЧ-4463", date: "28.12.2026", payerEntityId: "e12", counterpartyId: "c10", contractNo: "Д-2026/060", amountRub: 154_000, vatRub: 25_667, purpose: "Оплата по счёту СЧ-4463, новые реквизиты поставщика", cfoCode: "CFO-ADM", weekIndex: 4, status: "review", confidence: 0.73, escalationReason: "new_requisites" },
]

export const invoices: InvoiceCase[] = invoiceDrafts.map((draft) => {
  const supplier = counterparties.find((item) => item.id === draft.counterpartyId)
  const payer = entities.find((item) => item.id === draft.payerEntityId)
  if (!supplier || !payer) {
    throw new Error(`seed invoice ${draft.id} misses party`)
  }
  return { ...draft, rawText: invoiceText(draft, supplier, payer, draft.id === "inv-07") }
})

function arInvoice(id: string, number: string, dueDate: string, amountRub: number, paidRub: number, daysOverdue: number) {
  return { id, number, dueDate, amountRub, paidRub, daysOverdue }
}

export const debtors: Debtor[] = [
  { id: "d01", name: "ООО «ДомКомфорт»", inn: "7705111001", account: "40702810700000033001", contractNo: "ДК-2026/101", invoices: [arInvoice("ar-01", "РН-9001", "20.12.2026", 1_860_000, 0, 8), arInvoice("ar-02", "РН-9014", "28.12.2026", 740_000, 0, 0)], internalScore: 82, kycScore: 80, lawsuits: 0, taxRisk: false, stopShipment: false, expectedCollectionWeek: 1, collectionRate: 0.92 },
  { id: "d02", name: "ООО «МебельГрад»", inn: "7705111002", account: "40702810700000033002", contractNo: "ДК-2026/108", invoices: [arInvoice("ar-03", "РН-9020", "10.12.2026", 2_140_000, 400_000, 18)], internalScore: 74, kycScore: 76, lawsuits: 0, taxRisk: false, stopShipment: false, expectedCollectionWeek: 2, collectionRate: 0.84 },
  { id: "d03", name: "ООО «Интерьер Лайн»", inn: "7705111003", account: "40702810700000033003", contractNo: "ДК-2026/112", invoices: [arInvoice("ar-04", "РН-8988", "01.12.2026", 1_520_000, 0, 27)], internalScore: 68, kycScore: 71, lawsuits: 1, taxRisk: false, stopShipment: false, expectedCollectionWeek: 3, collectionRate: 0.73 },
  { id: "d04", name: "ООО «Спальни Юга»", inn: "2311111004", account: "40702810700000033004", contractNo: "ДК-2026/119", invoices: [arInvoice("ar-05", "РН-8960", "18.11.2026", 980_000, 0, 40)], internalScore: 61, kycScore: 64, lawsuits: 1, taxRisk: false, stopShipment: false, expectedCollectionWeek: 4, collectionRate: 0.62 },
  { id: "d05", name: "ООО «Кухни Поволжья»", inn: "6316111005", account: "40702810700000033005", contractNo: "ДК-2026/124", invoices: [arInvoice("ar-06", "РН-8944", "05.11.2026", 1_275_000, 200_000, 53)], internalScore: 55, kycScore: 58, lawsuits: 2, taxRisk: false, stopShipment: false, expectedCollectionWeek: 5, collectionRate: 0.51 },
  { id: "d06", name: "ООО «УралДиван»", inn: "6678111006", account: "40702810700000033006", contractNo: "ДК-2026/130", invoices: [arInvoice("ar-07", "РН-8911", "20.10.2026", 1_640_000, 0, 69)], internalScore: 47, kycScore: 49, lawsuits: 2, taxRisk: true, stopShipment: false, expectedCollectionWeek: 6, collectionRate: 0.38 },
  { id: "d07", name: "ООО «СибирьМебельТорг»", inn: "5408111007", account: "40702810700000033007", contractNo: "ДК-2026/133", invoices: [arInvoice("ar-08", "РН-8880", "02.09.2026", 2_050_000, 150_000, 117)], internalScore: 33, kycScore: 36, lawsuits: 3, taxRisk: true, stopShipment: true, expectedCollectionWeek: 8, collectionRate: 0.22 },
  { id: "d08", name: "ООО «Балтик Хаус»", inn: "7805111008", account: "40702810700000033008", contractNo: "ДК-2026/140", invoices: [arInvoice("ar-09", "РН-9033", "27.12.2026", 890_000, 0, 1)], internalScore: 79, kycScore: 83, lawsuits: 0, taxRisk: false, stopShipment: false, expectedCollectionWeek: 1, collectionRate: 0.9 },
  { id: "d09", name: "ООО «Казань Интерьер»", inn: "1655111009", account: "40702810700000033009", contractNo: "ДК-2026/144", invoices: [arInvoice("ar-10", "РН-8995", "08.12.2026", 1_110_000, 0, 20)], internalScore: 70, kycScore: 73, lawsuits: 0, taxRisk: false, stopShipment: false, expectedCollectionWeek: 2, collectionRate: 0.8 },
  { id: "d10", name: "ООО «Ростов Мебель Холл»", inn: "6165111010", account: "40702810700000033010", contractNo: "ДК-2026/151", invoices: [arInvoice("ar-11", "РН-8932", "12.11.2026", 760_000, 0, 46)], internalScore: 58, kycScore: 60, lawsuits: 1, taxRisk: false, stopShipment: false, expectedCollectionWeek: 4, collectionRate: 0.57 },
  { id: "d11", name: "ООО «Тюмень Стиль»", inn: "7203111011", account: "40702810700000033011", contractNo: "ДК-2026/155", invoices: [arInvoice("ar-12", "РН-8894", "15.10.2026", 1_330_000, 0, 74)], internalScore: 44, kycScore: 46, lawsuits: 2, taxRisk: false, stopShipment: false, expectedCollectionWeek: 7, collectionRate: 0.34 },
  { id: "d12", name: "ООО «Владивосток Дом»", inn: "2536111012", account: "40702810700000033012", contractNo: "ДК-2026/160", invoices: [arInvoice("ar-13", "РН-9040", "29.12.2026", 640_000, 0, 0), arInvoice("ar-14", "РН-8971", "25.11.2026", 510_000, 0, 33)], internalScore: 66, kycScore: 69, lawsuits: 0, taxRisk: false, stopShipment: false, expectedCollectionWeek: 3, collectionRate: 0.7 },
]

export const incomingPayments: IncomingPayment[] = [
  { id: "pay-01", debtorId: "d02", amountRub: 400_000, purpose: "Частичная оплата по дог. ДК-2026/108 без номера счёта" },
  { id: "pay-02", debtorId: "d01", amountRub: 740_000, purpose: "Оплата по РН-9014 договор ДК-2026/101" },
  { id: "pay-03", debtorId: "d12", amountRub: 300_000, purpose: "оплата по договору, сумма частичная" },
]

export const defaultRoi: RoiInputs = {
  preset: "production",
  staffBefore: 15,
  staffAfter: 2,
  avgSalaryRub: 185_000,
  invoicesPerMonth: 1800,
  arTurnoverRub: 420_000_000,
  dsoBefore: 48,
  dsoAfter: 39,
  overnightRate: 0.16,
  avgFreeCashRub: 85_000_000,
  implementationCostRub: 4_800_000,
  monthlyLlmCostRub: 180_000,
}

export const retailRoi: RoiInputs = {
  preset: "retail",
  staffBefore: 22,
  staffAfter: 3,
  avgSalaryRub: 172_000,
  invoicesPerMonth: 6400,
  arTurnoverRub: 1_100_000_000,
  dsoBefore: 36,
  dsoAfter: 28,
  overnightRate: 0.155,
  avgFreeCashRub: 160_000_000,
  implementationCostRub: 7_200_000,
  monthlyLlmCostRub: 260_000,
}

export const FIO_LEXICON = ["Ковалёв А.С.", "Ковалёв А. С."]
