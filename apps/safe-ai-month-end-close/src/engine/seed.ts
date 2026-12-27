import { CANONICAL_HEADERS, SUBSIDIARIES, type ContractRule, type RawExtract, type SourceDocument } from './types'

export const COUNTERPARTY_FASTENER = 'ООО «Полярный крепёж»'
export const COUNTERPARTY_METAL = 'АО «Таймырский металл»'
export const COUNTERPARTY_FLEET = 'ООО «Беломорский флотснаб»'
export const COUNTERPARTY_IC_SNAB = 'ООО «СевКонтур-Снаб»'
export const COUNTERPARTY_OFFICE = 'ООО «Арктическая канцелярия»'
export const COUNTERPARTY_SERVICE = 'ООО «Поморский сервис КИПиА»'

export const CONTRACT_RULES: ContractRule[] = [
  {
    id: 'CTR-PK-BASE',
    counterparty: COUNTERPARTY_FASTENER,
    kind: 'base',
    title: 'Договор поставки крепежа № ПК-2024/18',
    signedOn: '2024-03-12',
    effectiveFrom: '2024-03-12',
    effectiveTo: null,
    rebateBps: 0,
    volumeDiscountBps: 0,
    accrualCutoffDay: 31,
    supersedesId: null,
  },
  {
    id: 'AMD-PK-2026-11',
    counterparty: COUNTERPARTY_FASTENER,
    kind: 'amendment',
    title: 'Допсоглашение № 3: ретро-бонус 2,50%',
    signedOn: '2026-11-10',
    effectiveFrom: '2026-11-15',
    effectiveTo: null,
    rebateBps: 250,
    volumeDiscountBps: 0,
    accrualCutoffDay: 31,
    supersedesId: 'CTR-PK-BASE',
  },
  {
    id: 'SL-PK-2026-12',
    counterparty: COUNTERPARTY_FASTENER,
    kind: 'side_letter',
    title: 'Письмо о скидке за объём 1,50% на декабрь',
    signedOn: '2026-11-28',
    effectiveFrom: '2026-12-01',
    effectiveTo: '2026-12-31',
    rebateBps: 250,
    volumeDiscountBps: 150,
    accrualCutoffDay: 28,
    supersedesId: 'AMD-PK-2026-11',
  },
  {
    id: 'CTR-TM-BASE',
    counterparty: COUNTERPARTY_METAL,
    kind: 'base',
    title: 'Договор поставки металлопроката № ТМ-2023/07',
    signedOn: '2023-07-01',
    effectiveFrom: '2023-07-01',
    effectiveTo: null,
    rebateBps: 100,
    volumeDiscountBps: 0,
    accrualCutoffDay: 31,
    supersedesId: null,
  },
  {
    id: 'AMD-TM-2026-10',
    counterparty: COUNTERPARTY_METAL,
    kind: 'amendment',
    title: 'Допсоглашение № 5: ретро-бонус 3,00%',
    signedOn: '2026-10-02',
    effectiveFrom: '2026-10-01',
    effectiveTo: null,
    rebateBps: 300,
    volumeDiscountBps: 0,
    accrualCutoffDay: 30,
    supersedesId: 'CTR-TM-BASE',
  },
  {
    id: 'CTR-BF-BASE',
    counterparty: COUNTERPARTY_FLEET,
    kind: 'base',
    title: 'Договор снабжения флота № БФ-2025/02',
    signedOn: '2025-02-14',
    effectiveFrom: '2025-02-14',
    effectiveTo: null,
    rebateBps: 0,
    volumeDiscountBps: 50,
    accrualCutoffDay: 31,
    supersedesId: null,
  },
  {
    id: 'CTR-IC-SNAB',
    counterparty: COUNTERPARTY_IC_SNAB,
    kind: 'base',
    title: 'Внутригрупповой договор снабжения № ВГ-2026/01',
    signedOn: '2026-01-09',
    effectiveFrom: '2026-01-09',
    effectiveTo: null,
    rebateBps: 0,
    volumeDiscountBps: 0,
    accrualCutoffDay: 31,
    supersedesId: null,
  },
  {
    id: 'CTR-OFFICE-BASE',
    counterparty: COUNTERPARTY_OFFICE,
    kind: 'base',
    title: 'Договор канцелярских поставок № АК-2026/04',
    signedOn: '2026-04-01',
    effectiveFrom: '2026-04-01',
    effectiveTo: null,
    rebateBps: 0,
    volumeDiscountBps: 0,
    accrualCutoffDay: 31,
    supersedesId: null,
  },
  {
    id: 'CTR-SVC-BASE',
    counterparty: COUNTERPARTY_SERVICE,
    kind: 'base',
    title: 'Договор сервиса КИПиА № ПС-2025/11',
    signedOn: '2025-11-20',
    effectiveFrom: '2025-11-20',
    effectiveTo: null,
    rebateBps: 0,
    volumeDiscountBps: 0,
    accrualCutoffDay: 31,
    supersedesId: null,
  },
]

