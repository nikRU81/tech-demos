import type { EntityMeta, PeriodMeta, PeriodId } from "./types";

export const ENTITIES: EntityMeta[] = [
  {
    id: "sfera",
    shortName: "ПромСфера",
    legalName: "Завод «ПромСфера»",
    segment: "производство",
  },
  {
    id: "service",
    shortName: "ПромСервис",
    legalName: "Сервисная компания «ПромСервис»",
    segment: "сервис и монтаж",
  },
  {
    id: "trade",
    shortName: "СфераТрейд",
    legalName: "Торговый дом «СфераТрейд»",
    segment: "дистрибуция",
  },
  {
    id: "holding",
    shortName: "ПромГрупп",
    legalName: "Управляющая компания «ПромГрупп»",
    segment: "управление",
  },
];

export const PERIODS: PeriodMeta[] = [
  { id: "Q1-2026", label: "Q1 2026", weight: 0.22 },
  { id: "Q2-2026", label: "Q2 2026", weight: 0.26 },
  { id: "Q3-2026", label: "Q3 2026", weight: 0.24 },
  { id: "Q4-2026", label: "Q4 2026", weight: 0.28 },
  { id: "FY-2026", label: "Год 2026", weight: 1 },
];

export const PL_LINE_LABELS: Record<string, string> = {
  revenue: "Выручка",
  cogs: "Себестоимость",
  gross: "Валовая прибыль",
  sga: "Коммерческие и управленческие расходы",
  ebitda: "EBITDA",
  operating: "Операционная прибыль",
  net: "Чистая прибыль",
};

export function periodById(id: PeriodId): PeriodMeta {
  const found = PERIODS.find((p) => p.id === id);
  if (!found) {
    throw new Error(`Unknown period ${id}`);
  }
  return found;
}