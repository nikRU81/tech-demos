import type { ExtractedQuote, QuoteLine } from "./types";

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isQuoteLine(value: unknown): value is QuoteLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;
  return (
    isFiniteNumber(line.lineNo) &&
    typeof line.itemName === "string" &&
    typeof line.unit === "string" &&
    isFiniteNumber(line.volume) &&
    isFiniteNumber(line.unitPriceRub) &&
    isFiniteNumber(line.amountRub)
  );
}

export function parseExtractedQuote(value: unknown): ExtractedQuote {
  if (typeof value !== "object" || value === null) {
    throw new Error("Ответ модели не похож на КП: ожидался объект");
  }
  const quote = value as Record<string, unknown>;
  if (
    typeof quote.quoteId !== "string" ||
    typeof quote.supplierName !== "string" ||
    typeof quote.quoteNumber !== "string" ||
    typeof quote.quoteDate !== "string" ||
    typeof quote.validUntil !== "string" ||
    !Array.isArray(quote.lines) ||
    quote.lines.length === 0 ||
    !quote.lines.every(isQuoteLine)
  ) {
    throw new Error("Ответ модели не соответствует схеме коммерческого предложения");
  }
  return quote as unknown as ExtractedQuote;
}