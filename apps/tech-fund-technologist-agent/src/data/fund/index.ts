import type { FundPart } from "@/features/fund/types";
import fundJson from "@/data/fund/fund.json";

export const FUND_PARTS = fundJson as FundPart[];

export function getFundPart(fundId: string): FundPart | undefined {
  return FUND_PARTS.find((p) => p.fundId === fundId);
}