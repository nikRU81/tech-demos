import { cellCitation, findRow, rowValue } from './tables'
import type { CorpusIndex, CovenantInput, CovenantResult, CovenantStatus } from './types'

function statusFor(actual: number | null, threshold: number, comparator: 'lte' | 'gte'): CovenantStatus {
  if (actual == null) return 'watch'
  if (comparator === 'lte') return actual <= threshold ? 'pass' : 'breach'
  return actual >= threshold ? 'pass' : 'breach'
}

function headroom(actual: number | null, threshold: number, comparator: 'lte' | 'gte'): number | null {
  if (actual == null) return null
  return comparator === 'lte' ? threshold - actual : actual - threshold
}

function inputFrom(
  corpus: CorpusIndex,
  name: string,
  slug: string,
  label: string,
  role: string,
  caption?: string,
): CovenantInput {
  const row = findRow(corpus, slug, label, caption)
  if (!row) return { name, value: null, raw: '', citation: null }
  const parsed = rowValue(row, role)
  return {
    name,
    value: parsed.value,
    raw: parsed.raw,
    citation: cellCitation(corpus, row, role),
  }
}

function absInput(input: CovenantInput): CovenantInput {
  if (input.value == null) return input
  return { ...input, value: Math.abs(input.value) }
}

export function auditCovenants(corpus: CorpusIndex): CovenantResult[] {
  const netDebt = inputFrom(corpus, 'Чистый долг', 'statements', 'Чистый долг', '2026', 'Расшифровка долга')
  const ebitda = inputFrom(corpus, 'EBITDA', 'statements', 'EBITDA', '2026', 'ОПиУ')
  const ndRatio =
    netDebt.value != null && ebitda.value ? Number((netDebt.value / ebitda.value).toFixed(2)) : null
  const ndThreshold = inputFrom(corpus, 'Порог Net Debt / EBITDA', 'facility', 'Чистый долг / EBITDA', 'Порог')

  const cfo = inputFrom(
    corpus,
    'Операционный денежный поток',
    'statements',
    'Чистый поток от операционной деятельности',
    '2026',
    'ДДС',
  )
  const interest = absInput(inputFrom(corpus, 'Проценты уплаченные', 'statements', 'Проценты уплаченные', '2026', 'ДДС'))
  const principal = absInput(
    inputFrom(corpus, 'Погашение основного долга', 'statements', 'Погашение основного долга', '2026', 'ДДС'),
  )
  const serviceValue =
    interest.value != null && principal.value != null ? interest.value + principal.value : null
  const service: CovenantInput = {
    name: 'Обслуживание долга',
    value: serviceValue,
    raw: serviceValue == null ? '' : String(serviceValue),
    citation: interest.citation,
  }
  const dscr = cfo.value != null && serviceValue ? Number((cfo.value / serviceValue).toFixed(2)) : null
  const dscrThreshold = inputFrom(corpus, 'Порог DSCR', 'facility', 'DSCR', 'Порог')

  const capex = inputFrom(corpus, 'CAPEX', 'capex', 'Итого CAPEX', 'Факт', 'График CAPEX 2026')
  const capexThreshold = inputFrom(corpus, 'Лимит CAPEX', 'facility', 'Лимит CAPEX 2026', 'Порог')

  const cash = inputFrom(corpus, 'Денежные средства', 'statements', 'Денежные средства', '2026', 'Баланс')
  const cashThreshold = inputFrom(corpus, 'Минимальная ликвидность', 'facility', 'Минимальная ликвидность', 'Порог')

  const extraDebt = inputFrom(
    corpus,
    'Дополнительный долг',
    'statements',
    'Дополнительный долг вне синдиката',
    '2026',
    'Расшифровка долга',
  )
  const extraThreshold = inputFrom(corpus, 'Корзина дополнительного долга', 'facility', 'Корзина доп. долга', 'Порог')
  const crossDefault = inputFrom(corpus, 'Порог кросс-дефолта', 'facility', 'Порог кросс-дефолта', 'Порог')

  return [
    {
      id: 'nd-ebitda',
      title: 'Net Debt / EBITDA',
      status: statusFor(ndRatio, ndThreshold.value ?? 3.5, 'lte'),
      actual: ndRatio,
      threshold: ndThreshold.value ?? 3.5,
      headroom: headroom(ndRatio, ndThreshold.value ?? 3.5, 'lte'),
      comparator: 'lte',
      unit: 'раз',
      formula: 'Чистый долг / EBITDA',
      inputs: [netDebt, ebitda, ndThreshold],
    },
    {
      id: 'dscr',
      title: 'DSCR',
      status: statusFor(dscr, dscrThreshold.value ?? 1.2, 'gte'),
      actual: dscr,
      threshold: dscrThreshold.value ?? 1.2,
      headroom: headroom(dscr, dscrThreshold.value ?? 1.2, 'gte'),
      comparator: 'gte',
      unit: 'раз',
      formula: 'Операционный денежный поток / (проценты + погашение основного долга)',
      inputs: [cfo, interest, principal, service, dscrThreshold],
    },
    {
      id: 'capex',
      title: 'Лимит CAPEX',
      status: statusFor(capex.value, capexThreshold.value ?? 8400, 'lte'),
      actual: capex.value,
      threshold: capexThreshold.value ?? 8400,
      headroom: headroom(capex.value, capexThreshold.value ?? 8400, 'lte'),
      comparator: 'lte',
      unit: 'млн руб.',
      formula: 'Факт CAPEX ≤ лимит договора',
      inputs: [capex, capexThreshold],
    },
    {
      id: 'liquidity',
      title: 'Минимальная ликвидность',
      status: statusFor(cash.value, cashThreshold.value ?? 4500, 'gte'),
      actual: cash.value,
      threshold: cashThreshold.value ?? 4500,
      headroom: headroom(cash.value, cashThreshold.value ?? 4500, 'gte'),
      comparator: 'gte',
      unit: 'млн руб.',
      formula: 'Денежные средства ≥ минимальный остаток',
      inputs: [cash, cashThreshold],
    },
    {
      id: 'permitted-debt',
      title: 'Cross-default / Permitted Debt',
      status: statusFor(extraDebt.value, extraThreshold.value ?? 12000, 'lte'),
      actual: extraDebt.value,
      threshold: extraThreshold.value ?? 12000,
      headroom: headroom(extraDebt.value, extraThreshold.value ?? 12000, 'lte'),
      comparator: 'lte',
      unit: 'млн руб.',
      formula: 'Дополнительный долг ≤ разрешённая корзина',
      inputs: [extraDebt, extraThreshold, crossDefault],
    },
  ]
}
