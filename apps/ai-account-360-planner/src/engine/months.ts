import { addMonths, format, parse } from "date-fns"
import { ru } from "date-fns/locale"

export const AS_OF_MONTH = "2026-12"

export function monthList(endMonth: string, count: number): string[] {
  const end = parse(`${endMonth}-01`, "yyyy-MM-dd", new Date())
  const months: string[] = []
  for (let i = count - 1; i >= 0; i -= 1) {
    months.push(format(addMonths(end, -i), "yyyy-MM"))
  }
  return months
}

export function monthLabel(month: string): string {
  const date = parse(`${month}-01`, "yyyy-MM-dd", new Date())
  return format(date, "LLL yy", { locale: ru })
}
