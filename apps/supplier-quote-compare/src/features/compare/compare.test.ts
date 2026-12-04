import { describe, expect, test } from "bun:test";
import { DEMO_SPECIFICATION } from "@/data/specification";
import { BUNDLED_QUOTES } from "@/data/quotes";
import { getBundledExtraction } from "@/data/extractions";
import { compareAllQuotes, compareQuoteToSpec } from "./compare";

describe("compareQuoteToSpec", () => {
  test("СеверТрубСнаб: вердикт брать", () => {
    const extraction = getBundledExtraction("kp-sever")!;
    const result = compareQuoteToSpec(DEMO_SPECIFICATION, extraction);
    expect(result.verdict).toBe("take");
    expect(result.issueCount).toBe(0);
  });

  test("ВолгаМонтажСервис: вердикт уточнить", () => {
    const extraction = getBundledExtraction("kp-volga")!;
    const result = compareQuoteToSpec(DEMO_SPECIFICATION, extraction);
    expect(result.verdict).toBe("clarify");
    expect(
      result.lines.some((line) => line.status === "missing_in_quote"),
    ).toBe(true);
    expect(result.lines.some((line) => line.status === "price_high")).toBe(
      true,
    );
  });

  test("УралСтройКомплект: вердикт отклонить", () => {
    const extraction = getBundledExtraction("kp-ural")!;
    const result = compareQuoteToSpec(DEMO_SPECIFICATION, extraction);
    expect(result.verdict).toBe("reject");
    expect(
      result.lines.some(
        (line) =>
          line.status === "volume_mismatch" &&
          (line.quoteVolume ?? 0) > (line.specVolume ?? 0) * 1.25,
      ),
    ).toBe(true);
  });

  test("все три КП дают ожидаемые вердикты", () => {
    const extractions = BUNDLED_QUOTES.map(
      (meta) => getBundledExtraction(meta.id)!,
    );
    const results = compareAllQuotes(DEMO_SPECIFICATION, extractions);
    for (const meta of BUNDLED_QUOTES) {
      const comparison = results.find((r) => r.quoteId === meta.id)!;
      expect(comparison.verdict).toBe(meta.expectedVerdict);
    }
  });
});