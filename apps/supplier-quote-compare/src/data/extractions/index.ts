import type { ExtractedQuote } from "@/features/compare/types";
import kpSever from "./kp-sever.json";
import kpVolga from "./kp-volga.json";
import kpUral from "./kp-ural.json";

const BY_ID: Record<string, ExtractedQuote> = {
  "kp-sever": kpSever as ExtractedQuote,
  "kp-volga": kpVolga as ExtractedQuote,
  "kp-ural": kpUral as ExtractedQuote,
};

export function getBundledExtraction(quoteId: string): ExtractedQuote | null {
  return BY_ID[quoteId] ?? null;
}

export function allBundledExtractions(): ExtractedQuote[] {
  return Object.values(BY_ID);
}