function invoice(params: {
  id: string
  vendor: string
  date: string
  net: number
  vat: number
}): SourceDocument['extracted'] {
  return {
    schema: 'invoice.v1',
    doc_id: params.id,
    vendor: params.vendor,
    date: params.date,
    net_kopecks: params.net,
    vat_kopecks: params.vat,
    gross_kopecks: params.net + params.vat,
    vat_rate_bps: 2000,
    currency: 'RUB',
  }
}

export const SOURCE_DOCUMENTS: SourceDocument[] = [
  {
    id: 'СФ-1042',
    subsidiaryId: 'zavod',
    date: '2026-12-08',
    counterparty: COUNTERPARTY_FASTENER,
    purpose: 'Крепёж для линии сборки корпуса',
    rawSnippet:
      'СЧЁТ-ФАКТУРА № СФ-1042 от 08.12.2026\nПоставщик: ООО «Полярный крепёж»\nПокупатель: СевКонтур-Завод\nКрепёж М12, партия 18\nСумма без НДС: 1 245 000,00\nНДС 20%: 249 000,00\nВсего: 1 494 000,00',
    extracted: invoice({
      id: 'СФ-1042',
      vendor: COUNTERPARTY_FASTENER,
      date: '2026-12-08',
      net: 124_500_000,
      vat: 24_900_000,
    }),
  },
  {
    id: 'СФ-2208',
    subsidiaryId: 'zavod',
    date: '2026-12-11',
    counterparty: COUNTERPARTY_METAL,
    purpose: 'Лист 09Г2С для ремонта печи',
    rawSnippet:
      'СЧЁТ-ФАКТУРА № СФ-2208 от 11.12.2026\nПоставщик: АО «Таймырский металл»\nПокупатель: СевКонтур-Завод\nЛист 09Г2С 12 мм\nСумма без НДС: 3 800 000,00\nНДС 20%: 760 000,00\nВсего: 4 560 000,00',
    extracted: invoice({
      id: 'СФ-2208',
      vendor: COUNTERPARTY_METAL,
      date: '2026-12-11',
      net: 380_000_000,
      vat: 76_000_000,
    }),
  },
  {
    id: 'СФ-0771',
    subsidiaryId: 'snab',
    date: '2026-12-04',
    counterparty: COUNTERPARTY_FLEET,
    purpose: 'Снабжение судов снабженческой флотилии',
    rawSnippet:
      'СЧЁТ-ФАКТУРА № СФ-0771 от 04.12.2026\nПоставщик: ООО «Беломорский флотснаб»\nПокупатель: СевКонтур-Снаб\nКанаты, краска, ЗИП\nСумма без НДС: 620 000,00\nНДС 20%: 124 000,00\nВсего: 744 000,00',
    extracted: invoice({
      id: 'СФ-0771',
      vendor: COUNTERPARTY_FLEET,
      date: '2026-12-04',
      net: 62_000_000,
      vat: 12_400_000,
    }),
  },
  {
    id: 'ВГ-441',
    subsidiaryId: 'zavod',
    date: '2026-12-16',
    counterparty: COUNTERPARTY_IC_SNAB,
    purpose: 'Внутригрупповая передача комплектующих',
    rawSnippet:
      'АКТ № ВГ-441 от 16.12.2026\nИсполнитель: ООО «СевКонтур-Снаб»\nЗаказчик: СевКонтур-Завод\nКомплектующие по заявке ЗВ-19\nСумма без НДС: 510 000,00\nНДС 20%: 102 000,00\nВсего: 612 000,00',
    extracted: invoice({
      id: 'ВГ-441',
      vendor: COUNTERPARTY_IC_SNAB,
      date: '2026-12-16',
      net: 51_000_000,
      vat: 10_200_000,
    }),
  },
  {
    id: 'СФ-0194',
    subsidiaryId: 'servis',
    date: '2026-12-03',
    counterparty: COUNTERPARTY_OFFICE,
    purpose: 'Канцелярия и расходные материалы',
    rawSnippet:
      'СЧЁТ-ФАКТУРА № СФ-0194 от 03.12.2026\nПоставщик: ООО «Арктическая канцелярия»\nПокупатель: СевКонтур-Сервис\nБумага, картриджи, папки\nСумма без НДС: 28 400,00\nНДС 20%: 5 680,00\nВсего: 34 080,00',
    extracted: invoice({
      id: 'СФ-0194',
      vendor: COUNTERPARTY_OFFICE,
      date: '2026-12-03',
      net: 2_840_000,
      vat: 568_000,
    }),
  },
  {
    id: 'СФ-0550',
    subsidiaryId: 'servis',
    date: '2026-12-19',
    counterparty: COUNTERPARTY_SERVICE,
    purpose: 'Калибровка датчиков давления',
    rawSnippet:
      'СЧЁТ-ФАКТУРА № СФ-0550 от 19.12.2026\nПоставщик: ООО «Поморский сервис КИПиА»\nПокупатель: СевКонтур-Сервис\nКалибровка 14 датчиков\nСумма без НДС: 95 000,00\nНДС 20%: 19 000,01\nВсего: 114 000,01',
    extracted: invoice({
      id: 'СФ-0550',
      vendor: COUNTERPARTY_SERVICE,
      date: '2026-12-19',
      net: 9_500_000,
      vat: 1_900_001,
    }),
  },
  {
    id: 'ПП-908',
    subsidiaryId: 'snab',
    date: '2026-12-22',
    counterparty: COUNTERPARTY_FLEET,
    purpose: 'Частичная оплата поставки СФ-0771',
    rawSnippet:
      'ПЛАТЁЖНОЕ ПОРУЧЕНИЕ № 908 от 22.12.2026\nПлательщик: СевКонтур-Снаб\nПолучатель: ООО «Беломорский флотснаб»\nЧастичная оплата по СФ-0771\nСумма: 300 000,00 без выделения НДС в назначении',
    extracted: invoice({
      id: 'ПП-908',
      vendor: COUNTERPARTY_FLEET,
      date: '2026-12-22',
      net: 25_000_000,
      vat: 5_000_000,
    }),
  },
  {
    id: 'СФ-1180',
    subsidiaryId: 'zavod',
    date: '2026-12-27',
    counterparty: COUNTERPARTY_FASTENER,
    purpose: 'Добор крепежа после инвентаризации',
    rawSnippet:
      'СЧЁТ-ФАКТУРА № СФ-1180 от 27.12.2026\nПоставщик: ООО «Полярный крепёж»\nПокупатель: СевКонтур-Завод\nДобор М16\nСумма без НДС: 186 400,00\nНДС 20%: 37 280,00\nВсего: 223 680,00',
    extracted: invoice({
      id: 'СФ-1180',
      vendor: COUNTERPARTY_FASTENER,
      date: '2026-12-27',
      net: 18_640_000,
      vat: 3_728_000,
    }),
  },
]

