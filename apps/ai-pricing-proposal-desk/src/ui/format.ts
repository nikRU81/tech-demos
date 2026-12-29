import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { formatPct, formatRub, type Kopecks } from '../engine/money'

export function money(value: Kopecks | number): string {
  return formatRub(value as Kopecks)
}

export function pct(fraction: number, digits = 1): string {
  return formatPct(fraction, digits)
}

export function bpsPct(bps: number): string {
  return formatPct(bps / 10_000, 1)
}

export function day(iso: string): string {
  return format(new Date(`${iso}T00:00:00`), 'd MMMM yyyy', { locale: ru })
}
