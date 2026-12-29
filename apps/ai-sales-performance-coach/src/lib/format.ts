export function formatMln(value: number): string {
  return `${(value / 1_000_000).toFixed(1)} млн ₽`
}

export function formatPct(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

export function formatNum(value: number, digits = 0): string {
  return value.toLocaleString("ru-RU", { maximumFractionDigits: digits, minimumFractionDigits: digits })
}

export function formatScore(value: number): string {
  return `${Math.round(value * 100)}`
}
