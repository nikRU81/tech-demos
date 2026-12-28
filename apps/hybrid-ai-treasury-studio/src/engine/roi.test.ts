import { describe, expect, test } from "bun:test"
import { defaultRoi } from "../domain/seed"
import { abLanes, computeRoi, exportRoiHtml, exportRoiJson, exportRoiMarkdown } from "./roi"

describe("экономика внедрения", () => {
  test("считает ФОТ, DSO, овернайт, payback и ROI", () => {
    const result = computeRoi(defaultRoi)
    expect(result.fotSavingsYearRub).toBe((15 - 2) * 185_000 * 12)
    expect(result.hoursSavedMonth).toBeGreaterThan(100)
    expect(result.workingCapitalReleasedRub).toBe(Math.round((420_000_000 * 9) / 365))
    expect(result.overnightIncomeYearRub).toBe(Math.round(85_000_000 * 0.16))
    expect(result.paybackMonths).toBeGreaterThan(0)
    expect(result.roiPct).toBeGreaterThan(0)
    expect(result.waterfall).toHaveLength(5)
  })

  test("A/B сравнивает пилот и контроль, экспорт отдаёт три формата", () => {
    const result = computeRoi(defaultRoi)
    const lanes = abLanes(defaultRoi)
    expect(lanes.pilot.handleSeconds).toBe(10)
    expect(lanes.control.handleSeconds).toBe(360)
    expect(lanes.pilot.forecastAccuracyPct).toBe(98)
    expect(exportRoiMarkdown(defaultRoi, result)).toContain("Payback")
    expect(JSON.parse(exportRoiJson(defaultRoi, result)).result.roiPct).toBe(result.roiPct)
    expect(exportRoiHtml(defaultRoi, result)).toContain("<html")
  })
})
