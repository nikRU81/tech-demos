import type { SearchRecord } from "@/data/types"
import { digitsOnly, extractOkpd2, normalizeQuery } from "@/engine/normalize"

export type SectorChip =
  | "all"
  | "machine_tools"
  | "robots"
  | "radioelectronics"
  | "instruments"
  | "metalworking"
  | "electrical"

export const SECTOR_CHIPS: { id: SectorChip; label: string }[] = [
  { id: "all", label: "Все разделы" },
  { id: "machine_tools", label: "Станкостроение" },
  { id: "robots", label: "Робототехника и автоматизация" },
  { id: "radioelectronics", label: "Радиоэлектроника и ЭКБ" },
  { id: "instruments", label: "Приборостроение" },
  { id: "metalworking", label: "Металлообработка и инструмент" },
  { id: "electrical", label: "Электротехника и машиностроение" },
]

function matchesSector(record: SearchRecord, sector: SectorChip): boolean {
  switch (sector) {
    case "all":
      return true
    case "machine_tools":
      return record.section.startsWith("I.") || record.code.startsWith("28.41")
    case "robots":
      return (
        record.code === "28.99.39.200" ||
        record.name.toLowerCase().includes("робот") ||
        record.flagshipTitle?.toLowerCase().includes("робот") === true
      )
    case "radioelectronics":
      return record.section.startsWith("IX.")
    case "instruments":
      return record.section.startsWith("XXII.")
    case "metalworking":
      return (
        record.section.startsWith("I.") ||
        record.code.startsWith("25.73") ||
        record.name.toLowerCase().includes("инструмент")
      )
    case "electrical":
      return record.section.startsWith("V.")
    default: {
      const exhaustive: never = sector
      return exhaustive
    }
  }
}

function matchesQuery(record: SearchRecord, query: string): boolean {
  if (!query) return true
  const normalized = normalizeQuery(query)
  const extracted = extractOkpd2(query)
  if (extracted) {
    if (record.codeDigits.startsWith(extracted.digits) || extracted.digits.startsWith(record.codeDigits)) {
      if (extracted.iz) return record.iz && record.codeDigits === extracted.digits
      return true
    }
  }
  const haystack = normalizeQuery(
    `${record.code} ${record.codeRaw} ${record.name} ${record.section} ${record.flagshipTitle ?? ""} ${record.groupId}`,
  )
  if (haystack.includes(normalized)) return true
  const queryDigits = digitsOnly(query)
  return queryDigits.length >= 2 && record.codeDigits.includes(queryDigits)
}

export function searchCatalog(
  records: SearchRecord[],
  query: string,
  sector: SectorChip,
  limit = 80,
): SearchRecord[] {
  const hits = records.filter((record) => matchesSector(record, sector) && matchesQuery(record, query))
  return hits.slice(0, limit)
}

export function findExactRecords(records: SearchRecord[], code: string, izOnly = false): SearchRecord[] {
  const extracted = extractOkpd2(code)
  if (!extracted) return []
  return records.filter((record) => {
    if (record.codeDigits !== extracted.digits) return false
    if (izOnly || extracted.iz) return record.iz
    return true
  })
}
