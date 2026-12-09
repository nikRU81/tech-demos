import { materialGradeKey } from "@/features/fund/materials";
import type {
  AttributeDifference,
  FundPart,
  TechnologistQuery,
} from "@/features/fund/types";

function formatMm(n: number): string {
  return n.toString().replace(".", ",");
}

function diameterDeltaText(
  analog: number,
  query: number | null,
  label: string,
): AttributeDifference {
  if (query == null) {
    return {
      attribute: "outerDiameterMm",
      label,
      queryValue: null,
      analogValue: `Ø ${formatMm(analog)} мм`,
      relation: "unknown",
      deltaText: `Ø ${formatMm(analog)} мм → не указан`,
    };
  }
  const pct =
    analog !== 0 ? Math.round(((query - analog) / analog) * 100) : 0;
  const sign = pct > 0 ? `+${pct}%` : pct < 0 ? `${pct}%` : "=";
  let relation: AttributeDifference["relation"] = "same";
  if (query > analog) relation = "larger";
  else if (query < analog) relation = "smaller";
  return {
    attribute: "outerDiameterMm",
    label,
    queryValue: `Ø ${formatMm(query)} мм`,
    analogValue: `Ø ${formatMm(analog)} мм`,
    relation,
    deltaText: `Ø ${formatMm(analog)} мм → ${formatMm(query)} мм (${sign})`,
  };
}

export function computeDifferences(
  query: TechnologistQuery,
  part: FundPart,
): AttributeDifference[] {
  const diffs: AttributeDifference[] = [];
  const f = part.features;

  if (f.outerDiameterMm != null || query.outerDiameterMm != null) {
    diffs.push(
      diameterDeltaText(
        f.outerDiameterMm ?? query.outerDiameterMm!,
        query.outerDiameterMm,
        "Наружный диаметр",
      ),
    );
  }

  if (query.material || f.material) {
    const qKey = query.material ? materialGradeKey(query.material) : null;
    const pKey = materialGradeKey(f.material);
    const same = qKey != null && qKey === pKey;
    diffs.push({
      attribute: "material",
      label: "Материал",
      queryValue: query.material,
      analogValue: f.material,
      relation: same ? "same" : qKey ? "different" : "unknown",
      deltaText: same
        ? `материал: ${f.material} = ${query.material}`
        : query.material
          ? `материал: ${f.material} → ${query.material}`
          : `материал: ${f.material} → не указан`,
    });
  }

  if (f.massKg != null || query.massKg != null) {
    const pm = f.massKg;
    const qm = query.massKg;
    diffs.push({
      attribute: "massKg",
      label: "Масса",
      queryValue: qm != null ? `${formatMm(qm)} кг` : null,
      analogValue: pm != null ? `${formatMm(pm)} кг` : null,
      relation:
        qm == null || pm == null
          ? "unknown"
          : qm === pm
            ? "same"
            : "different",
      deltaText:
        qm == null && pm != null
          ? `масса ${formatMm(pm)} кг → не указана`
          : pm != null && qm != null
            ? `масса ${formatMm(pm)} кг → ${formatMm(qm)} кг`
            : "масса → не указана",
    });
  }

  if (f.tolerance || query.tolerance) {
    const same =
      query.tolerance != null &&
      f.tolerance != null &&
      query.tolerance.toLowerCase() === f.tolerance.toLowerCase();
    diffs.push({
      attribute: "tolerance",
      label: "Допуск",
      queryValue: query.tolerance,
      analogValue: f.tolerance,
      relation: same ? "same" : query.tolerance ? "different" : "unknown",
      deltaText:
        query.tolerance == null && f.tolerance
          ? `допуск ${f.tolerance} → не указан`
          : `допуск ${f.tolerance ?? "—"} → ${query.tolerance ?? "—"}`,
    });
  }

  return diffs;
}

export const buildDifferences = computeDifferences;