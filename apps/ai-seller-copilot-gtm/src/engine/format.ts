export function formatRub(value: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(Math.round(value))
}

export function formatPct(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`
}

export function formatHours(value: number): string {
  return `${value.toFixed(1)} ч`
}

export function formatRoi(value: number): string {
  return `${value.toFixed(2)}×`
}
