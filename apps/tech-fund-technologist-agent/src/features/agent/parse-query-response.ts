import { parseMaterial } from "@/features/fund/materials";
import { normalizeSearchText } from "@/features/fund/normalize";
import type { MaterialGroup, PartType, TechnologistQuery } from "@/features/fund/types";
import { stripModelContent } from "@/features/agent/strip-model-content";

const PART_TYPES = new Set<PartType>(["flange", "bushing", "shaft", "cover"]);
const MATERIAL_GROUPS = new Set<MaterialGroup>([
  "carbon_steel",
  "alloy_steel",
  "stainless",
  "cast_iron",
  "nonferrous",
]);

function isPartType(v: unknown): v is PartType {
  return typeof v === "string" && PART_TYPES.has(v as PartType);
}

function isMaterialGroup(v: unknown): v is MaterialGroup {
  return typeof v === "string" && MATERIAL_GROUPS.has(v as MaterialGroup);
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  return null;
}

export function parseTechnologistQueryJson(
  raw: string,
): TechnologistQuery | null {
  const cleaned = stripModelContent(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const o = parsed as Record<string, unknown>;

  const partType = o.partType === null ? null : isPartType(o.partType) ? o.partType : null;
  const designation =
    typeof o.designation === "string" ? o.designation : o.designation === null ? null : null;
  if (o.designation !== null && designation === null && o.designation !== undefined) {
    return null;
  }

  let material: string | null =
    typeof o.material === "string" ? o.material : o.material === null ? null : null;
  let materialGroup: MaterialGroup | null =
    o.materialGroup === null
      ? null
      : isMaterialGroup(o.materialGroup)
        ? o.materialGroup
        : null;

  if (material) {
    const known = parseMaterial(normalizeSearchText(material));
    if (!known.materialGroup) {
      material = null;
      materialGroup = null;
    } else {
      material = known.material ?? material;
      materialGroup = known.materialGroup;
    }
  }

  const rawText =
    typeof o.rawText === "string" ? o.rawText : "";

  return {
    rawText,
    partType,
    designation,
    material,
    materialGroup,
    outerDiameterMm: numOrNull(o.outerDiameterMm),
    innerDiameterMm: numOrNull(o.innerDiameterMm),
    lengthMm: numOrNull(o.lengthMm),
    massKg: numOrNull(o.massKg),
    tolerance:
      typeof o.tolerance === "string"
        ? o.tolerance
        : o.tolerance === null
          ? null
          : null,
  };
}

export { stripModelContent };