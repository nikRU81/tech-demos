import { describe, expect, test } from "bun:test";
import { buildConsolidation } from "../src/domain/seed";

describe("consolidation math", () => {
  test("Q1 P&L revenue reconciles with elimination", () => {
    const pack = buildConsolidation("Q1-2026");
    const revenue = pack.plRows.find((r) => r.key === "revenue")!;
    const entitySum = Object.values(revenue.byEntity).reduce((a, b) => a + b, 0);
    expect(revenue.sumBeforeElim).toBeCloseTo(entitySum, 4);
    expect(revenue.consolidated).toBeCloseTo(revenue.sumBeforeElim - revenue.elimination, 4);
    expect(revenue.consolidated).toBeLessThan(revenue.sumBeforeElim);
  });

  test("Q1 has expected VGO breaks", () => {
    const pack = buildConsolidation("Q1-2026");
    expect(pack.kpis.openBreaks).toBe(2);
    const broken = pack.matrix.flat().filter((c) => !c.matched && c.sellerId !== c.buyerId);
    expect(broken.length).toBe(2);
  });

  test("matched cells have zero delta", () => {
    const pack = buildConsolidation("Q2-2026");
    for (const row of pack.matrix) {
      for (const cell of row) {
        if (cell.matched && cell.sellerId !== cell.buyerId) {
          expect(Math.abs(cell.delta)).toBeLessThan(0.05);
        }
      }
    }
  });
});