function row(
  date: string,
  doc: string,
  counterparty: string,
  net: string,
  vat: string,
  gross: string,
  purpose: string,
): Record<string, string> {
  return {
    Дата: date,
    Номер_документа: doc,
    Контрагент: counterparty,
    Сумма_без_НДС: net,
    Сумма_НДС: vat,
    Сумма_с_НДС: gross,
    Назначение: purpose,
  }
}

export const CANONICAL_EXTRACTS: RawExtract[] = [
  {
    subsidiaryId: 'zavod',
    filename: SUBSIDIARIES[0].filename,
    headers: [...CANONICAL_HEADERS],
    rows: [
      row('2026-12-08', 'СФ-1042', COUNTERPARTY_FASTENER, '1245000.00', '249000.00', '1494000.00', 'Крепёж'),
      row('2026-12-11', 'СФ-2208', COUNTERPARTY_METAL, '3800000.00', '760000.00', '4560000.00', 'Лист 09Г2С'),
      row('2026-12-16', 'ВГ-441', COUNTERPARTY_IC_SNAB, '510000.00', '102000.00', '612000.00', 'Внутригруппа'),
      row('2026-12-27', 'СФ-1180', COUNTERPARTY_FASTENER, '186400.00', '37280.00', '223680.00', 'Добор крепежа'),
    ],
  },
  {
    subsidiaryId: 'snab',
    filename: SUBSIDIARIES[1].filename,
    headers: [...CANONICAL_HEADERS],
    rows: [
      row('2026-12-04', 'СФ-0771', COUNTERPARTY_FLEET, '620000.00', '124000.00', '744000.00', 'Снабжение флота'),
      row('2026-12-22', 'ПП-908', COUNTERPARTY_FLEET, '250000.00', '50000.00', '300000.00', 'Частичная оплата'),
    ],
  },
  {
    subsidiaryId: 'servis',
    filename: SUBSIDIARIES[2].filename,
    headers: [...CANONICAL_HEADERS],
    rows: [
      row('2026-12-03', 'СФ-0194', COUNTERPARTY_OFFICE, '28400.00', '5680.00', '34080.00', 'Канцелярия'),
      row('2026-12-19', 'СФ-0550', COUNTERPARTY_SERVICE, '95000.00', '19000.01', '114000.01', 'Калибровка'),
    ],
  },
]
