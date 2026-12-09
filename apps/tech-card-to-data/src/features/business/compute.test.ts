import { describe, expect, test } from "bun:test";
import { getBundledExtraction } from "@/data/extractions";
import { computeBusinessResult } from "./compute";

describe("computeBusinessResult", () => {
  const vtulka = getBundledExtraction("ok-vtulka-015");
  if (!vtulka) throw new Error("missing");

  test("reviewed vs raw differs on vtulka sec/min", () => {
    const raw = computeBusinessResult(vtulka, false);
    const reviewed = computeBusinessResult(vtulka, true);
    expect(reviewed.labourNormoHoursPerPart).toBeLessThan(
      raw.labourNormoHoursPerPart,
    );
  });

  test("flange clean card has positive cost", () => {
    const flange = getBundledExtraction("ok-flange-005");
    if (!flange) throw new Error("missing");
    const r = computeBusinessResult(flange, true);
    expect(r.partCostRub).toBeGreaterThan(0);
    expect(r.bottleneckMachineId).toBeTruthy();
  });
});