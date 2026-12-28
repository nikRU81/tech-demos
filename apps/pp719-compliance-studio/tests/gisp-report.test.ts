import { describe, expect, test } from "bun:test"
import { buildGispItems, scoreGisp } from "../src/engine/gisp"
import { buildJsonReport, buildMarkdownReport, buildPrintHtml } from "../src/engine/report"
import { decideRoute } from "../src/engine/route"
import { buildVerdict } from "../src/engine/verdict"
import { loadCompiled } from "./helpers"

describe("GISP audit and report export", () => {
  test("completeness score rises when mandatory registry fields are checked", async () => {
    const { rules } = await loadCompiled()
    const items = buildGispItems(rules.gisp)
    expect(items.length).toBeGreaterThan(13 + 12)
    const empty = scoreGisp(items, {})
    expect(empty.percent).toBe(0)
    const checked: Record<string, boolean> = {}
    for (const item of items) checked[item.id] = true
    const full = scoreGisp(items, checked)
    expect(full.percent).toBe(100)
    expect(full.earned).toBe(full.max)
  })

  test("markdown, json and print report include route and verdict", async () => {
    const { index, notes, rules } = await loadCompiled()
    const route = decideRoute({ query: "28.41.2", records: index.records, notes })
    const verdict = buildVerdict({
      route,
      localizationPass: true,
      threshold: {
        status: "found",
        value: 115,
        unit: "points",
        label: "115 баллы",
        source: "Примечание 11",
      },
      gispPercent: 100,
      documentsReady: true,
      supplierChanged: false,
    })
    const input = {
      enterprise: "ООО «УралСтанкоМаш»",
      product: "Токарно-фрезерный обрабатывающий центр с ЧПУ",
      okpd2: "28.41.2",
      route,
      score: { earned: 120, maxPossible: 200, importedPoints: 0, rfPoints: 120 },
      threshold: {
        status: "found" as const,
        value: 115,
        unit: "points" as const,
        label: "115 баллы",
        source: "Примечание 11",
      },
      gispPercent: 100,
      verdict,
      sources: [rules.memo.split("\n")[0] ?? "sources"],
    }
    const markdown = buildMarkdownReport(input)
    const json = buildJsonReport(input)
    const html = buildPrintHtml(input)
    expect(markdown).toContain("УралСтанкоМаш")
    expect(markdown).toContain("28.41.2")
    expect(JSON.parse(json).okpd2).toBe("28.41.2")
    expect(html).toContain("<html lang=\"ru\">")
    expect(verdict.color).toBe("green")
  })
})
