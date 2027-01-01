const DASH = new Set(['-', '–', '—', '−', 'n/a', 'N/A'])

export function parseNumber(cell: string): number | null {
  const raw = cell.trim()
  if (!raw || DASH.has(raw)) return null
  const negative = raw.includes('(') || raw.startsWith('-') || raw.startsWith('–') || raw.startsWith('—')
  const cleaned = raw.replace(/[()\s]/g, '').replace(/^[–—−-]/, '')
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    const value = Number(cleaned.replace(/,/g, ''))
    return Number.isFinite(value) ? (negative ? -value : value) : null
  }
  const value = Number(cleaned.replace(',', '.'))
  if (!Number.isFinite(value)) return null
  return negative ? -Math.abs(value) : value
}

export function formatNumber(value: number, digits = 2): string {
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}
