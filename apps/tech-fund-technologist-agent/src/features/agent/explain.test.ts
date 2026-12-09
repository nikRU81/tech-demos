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
    const text = buildExplanationTemplate(
      q,
      analogs,
      analogs[0],
      draft,
      fund.length,
    );
    expect(text).toContain("Фланец Ф-220");
    expect(text).toContain("лучшему аналогу");
    expect(text).toContain(String(draft.needsInput.length));
  });

  test("template names selected base when not the best match", () => {
    const fund = loadFund();
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const analogs = findAnalogs(q, fund, 3);
    const alt = analogs.find((a) => a.part.designation === "Фланец Ф-250");
    expect(alt).toBeDefined();
    const draft = adaptRoute(q, alt!);
    const text = buildExplanationTemplate(q, analogs, alt!, draft, fund.length);
    expect(text).toContain("по основе Фланец Ф-250");
    expect(text).toContain("Лучший по сходству аналог — Фланец Ф-220");
    expect(text).not.toContain("построен по нему");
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