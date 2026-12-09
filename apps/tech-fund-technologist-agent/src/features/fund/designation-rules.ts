import type { PartType, TechnologistQuery } from "@/features/fund/types";
import { normalizeSearchText } from "@/features/fund/normalize";

const PREFIX_TO_TYPE: Record<string, PartType> = {
  ф: "flange",
  к: "cover",
};

export function inferPartTypeFromDesignation(
  designation: string | null,
): PartType | null {
  if (!designation) return null;
  const m = designation.match(/(?:^|[\s,])?([А-ЯA-Z])-\d/i);
  if (!m) return null;
  const letter = normalizeSearchText(m[1]);
  return PREFIX_TO_TYPE[letter] ?? null;
}

export function outerDiameterFromDesignation(
  designation: string | null,
  partType: PartType | null,
): number | null {
  if (!designation || !partType) return null;
  const m = designation.match(/-(\d{2,4})/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  if (partType === "flange" || partType === "cover" || partType === "bushing") {
    return n;
  }
  if (partType === "shaft") {
    return n;
  }
  return n;
}

export function applyDesignationRules(
  query: TechnologistQuery,
): TechnologistQuery {
  let partType = query.partType;
  if (!partType && query.designation) {
    partType = inferPartTypeFromDesignation(query.designation);
  }

  let outerDiameterMm = query.outerDiameterMm;
  if (outerDiameterMm == null && query.designation) {
    outerDiameterMm = outerDiameterFromDesignation(query.designation, partType);
  }

  return { ...query, partType, outerDiameterMm };
}