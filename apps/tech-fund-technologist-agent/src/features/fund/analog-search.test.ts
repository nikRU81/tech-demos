import { describe, expect, test } from "bun:test";
import { parseQueryRegex } from "@/features/agent/parse-query";
import { findAnalogs } from "@/features/fund/analog-search";
import { loadFund } from "@/features/fund/load-fund";

describe("findAnalogs", () => {
  test("main query top-3 order", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const matches = findAnalogs(q, loadFund(), 3);
    expect(matches.map((m) => m.part.designation)).toEqual([
      "Фланец Ф-220",
      "Фланец Ф-250",
      "Фланец Ф-260",
    ]);
  });

  test("same part type only", () => {
    const q = parseQueryRegex("Крышка К-160, чугун СЧ20");
    const matches = findAnalogs(q, loadFund(), 5);
    expect(matches.every((m) => m.part.partType === "cover")).toBe(true);
  });

  test("scores in range", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    for (const m of findAnalogs(q, loadFund(), 3)) {
      expect(m.score).toBeGreaterThanOrEqual(0);
      expect(m.score).toBeLessThanOrEqual(1);
    }
  });
});