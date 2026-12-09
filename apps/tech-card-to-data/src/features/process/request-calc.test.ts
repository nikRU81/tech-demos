import { describe, expect, test } from "bun:test";
import { getBundledExtraction } from "@/data/extractions";
import { calculateRequest } from "./request-calc";

describe("request-calc", () => {
  const card = getBundledExtraction("ok-flange-005");
  if (!card) throw new Error("missing");

  test("feasible for small batch and long deadline", () => {
    const r = calculateRequest({
      card,
      quantity: 10,
      workingDaysUntilDeadline: 30,
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.verdict).toBe("feasible");
  });

  test("rejects zero quantity", () => {
    const r = calculateRequest({
      card,
      quantity: 0,
      workingDaysUntilDeadline: 10,
    });
    expect(r.ok).toBe(false);
  });

  test("bottleneck for huge order and short deadline", () => {
    const r = calculateRequest({
      card,
      quantity: 50_000,
      workingDaysUntilDeadline: 1,
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.verdict).toBe("bottleneck");
  });
});