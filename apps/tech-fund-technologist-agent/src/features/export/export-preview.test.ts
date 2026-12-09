import { describe, expect, test } from "bun:test";
import { parseQueryRegex } from "@/features/agent/parse-query";
import { findAnalogs } from "@/features/fund/analog-search";
import { loadFund } from "@/features/fund/load-fund";
import { adaptRoute } from "@/features/route/adapt-route";
import {
  buildExportJsonDisplay,
  buildExportPreviewRows,
} from "@/features/export/export-preview";

describe("export preview", () => {
  test("csv preview rows have russian columns and one row per operation", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const analogs = findAnalogs(q, loadFund(), 3);
    const draft = adaptRoute(q, analogs[0]);
    const rows = buildExportPreviewRows(q, draft, analogs.map((a) => a.part.fundId));
    expect(rows.length).toBe(draft.operations.length);
    expect(rows[0]?.opNo).toBeTruthy();
    expect(rows[0]?.source).toContain("Фланец Ф-220");
    expect(rows[0]?.source).not.toContain("фон_");
  });

  test("json display uses readable russian keys", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const analog = findAnalogs(q, loadFund(), 1)[0];
    const draft = adaptRoute(q, analog);
    const json = buildExportJsonDisplay(q, draft, [analog.part.fundId]);
    expect(json).toContain('"основание"');
    expect(json).toContain('"номер_операции"');
    expect(json).not.toContain('"basedOn"');
  });
});