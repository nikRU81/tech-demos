import { describe, expect, test } from "bun:test";
import { getBundledExtraction } from "@/data/extractions";
import { parseTechCardExtraction } from "./parse-extraction";

describe("parseTechCardExtraction", () => {
  test("принимает bundled JSON", () => {
    const raw = getBundledExtraction("ok-flange-005");
    expect(raw).not.toBeNull();
    const parsed = parseTechCardExtraction(raw);
    expect(parsed.cardId).toBe("ok-flange-005");
    expect(parsed.operations.length).toBeGreaterThan(0);
  });

  test("отклоняет мусор", () => {
    expect(() => parseTechCardExtraction(null)).toThrow();
    expect(() => parseTechCardExtraction({ cardId: "x" })).toThrow();
  });

  test("ограничивает confidence", () => {
    const base = getBundledExtraction("ok-flange-005")!;
    const clone = structuredClone(base);
    clone.part.name.confidence = 1.5;
    const parsed = parseTechCardExtraction(clone);
    expect(parsed.part.name.confidence).toBe(1);
  });
});