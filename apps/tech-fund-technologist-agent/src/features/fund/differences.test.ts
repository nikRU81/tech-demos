import { describe, expect, test } from "bun:test";
import { parseQueryRegex } from "@/features/agent/parse-query";
import { computeDifferences } from "@/features/fund/differences";
import { loadFund } from "@/features/fund/load-fund";

describe("computeDifferences", () => {
  test("diameter delta text", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const part = loadFund().find((p) => p.designation === "Фланец Ф-220")!;
    const diffs = computeDifferences(q, part);
    const d = diffs.find((x) => x.attribute === "outerDiameterMm");
    expect(d?.deltaText).toBe("Ø 220 мм → 240 мм (+9%)");
    expect(d?.relation).toBe("larger");
  });

  test("same material relation", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const part = loadFund().find((p) => p.designation === "Фланец Ф-220")!;
    const mat = computeDifferences(q, part).find((x) => x.attribute === "material");
    expect(mat?.relation).toBe("same");
  });

  test("unknown query mass", () => {
    const q = parseQueryRegex("фланец Ф-240");
    const part = loadFund().find((p) => p.designation === "Фланец Ф-220")!;
    const mass = computeDifferences(q, part).find((x) => x.attribute === "massKg");
    expect(mass?.relation).toBe("unknown");
  });
});