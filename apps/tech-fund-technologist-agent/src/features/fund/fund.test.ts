import { describe, expect, test } from "bun:test";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadFund } from "@/features/fund/load-fund";

describe("fund.json", () => {
  test("48 parts with correct type distribution", () => {
    const fund = loadFund();
    expect(fund.length).toBe(48);
    const counts = { flange: 0, bushing: 0, shaft: 0, cover: 0 };
    for (const p of fund) {
      counts[p.partType] += 1;
      expect(p.card.operations.length).toBeGreaterThanOrEqual(4);
      for (const op of p.card.operations) {
        expect(op.equipment?.value).toBeTruthy();
      }
    }
    expect(counts).toEqual({ flange: 16, bushing: 12, shaft: 12, cover: 8 });
  });

  test("Ф-240 absent; Ф-200 and В-40 present", () => {
    const fund = loadFund();
    expect(fund.some((p) => p.designation === "Фланец Ф-240")).toBe(false);
    expect(fund.some((p) => p.designation === "Фланец Ф-200")).toBe(true);
    expect(fund.some((p) => p.designation === "Втулка В-40")).toBe(true);
  });

  test("generator deterministic", () => {
    const root = join(import.meta.dir, "../../..");
    execSync("bun scripts/generate-fund.ts", { cwd: root });
    const a = readFileSync(join(root, "src/data/fund/fund.json"), "utf8");
    execSync("bun scripts/generate-fund.ts", { cwd: root });
    const b = readFileSync(join(root, "src/data/fund/fund.json"), "utf8");
    expect(a).toBe(b);
  });
});