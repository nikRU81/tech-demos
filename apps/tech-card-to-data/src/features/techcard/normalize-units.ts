import type { Operation, TechCardExtraction } from "./types";

const MINUTE_ALIASES = new Set([
  "мин",
  "мин.",
  "минута",
  "минут",
  "min",
  "m",
]);

const SECOND_ALIASES = new Set(["сек", "сек.", "секунда", "секунд", "sec", "s"]);

const HOUR_ALIASES = new Set(["ч", "ч.", "час", "часов", "h", "hr"]);

export type CanonicalTimeUnit = "min";

export function normalizeUnitToken(raw: string): string {
  const token = raw.trim().toLowerCase().replace(/ё/g, "е");
  if (MINUTE_ALIASES.has(token)) return "мин";
  if (SECOND_ALIASES.has(token)) return "сек";
  if (HOUR_ALIASES.has(token)) return "ч";
  if (token === "шт" || token === "шт.") return "шт";
  if (token === "кг" || token === "кг.") return "кг";
  return raw.trim();
}

export function timeToMinutes(
  value: number,
  unit: string | undefined,
): { minutes: number; known: boolean } {
  const u = unit ? normalizeUnitToken(unit) : "мин";
  if (u === "мин") return { minutes: value, known: true };
  if (u === "сек") return { minutes: value / 60, known: true };
  if (u === "ч") return { minutes: value * 60, known: true };
  return { minutes: value, known: false };
}

export type NormalizedOperation = {
  opNo: string;
  setupTimeMin: number;
  pieceTimeMin: number;
  transitionTimesMin: number[];
};

export function normalizeOperationTimes(
  op: Operation,
  assumeMinutesWhenAmbiguous: boolean,
): NormalizedOperation {
  const setup =
    op.setupTimeMin?.value != null
      ? timeToMinutes(op.setupTimeMin.value, "мин").minutes
      : 0;
  const piece =
    op.pieceTimeMin?.value != null
      ? timeToMinutes(op.pieceTimeMin.value, "мин").minutes
      : 0;

  const transitionTimesMin = op.transitions.map((t) => {
    if (t.timeMin?.value == null) return 0;
    const unit = t.rawUnit ?? "мин";
    const { minutes, known } = timeToMinutes(t.timeMin.value, unit);
    if (!known && !assumeMinutesWhenAmbiguous) {
      return t.timeMin.value;
    }
    if (unit === "сек" || normalizeUnitToken(unit) === "сек") {
      return minutes;
    }
    return assumeMinutesWhenAmbiguous
      ? timeToMinutes(t.timeMin.value, unit).minutes
      : t.timeMin.value;
  });

  return {
    opNo: op.opNo,
    setupTimeMin: setup,
    pieceTimeMin: piece,
    transitionTimesMin,
  };
}

export function normalizeExtractionTimes(
  card: TechCardExtraction,
  assumeMinutesWhenAmbiguous: boolean,
): NormalizedOperation[] {
  return card.operations.map((op) =>
    normalizeOperationTimes(op, assumeMinutesWhenAmbiguous),
  );
}