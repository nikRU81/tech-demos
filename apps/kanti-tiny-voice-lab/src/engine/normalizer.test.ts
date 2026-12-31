import { describe, expect, it } from "vitest";
import { normalizeEnglish } from "./normalizer.ts";

describe("normalizeEnglish", () => {
  it("expands engineering units and keeps rewrite annotations", () => {
    const result = normalizeEnglish(
      "The module is 254 KB, runs at 24 kHz on a 160 MHz core at 3.3 V.",
    );
    expect(result.normalized).toContain("two hundred fifty four kilobytes");
    expect(result.normalized).toContain("twenty four kilohertz");
    expect(result.normalized).toContain("one hundred sixty megahertz");
    expect(result.normalized).toContain("three point three volts");
    expect(result.tokens.some((token) => token.kind === "unit" && token.source.includes("254 KB"))).toBe(true);
  });

  it("expands currency, decimals and percentages", () => {
    const result = normalizeEnglish("Pay $12.50, keep 2.4 bar, and cut 15%.");
    expect(result.normalized).toContain("twelve dollars and fifty cents");
    expect(result.normalized).toContain("two point four");
    expect(result.normalized).toContain("fifteen percent");
  });

  it("expands common abbreviations", () => {
    const result = normalizeEnglish("Dr. Lee vs. the old board, e.g. rev B.");
    expect(result.normalized).toContain("Doctor");
    expect(result.normalized).toContain("versus");
    expect(result.normalized).toContain("for example");
  });
});
