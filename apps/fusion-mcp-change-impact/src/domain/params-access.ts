import type { MaterialId, PartParams } from "@/domain/types";

export function getNumericParam(params: PartParams, key: string): number {
  const v = (params as Record<string, unknown>)[key];
  return typeof v === "number" ? v : 0;
}

export function setPartParam(
  params: PartParams,
  key: string,
  value: number | MaterialId,
): PartParams {
  return { ...params, [key]: value } as PartParams;
}