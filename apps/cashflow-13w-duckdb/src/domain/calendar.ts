import type { WeekBucket } from './types'

export const HORIZON_START = '2026-12-28'
export const HORIZON_END = '2027-03-28'
export const WEEK_COUNT = 13

function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const utc = Date.UTC(year, month - 1, day + days)
  return new Date(utc).toISOString().slice(0, 10)
}

export function buildWeeks(): WeekBucket[] {
  return Array.from({ length: WEEK_COUNT }, (_, index) => {
    const startDate = addDays(HORIZON_START, index * 7)
    return {
      weekNo: index + 1,
      startDate,
      endDate: addDays(startDate, 6),
    }
  })
}

export function formatWeekRange(startDate: string, endDate: string): string {
  const start = formatDayMonth(startDate)
  const end = formatDayMonth(endDate)
  return `${start}–${end}`
}

export function formatDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split('-')
  return `${day}.${month}`
}

export function formatIsoRu(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day}.${month}.${year}`
}
