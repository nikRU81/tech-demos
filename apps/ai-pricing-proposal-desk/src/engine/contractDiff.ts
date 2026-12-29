export type Severity = 'низкая' | 'средняя' | 'высокая'

export type TermId = 'payment' | 'penalty' | 'liability' | 'delivery' | 'price'

export interface StandardTerms {
  paymentDays: number
  penaltyPercentPerDay: number
  penaltyCapPercent: number
  liabilityCapPercent: number
  deliveryDays: number
  priceIndexCapPercent: number
}

export const STANDARD_TERMS: StandardTerms = {
  paymentDays: 30,
  penaltyPercentPerDay: 0.1,
  penaltyCapPercent: 10,
  liabilityCapPercent: 100,
  deliveryDays: 45,
  priceIndexCapPercent: 8,
}

export interface ExtractedTerms {
  paymentDays: number | null
  penaltyPercentPerDay: number | null
  penaltyCapPercent: number | null
  penaltyUnlimited: boolean
  liabilityCapPercent: number | null
  liabilityUnlimited: boolean
  deliveryDays: number | null
  priceIndexForbidden: boolean
  priceIndexCapPercent: number | null
}

export interface Discrepancy {
  term: TermId
  label: string
  standard: string
  incoming: string
  severity: Severity
  redline: string
}

function parseNumber(raw: string): number {
  return Number(raw.replace(',', '.'))
}

function firstMatch(text: string, pattern: RegExp): RegExpMatchArray | null {
  return text.match(pattern)
}

export function extractTerms(text: string): ExtractedTerms {
  const payment = firstMatch(text, /оплат[аыеу][\s\S]{0,120}?(\d+)\s*календарн/i)
  const delivery = firstMatch(
    text,
    /(?:срок поставки|поставк\w*[\s\S]{0,40}?в течение|завершить[\s\S]{0,40}?в течение)\s*(\d+)\s*календарн/i,
  )
  const penaltyRate = firstMatch(text, /неустойк\w*[\s\S]{0,80}?(\d+(?:[.,]\d+)?)\s*%/i)
  const penaltyCap = firstMatch(text, /предел неустойки\s*(\d+)\s*%/i)
  const penaltyUnlimited = /предел неустойки не установлен|без ограничения/i.test(text)
  const liabilityUnlimited = /ответственность[\s\S]{0,40}?не ограничена/i.test(text)
  const liabilityCap = firstMatch(
    text,
    /(?:предел ответственности|ответственность)[\s\S]{0,80}?(\d+)\s*%/i,
  )
  const liabilityWithin = /ответственность[\s\S]{0,40}?в пределах цены/i.test(text)
  const priceForbidden = /индексация цены запрещена/i.test(text)
  const priceCap = firstMatch(text, /индексац\w*[\s\S]{0,60}?не выше\s*(\d+)\s*%/i)

  return {
    paymentDays: payment ? Number(payment[1]) : null,
    penaltyPercentPerDay: penaltyRate ? parseNumber(penaltyRate[1]!) : null,
    penaltyCapPercent: penaltyCap ? Number(penaltyCap[1]) : null,
    penaltyUnlimited,
    liabilityCapPercent: liabilityUnlimited
      ? null
      : liabilityWithin
        ? 100
        : liabilityCap
          ? Number(liabilityCap[1])
          : null,
    liabilityUnlimited,
    deliveryDays: delivery ? Number(delivery[1]) : null,
    priceIndexForbidden: priceForbidden,
    priceIndexCapPercent: priceForbidden ? null : priceCap ? Number(priceCap[1]) : null,
  }
}

function severityForGap(gap: number, medium: number, high: number): Severity {
  if (gap >= high) return 'высокая'
  if (gap >= medium) return 'средняя'
  return 'низкая'
}

