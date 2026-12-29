export type Kopecks = number & { readonly __brand: 'Kopecks' }

export function kopecks(value: number): Kopecks {
  if (!Number.isInteger(value)) {
    throw new Error('сумма должна быть целым числом копеек')
  }
  return value as Kopecks
}

export function rublesToKopecks(rubles: number): Kopecks {
  return kopecks(Math.round(rubles * 100))
}

export function formatRub(value: Kopecks): string {
  const sign = value < 0 ? '−' : ''
  const abs = Math.abs(value)
  const rubles = Math.floor(abs / 100)
  const rest = abs % 100
  const grouped = String(rubles).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${grouped},${String(rest).padStart(2, '0')} ₽`
}

export function formatPct(fraction: number, digits = 1): string {
  const pct = fraction * 100
  return `${pct.toFixed(digits).replace('.', ',')}%`
}

export function bpsToFraction(bps: number): number {
  return bps / 10_000
}
