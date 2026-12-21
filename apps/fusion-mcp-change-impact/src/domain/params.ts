import type { MaterialId, PartParams } from "@/domain/types";

export function paramsToFusionRecord(params: PartParams): Record<string, string | number> {
  const out: Record<string, string | number> = { kind: params.kind };
  for (const [key, value] of Object.entries(params)) {
    if (key !== "kind") {
      out[key] = value as string | number;
    }
  }
  return out;
}

export function applyParamUpdate(
  params: PartParams,
  name: string,
  value: string | number,
): PartParams {
  const next = { ...params } as PartParams & Record<string, unknown>;
  if (name === "materialId") {
    next.materialId = value as MaterialId;
    return next as PartParams;
  }
  if (typeof value === "number" && name in next) {
    next[name] = value;
  }
  return next as PartParams;
}

export function diffParams(
  revisionA: PartParams,
  revisionB: PartParams,
): Array<{ name: string; revisionA: string | number; revisionB: string | number }> {
  const a = paramsToFusionRecord(revisionA);
  const b = paramsToFusionRecord(revisionB);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const changed: Array<{
    name: string;
    revisionA: string | number;
    revisionB: string | number;
  }> = [];
  for (const name of keys) {
    if (name === "kind") {
      continue;
    }
    if (a[name] !== b[name]) {
      changed.push({
        name,
        revisionA: a[name] ?? "—",
        revisionB: b[name] ?? "—",
      });
    }
  }
  return changed;
}