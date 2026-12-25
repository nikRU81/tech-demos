export type FlowDirection = 'in' | 'out'

export type OperationCategory =
  | 'customer'
  | 'supplier'
  | 'payroll'
  | 'tax'
  | 'rent_energy'
  | 'loan'
  | 'equipment'

export type ScenarioParams = {
  delayDays: number
  purchaseDeltaPct: number
  equipmentShiftWeeks: number
}

export type CashOperation = {
  id: number
  date: string
  amountRub: number
  direction: FlowDirection
  category: OperationCategory
  counterparty: string
  title: string
}

export type WeekBucket = {
  weekNo: number
  startDate: string
  endDate: string
}

export type WeekForecast = {
  weekNo: number
  startDate: string
  endDate: string
  openingRub: number
  inflowsRub: number
  outflowsRub: number
  closingRub: number
}

export type WeekOperation = {
  id: number
  date: string
  effectiveDate: string
  amountRub: number
  direction: FlowDirection
  category: OperationCategory
  counterparty: string
  title: string
}

export type ForecastSummary = {
  lowestClosingRub: number
  lowestWeekNo: number
  firstBreachWeekNo: number | null
  firstBreachShortfallRub: number
  shortfallRub: number
  beyondHorizonRub: number
  endingRub: number
}

export type ForecastResult = {
  params: ScenarioParams
  weeks: WeekForecast[]
  summary: ForecastSummary
}

export type CompanySettings = {
  name: string
  openingBalanceRub: number
  minBalanceRub: number
  horizonStart: string
  horizonEnd: string
}

export const BASELINE_PARAMS: ScenarioParams = {
  delayDays: 0,
  purchaseDeltaPct: 0,
  equipmentShiftWeeks: 0,
}

export const CATEGORY_LABEL: Record<OperationCategory, string> = {
  customer: 'Поступления от клиентов',
  supplier: 'Платежи поставщикам',
  payroll: 'Зарплата',
  tax: 'Налоги',
  rent_energy: 'Аренда и энергия',
  loan: 'Платёж по кредиту',
  equipment: 'Оборудование',
}
