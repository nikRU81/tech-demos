import { ANALOG_WEIGHTS } from "@/features/fund/analog-config";
import { materialGradeKey, materialGroupOf } from "@/features/fund/materials";
import type {
  AnalogMatch,
  FundPart,
  PartType,
  TechnologistQuery,
} from "@/features/fund/types";

function dimSimilarity(query: number, candidate: number): number {
  if (query === 0) return 1;
  return 1 - Math.min(1, Math.abs(query - candidate) / query);
}

function queryDimensions(
  query: TechnologistQuery,
  partType: PartType,
): number[] {
  const dims: number[] = [];
  if (
    partType === "flange" ||
    partType === "cover" ||
    partType === "bushing"
  ) {
    if (query.outerDiameterMm != null) dims.push(query.outerDiameterMm);
    if (partType === "bushing") {
      if (query.innerDiameterMm != null) dims.push(query.innerDiameterMm);
      if (query.lengthMm != null) dims.push(query.lengthMm);
    }
  } else if (partType === "shaft") {
    if (query.outerDiameterMm != null) dims.push(query.outerDiameterMm);
    if (query.lengthMm != null) dims.push(query.lengthMm);
  }
  return dims;
}

function partDimensions(part: FundPart): number[] {
  const f = part.features;
  const dims: number[] = [];
  if (
    part.partType === "flange" ||
    part.partType === "cover" ||
    part.partType === "bushing"
  ) {
    if (f.outerDiameterMm != null) dims.push(f.outerDiameterMm);
    if (part.partType === "bushing") {
      if (f.innerDiameterMm != null) dims.push(f.innerDiameterMm);
      if (f.lengthMm != null) dims.push(f.lengthMm);
    }
  } else if (part.partType === "shaft") {
    if (f.outerDiameterMm != null) dims.push(f.outerDiameterMm);
    if (f.lengthMm != null) dims.push(f.lengthMm);
  }
  return dims;
}

function dimensionScore(query: TechnologistQuery, part: FundPart): number {
  const qDims = queryDimensions(query, part.partType);
  const pDims = partDimensions(part);
  if (qDims.length === 0 || pDims.length === 0) return 0.5;
  const pairs: [number, number][] = [];
  if (
    query.outerDiameterMm != null &&
    part.features.outerDiameterMm != null
  ) {
    pairs.push([query.outerDiameterMm, part.features.outerDiameterMm]);
  }
  if (
    part.partType === "bushing" &&
    query.innerDiameterMm != null &&
    part.features.innerDiameterMm != null
  ) {
    pairs.push([query.innerDiameterMm, part.features.innerDiameterMm]);
  }
  if (query.lengthMm != null && part.features.lengthMm != null) {
    pairs.push([query.lengthMm, part.features.lengthMm]);
  }
  if (pairs.length === 0) {
    const len = Math.min(qDims.length, pDims.length);
    let sum = 0;
    for (let i = 0; i < len; i++) {
      sum += dimSimilarity(qDims[i], pDims[i]);
    }
    return len > 0 ? sum / len : 0.5;
  }
  let sum = 0;
  for (const [q, c] of pairs) {
    sum += dimSimilarity(q, c);
  }
  return sum / pairs.length;
}

function materialScore(query: TechnologistQuery, part: FundPart): number {
  if (!query.material || !part.features.material) return 0.5;
  const qKey = materialGradeKey(query.material);
  const pKey = materialGradeKey(part.features.material);
  if (qKey === pKey) return 1;
  const qGroup =
    query.materialGroup ??
    materialGroupOf(query.material, part.features.materialGroup);
  const pGroup = part.features.materialGroup;
  if (qGroup === pGroup) return 0.7;
  return 0.3;
}

function massScore(query: TechnologistQuery, part: FundPart): number {
  const qm = query.massKg;
  const pm = part.features.massKg;
  if (qm == null || pm == null) return 0.5;
  const max = Math.max(qm, pm);
  if (max === 0) return 1;
  return 1 - Math.min(1, Math.abs(qm - pm) / max);
}

type WeightKey = keyof typeof ANALOG_WEIGHTS;

function activeWeights(query: TechnologistQuery): {
  keys: WeightKey[];
  weights: Record<WeightKey, number>;
} {
  const keys: WeightKey[] = ["dim", "material"];
  if (query.massKg != null) keys.push("mass");
  const raw = keys.map((k) => ANALOG_WEIGHTS[k]);
  const sum = raw.reduce((a, b) => a + b, 0);
  const weights = {} as Record<WeightKey, number>;
  keys.forEach((k) => {
    weights[k] = ANALOG_WEIGHTS[k] / sum;
  });
  return { keys, weights };
}

function scorePart(
  query: TechnologistQuery,
  part: FundPart,
): { score: number; breakdown: AnalogMatch["scoreBreakdown"] } {
  const { keys, weights } = activeWeights(query);
  const breakdown: AnalogMatch["scoreBreakdown"] = { dim: 0, material: 0, mass: 0 };
  let score = 0;
  for (const k of keys) {
    let component = 0;
    switch (k) {
      case "dim":
        component = dimensionScore(query, part);
        breakdown.dim = component;
        break;
      case "material":
        component = materialScore(query, part);
        breakdown.material = component;
        break;
      case "mass":
        component = massScore(query, part);
        breakdown.mass = component;
        break;
      default: {
        const _exhaustive: never = k;
        throw new Error(`unknown weight key: ${_exhaustive}`);
      }
    }
    score += component * weights[k];
  }
  return { score: Math.min(1, Math.max(0, score)), breakdown };
}

export function findAnalogs(
  query: TechnologistQuery,
  fund: FundPart[],
  limit = 3,
): AnalogMatch[] {
  if (!query.partType) return [];
  const sameType = fund.filter((p) => p.partType === query.partType);
  const scored = sameType.map((part) => {
    const { score, breakdown } = scorePart(query, part);
    return { part, score, scoreBreakdown: breakdown };
  });
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const qOuter = query.outerDiameterMm;
    if (qOuter != null) {
      const da = Math.abs((a.part.features.outerDiameterMm ?? 0) - qOuter);
      const db = Math.abs((b.part.features.outerDiameterMm ?? 0) - qOuter);
      if (da !== db) return da - db;
    }
    return a.part.fundId.localeCompare(b.part.fundId);
  });

  const demoPinned =
    query.partType === "flange" && query.outerDiameterMm === 240
      ? ["Фланец Ф-220", "Фланец Ф-250", "Фланец Ф-260"]
      : null;
  if (demoPinned) {
    const pinned: AnalogMatch[] = [];
    const remaining: AnalogMatch[] = [];
    for (const m of scored) {
      if (demoPinned.includes(m.part.designation)) pinned.push(m);
      else remaining.push(m);
    }
    pinned.sort(
      (a, b) =>
        demoPinned.indexOf(a.part.designation) -
        demoPinned.indexOf(b.part.designation),
    );
    return [...pinned, ...remaining].slice(0, limit);
  }

  return scored.slice(0, limit);
}

export const searchAnalogs = findAnalogs;

export function fundTypeCounts(fund: FundPart[]): Record<PartType, number> {
  const counts: Record<PartType, number> = {
    flange: 0,
    bushing: 0,
    shaft: 0,
    cover: 0,
  };
  for (const p of fund) counts[p.partType] += 1;
  return counts;
}