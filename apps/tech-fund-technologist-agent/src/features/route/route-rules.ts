import { materialGradeKey, materialGroupOf } from "@/features/fund/materials";
import type { FundPart, TechnologistQuery, ValueStatus } from "@/features/fund/types";
import { needPlaceholder } from "@/features/route/need-placeholder";

export const SCALE_CLAMP_MIN = 0.5;
export const SCALE_CLAMP_MAX = 2.0;
export const SIZE_OVERSIZE_RATIO = 1.5;

const MACHINING_KEYWORDS =
  /токарн|фрезер|сверл|шлиф|расточ|чпу|обработк/i;

export function isMachiningOperation(name: string): boolean {
  return MACHINING_KEYWORDS.test(name);
}

export function toleranceRank(tol: string | null): number | null {
  if (!tol) return null;
  const m = tol.match(/([hH])(\d+)/);
  if (!m) return null;
  const num = Number(m[2]);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function isQueryToleranceTighter(
  query: TechnologistQuery,
  analog: FundPart,
): boolean {
  const q = toleranceRank(query.tolerance);
  const a = toleranceRank(analog.features.tolerance);
  if (q == null || a == null) return false;
  return q < a;
}

export function computeScaleFactor(
  query: TechnologistQuery,
  analog: FundPart,
): { k: number; rule: string } {
  const qMass = query.massKg;
  const aMass = analog.features.massKg;
  if (qMass != null && aMass != null && aMass > 0) {
    const k = qMass / aMass;
    return {
      k,
      rule: `Тшт × ${formatRatio(k)} по массе (${aMass} → ${qMass} кг)`,
    };
  }

  const qD = query.outerDiameterMm;
  const aD = analog.features.outerDiameterMm;
  if (qD != null && aD != null && aD > 0) {
    let k = qD / aD;
    let rule = `${qD}/${aD}`;
    if (
      (analog.partType === "bushing" || analog.partType === "shaft") &&
      query.lengthMm != null &&
      analog.features.lengthMm != null &&
      analog.features.lengthMm > 0
    ) {
      const lengthRatio = query.lengthMm / analog.features.lengthMm;
      k *= lengthRatio;
      rule = `(${qD}/${aD})×(${query.lengthMm}/${analog.features.lengthMm})`;
    }
    return { k, rule };
  }

  return { k: 1, rule: "Тшт без изменения (нет размеров для масштабирования)" };
}

function formatRatio(k: number): string {
  return k.toFixed(2).replace(".", ",");
}

export function scaledPieceTime(
  analogMinutes: number,
  k: number,
  scaleRule: string,
): { value: number; status: ValueStatus; rule: string | null } {
  if (Math.abs(k - 1) <= 0.02) {
    return { value: analogMinutes, status: "as_analog", rule: null };
  }
  if (k < SCALE_CLAMP_MIN || k > SCALE_CLAMP_MAX) {
    return {
      value: analogMinutes,
      status: "needs_input",
      rule: "нужно задать: проверить норму",
    };
  }
  const scaled = Math.round(analogMinutes * k * 10) / 10;
  return {
    value: scaled,
    status: "adjusted",
    rule: `Тшт ${analogMinutes.toString().replace(".", ",")} × ${scaleRule} = ${scaled.toString().replace(".", ",")} мин`,
  };
}

export function materialChangeFlags(
  query: TechnologistQuery,
  analog: FundPart,
): {
  cuttingModes: ValueStatus;
  toolingCheck: boolean;
} {
  if (!query.material) {
    return { cuttingModes: "as_analog", toolingCheck: false };
  }
  const qKey = materialGradeKey(query.material);
  const aKey = materialGradeKey(analog.features.material);
  if (qKey === aKey) {
    return { cuttingModes: "as_analog", toolingCheck: false };
  }
  const qGroup =
    query.materialGroup ??
    materialGroupOf(query.material, analog.features.materialGroup);
  const aGroup = analog.features.materialGroup;
  if (qGroup === aGroup) {
    return { cuttingModes: "needs_input", toolingCheck: false };
  }
  return { cuttingModes: "needs_input", toolingCheck: true };
}

export function equipmentNeedsOversizeCheck(
  query: TechnologistQuery,
  analog: FundPart,
): boolean {
  const qD = query.outerDiameterMm;
  const aD = analog.features.outerDiameterMm;
  if (qD == null || aD == null || aD === 0) return false;
  return qD / aD > SIZE_OVERSIZE_RATIO;
}

export function cuttingModesLabel(status: ValueStatus): string | null {
  if (status === "needs_input") {
    return needPlaceholder("режимы резания");
  }
  return null;
}