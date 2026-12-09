import { describe, expect, test } from "bun:test";
import { parseQueryRegex } from "@/features/agent/parse-query";
import {
  buildAgentFacts,
  buildExplanationTemplate,
  explanationGuardOk,
} from "@/features/agent/explain";
import { computeDifferences } from "@/features/fund/differences";
import { findAnalogs } from "@/features/fund/analog-search";
import { loadFund } from "@/features/fund/load-fund";
import { adaptRoute } from "@/features/route/adapt-route";

describe("explain", () => {
  test("template mentions base analog and needs count", () => {
    const fund = loadFund();
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const analogs = findAnalogs(q, fund, 3);
    const draft = adaptRoute(q, analogs[0]);
    const text = buildExplanationTemplate(q, analogs, draft, fund.length);
    expect(text).toContain("Фланец Ф-220");
    expect(text).toContain(String(draft.needsInput.length));
  });

  test("guard rejects invented numbers", () => {
    const fund = loadFund();
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const analogs = findAnalogs(q, fund, 3);
    const draft = adaptRoute(q, analogs[0]);
    const diffs: Record<string, ReturnType<typeof computeDifferences>> = {};
    for (const a of analogs) {
      diffs[a.part.fundId] = computeDifferences(q, a.part);
    }
    const facts = buildAgentFacts(q, analogs, diffs, draft, fund.length);
    expect(explanationGuardOk("Аналог Фланец Ф-220 сходство 9999%", facts)).toBe(
      false,
    );
  });
});