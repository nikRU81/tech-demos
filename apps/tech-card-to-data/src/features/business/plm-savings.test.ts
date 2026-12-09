import { describe, expect, test } from "bun:test";
import { PACKAGE_SAVINGS_TABLE, computePlmSavings } from "./plm-savings";

describe("plm-savings", () => {
  test("PLM one-time totals", () => {
    const r = computePlmSavings();
    expect(r.savedHours).toBe(52_500);
    expect(r.manualTotalHours).toBe(60_000);
    expect(r.reviewTotalHours).toBe(7_500);
    expect(Math.round(r.manualCalendarMonths)).toBe(22);
    expect(Math.round(r.reviewCalendarMonths)).toBe(3);
    expect(Math.round(r.savedCalendarMonths)).toBe(19);
    expect(Math.round(r.savedCostRub / 1_000_000)).toBe(79);
  });

  test("строка PLM выделена как главный кейс", () => {
    const plm = PACKAGE_SAVINGS_TABLE.find((r) => r.id === "plm-fill");
    expect(plm?.operationKind).toBe("one_time");
    expect(plm?.highlight).toBe(true);
    expect(plm?.savings).toContain("52 500");
    const highlighted = PACKAGE_SAVINGS_TABLE.filter((r) => r.highlight);
    expect(highlighted.map((r) => r.id)).toEqual(["plm-fill"]);
  });
});