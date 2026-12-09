import type { MaterialGroup } from "@/features/fund/types";
import { normalizeSearchText } from "@/features/fund/normalize";

const MATERIAL_ENTRIES: { pattern: RegExp; label: string; group: MaterialGroup }[] =
  [
    { pattern: /сталь\s*45|ст\s*45/, label: "Сталь 45", group: "carbon_steel" },
    { pattern: /сталь\s*40[хxе]|40[хxе]/, label: "Сталь 40Х", group: "alloy_steel" },
    { pattern: /12х18н10т/, label: "Сталь 12Х18Н10Т", group: "stainless" },
    { pattern: /сч20|чугун\s*сч20/, label: "Чугун СЧ20", group: "cast_iron" },
    { pattern: /амг6/, label: "АМг6", group: "nonferrous" },
    { pattern: /браж9-4/, label: "БрАЖ9-4", group: "nonferrous" },
    { pattern: /броф10-1|бронза/, label: "Бронза БрОФ10-1", group: "nonferrous" },
  ];

export function parseMaterial(text: string): {
  material: string | null;
  materialGroup: MaterialGroup | null;
} {
  const normalized = normalizeSearchText(text);
  for (const entry of MATERIAL_ENTRIES) {
    if (entry.pattern.test(normalized)) {
      return { material: entry.label, materialGroup: entry.group };
    }
  }
  return { material: null, materialGroup: null };
}

export function materialGradeKey(material: string): string {
  return normalizeSearchText(material);
}

export function materialGroupOf(
  material: string,
  fallback: MaterialGroup,
): MaterialGroup {
  const parsed = parseMaterial(material);
  return parsed.materialGroup ?? fallback;
}