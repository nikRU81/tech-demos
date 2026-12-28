import type {
  CompiledNotes,
  Note11Row,
  Note29Row,
  Note57Row,
  Note77Row,
  ThresholdHit,
} from "@/data/types"
import { parsePercent, parsePointsLabel, pickDatedThreshold } from "@/engine/period"

export function lookupNote11(row: Note11Row, year: number): ThresholdHit {
  if (year <= 2023) {
    const label = row.thresholds["2022-2023"]
    const value = parsePointsLabel(label)
    if (value === null) {
      return { status: "missing_in_source", source: "Примечание 11", caveat: row.note }
    }
    return {
      status: "found",
      value,
      unit: "points",
      label: `${label} ${row.unit}`,
      source: "Примечание 11, колонка 2022–2023",
    }
  }
  if (year >= 2024 && year <= 2026) {
    const label = row.thresholds["2024-2026"]
    const value = parsePointsLabel(label)
    if (value === null) {
      return { status: "missing_in_source", source: "Примечание 11", caveat: row.note }
    }
    return {
      status: "found",
      value,
      unit: "points",
      label: `${label} ${row.unit}`,
      source: "Примечание 11, колонка 2024–2026",
    }
  }
  return {
    status: "missing_in_source",
    source: "Примечание 11",
    caveat:
      row.note ||
      "В таблице примечания 11 нет колонки на 2027 год и далее. Значение на 2027+ в этой таблице не указано.",
  }
}

export function lookupNote29(row: Note29Row, year: number): ThresholdHit {
  const label = row.percentOfMaxPoints[String(year)] ?? null
  const value = parsePercent(label)
  if (value === null) {
    return {
      status: "missing_in_source",
      source: "Примечание 29",
      caveat:
        row.note ||
        "Колонки только 2023, 2024 и 2025. Значения на 2026 и 2027 в примечании 29 не указаны.",
    }
  }
  return {
    status: "found",
    value,
    unit: "percent_of_max",
    label: label ?? "",
    source: `Примечание 29, колонка ${year}`,
  }
}

export function lookupNote57(row: Note57Row, year: number, month = 1, day = 1): ThresholdHit {
  const picked = pickDatedThreshold(row.thresholds, year, month, day)
  if (!picked) {
    return {
      status: "missing_in_source",
      source: "Примечание 57",
      caveat: "Для выбранной даты в таблице примечания 57 нет вступившего в силу порога.",
    }
  }
  const value = parsePointsLabel(picked.label)
  if (value === null) {
    return { status: "missing_in_source", source: "Примечание 57", caveat: picked.label }
  }
  return {
    status: "found",
    value,
    unit: "points",
    label: picked.label,
    source: `Примечание 57, ${picked.key}`,
  }
}

export function lookupNote77(row: Note77Row, year: number, month = 1, day = 1): ThresholdHit {
  const picked = pickDatedThreshold(row.thresholds, year, month, day)
  if (!picked) {
    return {
      status: "missing_in_source",
      source: "Примечание 77",
      caveat: "Для выбранной даты в таблице примечания 77 нет вступившего в силу порога.",
    }
  }
  const value = parsePointsLabel(picked.label)
  if (value === null) {
    return { status: "missing_in_source", source: "Примечание 77", caveat: picked.label }
  }
  return {
    status: "found",
    value,
    unit: "points",
    label: picked.label,
    source: `Примечание 77, ${picked.key}`,
  }
}

export function findNote11(notes: CompiledNotes, productType: string): Note11Row | undefined {
  return notes.note11.find((row) => row.productType === productType)
}

export function findNote29(notes: CompiledNotes, name: string): Note29Row | undefined {
  return notes.note29.find((row) => row.name === name)
}

export function findNote57(notes: CompiledNotes, name: string): Note57Row | undefined {
  return notes.note57.find((row) => row.name === name)
}

export function findNote77(notes: CompiledNotes, name: string): Note77Row | undefined {
  return notes.note77.find((row) => row.name === name)
}
