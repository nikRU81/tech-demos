import { describe, expect, test } from "bun:test";
import { parseQueryRegex } from "@/features/agent/parse-query";
import { findAnalogs } from "@/features/fund/analog-search";
import { loadFund } from "@/features/fund/load-fund";
import { adaptRoute } from "@/features/route/adapt-route";

describe("adaptRoute", () => {
  const fund = loadFund();
  const mainQuery = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");

  test("Ф-220 base scales Тшт and keeps Тпз", () => {
    const base = findAnalogs(mainQuery, fund, 1)[0];
    const draft = adaptRoute(mainQuery, base);
    const op005 = draft.operations.find((o) => o.opNo === "005")!;
    expect(op005.pieceTimeMin.status).toBe("adjusted");
    expect(op005.pieceTimeMin.rule).toContain("240/220");
    expect(op005.pieceTimeMin.value).toBe(9.3);
    expect(op005.setupTimeMin.status).toBe("as_analog");
    expect(op005.tooling[0].status).toBe("as_analog");
  });

  test("Ф-250 base flags cutting modes", () => {
    const base = findAnalogs(mainQuery, fund, 3)[1];
    expect(base.part.designation).toBe("Фланец Ф-250");
    const draft = adaptRoute(mainQuery, base);
    const turning = draft.operations.find((o) => o.opNo === "005")!;
    expect(turning.cuttingModesStatus).toBe("needs_input");
  });

  test("every value has sourceOpNo", () => {
    const base = findAnalogs(mainQuery, fund, 1)[0];
    const draft = adaptRoute(mainQuery, base);
    for (const op of draft.operations) {
      expect(op.pieceTimeMin.sourceOpNo).toBeTruthy();
      expect(op.setupTimeMin.sourceOpNo).toBeTruthy();
    }
  });
});