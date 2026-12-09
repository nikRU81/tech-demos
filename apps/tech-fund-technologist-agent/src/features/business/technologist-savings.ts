import { TECHNOLOGIST_SAVINGS_CONFIG } from "@/features/business/technologist-savings-config";

export type SavingsYearRow = {
  year: number;
  savedThisYear: number;
  cumulative: number;
};

export function verifySavingsConfigConsistency(): boolean {
  const c = TECHNOLOGIST_SAVINGS_CONFIG;
  return (
    c.manualHoursPerProcess - c.withDraftHoursPerProcess ===
      c.hoursSavedPerProcess &&
    c.newTechProcessesPerYear * c.hoursSavedPerProcess === c.hoursSavedPerYear
  );
}

export function computeSavingsTable(): SavingsYearRow[] {
  const { horizonYears, hoursSavedPerYear } = TECHNOLOGIST_SAVINGS_CONFIG;
  const rows: SavingsYearRow[] = [];
  let cumulative = 0;
  for (let year = 1; year <= horizonYears; year++) {
    cumulative += hoursSavedPerYear;
    rows.push({
      year,
      savedThisYear: hoursSavedPerYear,
      cumulative,
    });
  }
  return rows;
}