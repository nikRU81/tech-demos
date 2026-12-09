import { describe, expect, test } from "bun:test";
import { loadFund } from "@/features/fund/load-fund";
import { parseQueryRegex } from "@/features/agent/parse-query";
import { findAnalogs } from "@/features/fund/analog-search";
import { adaptRoute } from "@/features/route/adapt-route";
import { buildExportCsv } from "@/features/export/to-csv";
import { buildExportJson } from "@/features/export/to-json";

describe("export", () => {
  test("json contains approval status and basedOn", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const analog = findAnalogs(q, loadFund(), 1)[0];
    const draft = adaptRoute(q, analog);
    const json = buildExportJson(q, draft, [analog.part.fundId]);
    expect(json).toContain('"status": "approved_by_technologist"');
    expect(json).toContain('"basedOn"');
    expect(json).toContain("Фланец Ф-220");
  });

  test("csv has bom and semicolon separator", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    const analog = findAnalogs(q, loadFund(), 1)[0];
    const draft = adaptRoute(q, analog);
    const csv = buildExportCsv(q, draft, [analog.part.fundId]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split("\n")[0]).toContain(";");
    expect(csv).toContain("скорректировано");
  });
});