import type { FundPart } from "@/features/fund/types";
import fundJson from "@/data/fund/fund.json";

export function loadFund(): FundPart[] {
  return fundJson as FundPart[];
}

export function fundStats(fund: FundPart[]): {
  total: number;
  flange: number;
  bushing: number;
  shaft: number;
  cover: number;
} {
  const counts = { flange: 0, bushing: 0, shaft: 0, cover: 0 };
  for (const p of fund) {
    counts[p.partType] += 1;
  }
  return {
    total: fund.length,
    ...counts,
  };
}