import type { PaymentState } from '@/domain/types'
import { PLANT_LABELS } from '@/domain/plants'
import { formatRub } from '@/lib/utils'

export function exportApprovedPaymentsCsv(payments: PaymentState[]): string {
  const approved = payments.filter((p) => p.decision === 'approved')
  const header = ['Завод', 'Счёт', 'Поставщик', 'Сумма', 'Неделя', 'Категория']
  const rows = approved.map((p) => [
    PLANT_LABELS[p.invoice.plantId],
    p.invoice.invoiceNumber,
    p.invoice.vendor,
    formatRub(p.invoice.amountRub),
    String(p.shiftToWeek ?? p.invoice.plannedWeek),
    p.invoice.category,
  ])
  return [header, ...rows].map((r) => r.map(escapeCsv).join(';')).join('\n')
}

function escapeCsv(cell: string): string {
  if (cell.includes(';') || cell.includes('"')) {
    return `"${cell.replace(/"/g, '""')}"`
  }
  return cell
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}