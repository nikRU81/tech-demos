export type Kopecks = number

export function assertKopecks(value: number, label = 'сумма'): Kopecks {
  if (!Number.isInteger(value)) {
    throw new Error(`${label} должна быть целым числом копеек`)
  }
  return value
}

export function rublesToKopecks(rubles: number): Kopecks {
  return assertKopecks(Math.round(rubles * 100), 'рубли')
}

export function applyBps(amount: Kopecks, bps: number): Kopecks {
  assertKopecks(amount)
  if (!Number.isInteger(bps)) {
    throw new Error('ставка должна быть целым числом базисных пунктов')
  }
  const product = amount * bps
  const half = 5000
  if (product >= 0) {
    return Math.floor((product + half) / 10000)
  }
  return -Math.floor((-product + half) / 10000)
}

export function formatRub(kopecks: Kopecks): string {
  assertKopecks(kopecks)
  const sign = kopecks < 0 ? '-' : ''
  const abs = Math.abs(kopecks)
  const rubles = Math.floor(abs / 100)
  const rest = abs % 100
  const grouped = String(rubles).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${grouped},${String(rest).padStart(2, '0')} ₽`
}

export function formatInt(value: number): string {
  const sign = value < 0 ? '-' : ''
  const grouped = String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${grouped}`
}