export function diffContract(text: string, standard: StandardTerms = STANDARD_TERMS): Discrepancy[] {
  const extracted = extractTerms(text)
  const rows: Discrepancy[] = []

  if (extracted.paymentDays !== null && extracted.paymentDays > standard.paymentDays) {
    const gap = extracted.paymentDays - standard.paymentDays
    rows.push({
      term: 'payment',
      label: 'Срок оплаты',
      standard: `${standard.paymentDays} календарных дней после акта`,
      incoming: `${extracted.paymentDays} календарных дней`,
      severity: severityForGap(gap, 10, 30),
      redline: `Изложить срок оплаты так: «Оплата в течение ${standard.paymentDays} календарных дней после подписания акта».`,
    })
  }

  if (
    extracted.penaltyPercentPerDay !== null &&
    (extracted.penaltyPercentPerDay > standard.penaltyPercentPerDay || extracted.penaltyUnlimited)
  ) {
    const rateGap = extracted.penaltyPercentPerDay - standard.penaltyPercentPerDay
    rows.push({
      term: 'penalty',
      label: 'Неустойка',
      standard: `${standard.penaltyPercentPerDay}% в день, предел ${standard.penaltyCapPercent}%`,
      incoming: extracted.penaltyUnlimited
        ? `${extracted.penaltyPercentPerDay}% в день, предел не установлен`
        : `${extracted.penaltyPercentPerDay}% в день, предел ${extracted.penaltyCapPercent ?? 'не указан'}%`,
      severity: extracted.penaltyUnlimited || rateGap >= 0.3 ? 'высокая' : 'средняя',
      redline: `Заменить условие неустойки: «${standard.penaltyPercentPerDay}% цены договора за каждый день просрочки, предел ${standard.penaltyCapPercent}%».`,
    })
  } else if (
    extracted.penaltyCapPercent !== null &&
    extracted.penaltyCapPercent > standard.penaltyCapPercent
  ) {
    rows.push({
      term: 'penalty',
      label: 'Предел неустойки',
      standard: `${standard.penaltyCapPercent}% цены договора`,
      incoming: `${extracted.penaltyCapPercent}% цены договора`,
      severity: extracted.penaltyCapPercent >= 25 ? 'высокая' : 'средняя',
      redline: `Снизить предел неустойки до ${standard.penaltyCapPercent}% цены договора.`,
    })
  }

  if (extracted.liabilityUnlimited || (extracted.liabilityCapPercent !== null && extracted.liabilityCapPercent > standard.liabilityCapPercent)) {
    rows.push({
      term: 'liability',
      label: 'Предел ответственности',
      standard: `${standard.liabilityCapPercent}% цены договора, без упущенной выгоды`,
      incoming: extracted.liabilityUnlimited
        ? 'ответственность не ограничена'
        : `${extracted.liabilityCapPercent}% цены договора`,
      severity: extracted.liabilityUnlimited || (extracted.liabilityCapPercent ?? 0) >= 150 ? 'высокая' : 'средняя',
      redline: `Ограничить ответственность поставщика ${standard.liabilityCapPercent}% цены договора и исключить упущенную выгоду.`,
    })
  }

  if (extracted.deliveryDays !== null && extracted.deliveryDays < standard.deliveryDays) {
    const gap = standard.deliveryDays - extracted.deliveryDays
    rows.push({
      term: 'delivery',
      label: 'Срок поставки',
      standard: `${standard.deliveryDays} календарных дней`,
      incoming: `${extracted.deliveryDays} календарных дней`,
      severity: severityForGap(gap, 10, 20),
      redline: `Указать срок поставки ${standard.deliveryDays} календарных дней, если складской остаток не подтверждён.`,
    })
  }

  if (extracted.priceIndexForbidden) {
    rows.push({
      term: 'price',
      label: 'Индексация цены',
      standard: `индексация не чаще раза в год, не выше ${standard.priceIndexCapPercent}%`,
      incoming: 'индексация запрещена',
      severity: 'высокая',
      redline: `Исключить запрет индексации и записать: «Цена фиксируется на 12 месяцев, далее индексация не выше ${standard.priceIndexCapPercent}%».`,
    })
  } else if (
    extracted.priceIndexCapPercent !== null &&
    extracted.priceIndexCapPercent > standard.priceIndexCapPercent
  ) {
    rows.push({
      term: 'price',
      label: 'Индексация цены',
      standard: `не выше ${standard.priceIndexCapPercent}%`,
      incoming: `не выше ${extracted.priceIndexCapPercent}%`,
      severity: 'средняя',
      redline: `Снизить предельный процент индексации до ${standard.priceIndexCapPercent}%.`,
    })
  } else if (/индексация цены допускается только по отдельному соглашению/i.test(text)) {
    rows.push({
      term: 'price',
      label: 'Индексация цены',
      standard: `формула индексации с пределом ${standard.priceIndexCapPercent}%`,
      incoming: 'индексация только по отдельному соглашению, без формулы',
      severity: 'средняя',
      redline: `Добавить формулу индексации с пределом ${standard.priceIndexCapPercent}% в год.`,
    })
  }

  return rows
}
