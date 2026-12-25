import type { JournalEntry } from './types'

type SeedRow = Omit<JournalEntry, 'id'>

const entities = ['АО «УралСталь»', 'ООО «УралЛогистика»', 'ООО «УралЭнергоСервис»'] as const

function baseRows(): SeedRow[] {
  const rows: SeedRow[] = []
  let doc = 1000
  const templates = [
    {
      date: '2026-12-05',
      debit: '20',
      credit: '60',
      amount: 1_250_000,
      cc: 'ЦФО-101',
      an: 'Сырьё',
      cp: 'ООО «ТехУголь»',
      comment: 'Поступление металлолома',
    },
    {
      date: '2026-12-08',
      debit: '26',
      credit: '70',
      amount: 890_000,
      cc: 'ЦФО-102',
      an: 'Энергия',
      cp: 'ПАО «РЭС Урал»',
      comment: 'Электроэнергия цех №3',
    },
    {
      date: '2026-12-10',
      debit: '10',
      credit: '51',
      amount: 4_500_000,
      cc: 'ЦФО-100',
      an: 'Выручка',
      cp: 'АО «СеверМет»',
      comment: 'Оплата от покупателя',
    },
    {
      date: '2026-12-12',
      debit: '44',
      credit: '76',
      amount: 320_000,
      cc: 'ЦФО-103',
      an: 'Логистика',
      cp: 'ООО «ТрансУрал»',
      comment: 'Доставка готовой продукции',
    },
    {
      date: '2026-12-15',
      debit: '70',
      credit: '69',
      amount: 2_100_000,
      cc: 'ЦФО-101',
      an: 'Продукция',
      cp: 'АО «УралСталь»',
      comment: 'Списание в реализацию',
    },
    {
      date: '2026-12-18',
      debit: '91',
      credit: '51',
      amount: 45_000,
      cc: 'ЦФО-104',
      an: 'Банк',
      cp: 'Банк «УралФин»',
      comment: 'Комиссия за РКО',
    },
    {
      date: '2026-12-20',
      debit: '19',
      credit: '60',
      amount: 156_000,
      cc: 'ЦФО-102',
      an: 'НДС',
      cp: 'ООО «ЭнергоСнаб»',
      comment: 'НДС по электроэнергии',
    },
    {
      date: '2026-12-22',
      debit: '60',
      credit: '51',
      amount: 780_000,
      cc: 'ЦФО-101',
      an: 'Поставщики',
      cp: 'ООО «Ферросплавы»',
      comment: 'Оплата поставщику',
    },
    {
      date: '2026-12-24',
      debit: '50',
      credit: '51',
      amount: 3_200_000,
      cc: 'ЦФО-100',
      an: 'Зарплата',
      cp: 'Расчётный счёт',
      comment: 'Аванс по зарплате',
    },
    {
      date: '2026-12-27',
      debit: '68',
      credit: '51',
      amount: 920_000,
      cc: 'ЦФО-105',
      an: 'Налоги',
      cp: 'ИФНС №14',
      comment: 'НДС к уплате',
    },
  ]

  for (let i = 0; i < 40; i++) {
    const t = templates[i % templates.length]!
    const entity = entities[i % entities.length]!
    doc += 1
    rows.push({
      entry_date: t.date,
      document_no: `ЖВ-${doc}`,
      entity,
      account_debit: t.debit,
      account_credit: t.credit,
      amount_debit: t.amount,
      amount_credit: t.amount,
      cost_center: t.cc,
      analytics: t.an,
      counterparty: t.cp,
      comment: t.comment,
    })
  }

  const duplicateSource = rows[3]!
  rows.push({ ...duplicateSource, document_no: duplicateSource.document_no })
  rows.push({ ...duplicateSource, document_no: duplicateSource.document_no })

  rows.push({
    ...rows[5]!,
    document_no: 'ЖВ-2015',
    amount_debit: 45_000,
    amount_credit: 44_500,
  })

  rows.push({
    ...rows[7]!,
    document_no: 'ЖВ-2016',
    cost_center: '',
    analytics: 'Поставщики',
  })

  rows.push({
    ...rows[9]!,
    document_no: 'ЖВ-2017',
    cost_center: 'ЦФО-105',
    analytics: '',
  })

  rows.push({
    ...rows[10]!,
    document_no: 'ЖВ-2018',
    entry_date: '2026-11-28',
  })

  rows.push({
    ...rows[11]!,
    document_no: 'ЖВ-2019',
    entry_date: '2027-01-03',
  })

  rows.push({
    ...rows[12]!,
    document_no: 'ЖВ-2020',
    amount_debit: 1_100_000,
    amount_credit: 1_100_000.01,
  })

  return rows
}

export function getSeedRows(): SeedRow[] {
  return baseRows()
}

export function buildInsertStatements(): { sql: string; params: (string | number)[] }[] {
  return getSeedRows().map((row) => ({
    sql: `INSERT INTO journal_entries (
      entry_date, document_no, entity, account_debit, account_credit,
      amount_debit, amount_credit, cost_center, analytics, counterparty, comment
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    params: [
      row.entry_date,
      row.document_no,
      row.entity,
      row.account_debit,
      row.account_credit,
      row.amount_debit,
      row.amount_credit,
      row.cost_center,
      row.analytics,
      row.counterparty,
      row.comment,
    ],
  }))
}