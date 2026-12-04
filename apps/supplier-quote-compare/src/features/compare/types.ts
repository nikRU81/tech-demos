export type SpecLine = {
  id: string;
  itemName: string;
  unit: string;
  volume: number;
  referenceUnitPriceRub: number;
};

export type Specification = {
  id: string;
  title: string;
  siteLabel: string;
  lines: SpecLine[];
};

export type QuoteLine = {
  lineNo: number;
  itemName: string;
  unit: string;
  volume: number;
  unitPriceRub: number;
  amountRub: number;
};

export type ExtractedQuote = {
  quoteId: string;
  supplierName: string;
  quoteNumber: string;
  quoteDate: string;
  validUntil: string;
  lines: QuoteLine[];
};

export type MatchedLineStatus =
  | "ok"
  | "price_high"
  | "volume_mismatch"
  | "missing_in_quote"
  | "extra_in_quote";

export type ComparedLine = {
  specLineId: string | null;
  itemName: string;
  unit: string;
  specVolume: number | null;
  quoteVolume: number | null;
  referenceUnitPriceRub: number | null;
  quoteUnitPriceRub: number | null;
  status: MatchedLineStatus;
  priceDeltaRub: number;
  volumeDelta: number | null;
  detail: string;
};

export type SupplierVerdict = "take" | "clarify" | "reject";

export type SupplierComparison = {
  quoteId: string;
  supplierName: string;
  lines: ComparedLine[];
  specBudgetRub: number;
  quoteTotalRub: number;
  totalDeltaRub: number;
  issueCount: number;
  verdict: SupplierVerdict;
  verdictLabel: string;
  reasons: string[];
};

export type ComparisonMatrixRow = {
  specLineId: string;
  itemName: string;
  unit: string;
  specVolume: number;
  referenceUnitPriceRub: number;
  byQuoteId: Record<
    string,
    {
      unitPriceRub: number | null;
      volume: number | null;
      status: MatchedLineStatus;
      highlight: boolean;
    }
  >;
};