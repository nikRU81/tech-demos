import { applyDesignationRules } from "@/features/fund/designation-rules";
import { parseMaterial } from "@/features/fund/materials";
import { normalizeSearchText } from "@/features/fund/normalize";
import type { PartType, TechnologistQuery } from "@/features/fund/types";

const PART_TYPE_PATTERNS: { pattern: RegExp; type: PartType }[] = [
  { pattern: /фланец|фланц/, type: "flange" },
  { pattern: /втулк/, type: "bushing" },
  { pattern: /(^|[\s,])вал([\s,]|$)|вала|валу/, type: "shaft" },
  { pattern: /крышк/, type: "cover" },
];

export function parseQueryRegex(rawText: string): TechnologistQuery {
  const text = rawText.trim();
  const normalized = normalizeSearchText(text);

  let partType: PartType | null = null;
  for (const entry of PART_TYPE_PATTERNS) {
    if (entry.pattern.test(normalized)) {
      partType = entry.type;
      break;
    }
  }

  let designation: string | null = null;
  const desigMatch = text.match(
    /([А-ЯЁ]{1,2}-\d{2,4})/i,
  );
  if (desigMatch) {
    const prefix = desigMatch[1].split("-")[0];
    designation =
      partType === "flange"
        ? `Фланец ${desigMatch[1].replace(/^ф-/i, "Ф-")}`
        : partType === "cover"
          ? `Крышка ${desigMatch[1].replace(/^к-/i, "К-")}`
          : partType === "bushing"
            ? `Втулка ${desigMatch[1]}`
            : partType === "shaft"
              ? `Вал ${desigMatch[1]}`
              : desigMatch[1];
    if (!partType) {
      const letter = normalizeSearchText(prefix[0]);
      if (letter === "ф") designation = `Фланец ${desigMatch[1]}`;
      if (letter === "к") designation = `Крышка ${desigMatch[1]}`;
    }
  }

  const { material, materialGroup } = parseMaterial(normalized);

  let outerDiameterMm: number | null = null;
  const diaMatch =
    text.match(/[øØo]\s*(\d{2,4})/i) ??
    text.match(/диаметр\s*(\d{2,4})/i);
  if (diaMatch) {
    outerDiameterMm = Number(diaMatch[1]);
  }

  let innerDiameterMm: number | null = null;
  const innerMatch = text.match(/внутр[^\d]*(\d{2,4})/i);
  if (innerMatch) innerDiameterMm = Number(innerMatch[1]);

  let lengthMm: number | null = null;
  const lenMatch = text.match(/длин[аы]?\s*(\d{2,4})/i);
  if (lenMatch) lengthMm = Number(lenMatch[1]);

  let massKg: number | null = null;
  const massMatch = text.match(/масс[аы]?\s*(\d+(?:[.,]\d+)?)\s*кг/i);
  if (massMatch) {
    massKg = Number(massMatch[1].replace(",", "."));
  }

  let tolerance: string | null = null;
  const tolMatch = text.match(/\b([hH]\d{1,2})\b/);
  if (tolMatch) tolerance = tolMatch[1];

  const base: TechnologistQuery = {
    rawText: text,
    partType,
    designation,
    material,
    materialGroup,
    outerDiameterMm,
    innerDiameterMm,
    lengthMm,
    massKg,
    tolerance,
  };

  return applyDesignationRules(base);
}

export function mergeParsedQuery(
  regexQuery: TechnologistQuery,
  modelQuery: TechnologistQuery | null,
): TechnologistQuery {
  if (!modelQuery) return regexQuery;

  const pick = <T>(model: T | null | undefined, regex: T | null): T | null => {
    if (model !== null && model !== undefined) return model;
    return regex;
  };

  const material =
    modelQuery.material &&
    modelQuery.materialGroup &&
    parseMaterial(normalizeSearchText(modelQuery.material)).materialGroup
      ? modelQuery.material
      : regexQuery.material;
  const materialGroup =
    modelQuery.materialGroup &&
    (material === modelQuery.material
      ? modelQuery.materialGroup
      : parseMaterial(normalizeSearchText(material ?? "")).materialGroup)
      ? modelQuery.materialGroup
      : regexQuery.materialGroup;

  const merged: TechnologistQuery = {
    rawText: regexQuery.rawText,
    partType: pick(modelQuery.partType, regexQuery.partType),
    designation: pick(modelQuery.designation, regexQuery.designation),
    material,
    materialGroup: materialGroup ?? regexQuery.materialGroup,
    outerDiameterMm: pick(modelQuery.outerDiameterMm, regexQuery.outerDiameterMm),
    innerDiameterMm: pick(modelQuery.innerDiameterMm, regexQuery.innerDiameterMm),
    lengthMm: pick(modelQuery.lengthMm, regexQuery.lengthMm),
    massKg: pick(modelQuery.massKg, regexQuery.massKg),
    tolerance: pick(modelQuery.tolerance, regexQuery.tolerance),
  };

  return applyDesignationRules(merged);
}

export function partTypeLabel(type: PartType | null): string {
  switch (type) {
    case "flange":
      return "Фланец";
    case "bushing":
      return "Втулка";
    case "shaft":
      return "Вал";
    case "cover":
      return "Крышка";
    default:
      return "не указано";
  }
}