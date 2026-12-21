import type { MaterialId, MaterialSpec } from "@/domain/types";

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  steel45: {
    id: "steel45",
    label: "Сталь 45",
    densityGPerCm3: 7.85,
    pricePerKgRub: 118,
    kim: 0.82,
    machiningNormPerCm3: 0.00042,
    weldNormPerDm: 0.35,
  },
  steel09g2s: {
    id: "steel09g2s",
    label: "Сталь 09Г2С",
    densityGPerCm3: 7.87,
    pricePerKgRub: 132,
    kim: 0.79,
    machiningNormPerCm3: 0.00048,
    weldNormPerDm: 0.28,
  },
  al5083: {
    id: "al5083",
    label: "Алюминий 5083",
    densityGPerCm3: 2.66,
    pricePerKgRub: 385,
    kim: 0.88,
    machiningNormPerCm3: 0.00055,
    weldNormPerDm: 0.22,
  },
};

export function getMaterial(id: MaterialId): MaterialSpec {
  return MATERIALS[id];
}