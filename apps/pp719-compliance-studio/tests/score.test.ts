import { describe, expect, test } from "bun:test"
import { requirementYears } from "../src/engine/period"
import {
  bomFromGroup,
  evaluatePointsAgainstThreshold,
  scoreBom,
  toggleOrigin,
} from "../src/engine/score"
import {
  findNote11,
  findNote29,
  findNote57,
  findNote77,
  lookupNote11,
  lookupNote29,
  lookupNote57,
  lookupNote77,
} from "../src/engine/threshold"
import { loadCompiled } from "./helpers"

describe("localization scoring and notes", () => {
  test("note 11 lookup uses 2024-2026 and refuses to invent 2027", async () => {
    const { notes } = await loadCompiled()
    const row = findNote11(notes, "Токарно-фрезерные обрабатывающие центры (с фрезерным шпинделем)")
    expect(row).toBeDefined()
    const y2026 = lookupNote11(row!, 2026)
    expect(y2026.status).toBe("found")
    if (y2026.status === "found") expect(y2026.value).toBe(115)
    const y2027 = lookupNote11(row!, 2027)
    expect(y2027.status).toBe("missing_in_source")
    if (y2027.status === "missing_in_source") {
      expect(y2027.caveat).toContain("2027")
    }
  })

  test("note 29 lookup uses 2025 percent and refuses 2026/2027", async () => {
    const { notes } = await loadCompiled()
    const row = findNote29(notes, "Датчики давления")
    expect(row).toBeDefined()
    const y2025 = lookupNote29(row!, 2025)
    expect(y2025.status).toBe("found")
    if (y2025.status === "found") expect(y2025.value).toBe(90)
    expect(lookupNote29(row!, 2026).status).toBe("missing_in_source")
    expect(lookupNote29(row!, 2027).status).toBe("missing_in_source")
  })

  test("note 57 and note 77 expose 2027 thresholds from the source tables", async () => {
    const { notes } = await loadCompiled()
    expect(notes.note57).toHaveLength(3)
    expect(notes.note77).toHaveLength(11)
    const robot = findNote57(
      notes,
      "Шарнирно-сочлененные промышленные роботы и робототехнические устройства на базе шарнирно-сочлененных промышленных роботов",
    )
    const robotHit = lookupNote57(robot!, 2027)
    expect(robotHit.status).toBe("found")
    if (robotHit.status === "found") expect(robotHit.value).toBe(50)

    const hvac = findNote77(
      notes,
      "Оборудование промышленное для кондиционирования воздуха, холодильное и морозильное оборудование",
    )
    const hvacHit = lookupNote77(hvac!, 2027)
    expect(hvacHit.status).toBe("found")
    if (hvacHit.status === "found") expect(hvacHit.value).toBe(270)
  })

  test("supplier change can flip a passing machine-tool score below the note 11 threshold", async () => {
    const { groups, notes } = await loadCompiled()
    const group = groups.groups["0008"]
    const lines = bomFromGroup(group, 2026)
    const row = findNote11(notes, "Токарно-фрезерные обрабатывающие центры (с фрезерным шпинделем)")
    const threshold = lookupNote11(row!, 2026)
    expect(threshold.status).toBe("found")
    if (threshold.status !== "found") return

    const full = scoreBom(lines)
    expect(full.earned).toBeGreaterThan(threshold.value)

    const key = lines.find((line) => line.points >= 25)
    expect(key).toBeDefined()
    let stressed = lines
    let remaining = full.earned
    for (const line of lines) {
      if (remaining - threshold.value < 0) break
      stressed = toggleOrigin(stressed, line.id, "import")
      remaining -= line.points
    }
    const after = scoreBom(stressed)
    const verdict = evaluatePointsAgainstThreshold({
      earned: after.earned,
      maxPossible: after.maxPossible,
      thresholdValue: threshold.value,
      unit: "points",
    })
    expect(after.earned).toBeLessThan(full.earned)
    expect(verdict.pass).toBe(false)
  })

  test("rules point 4 uses submission quarter, including Q4 dual year", () => {
    expect(requirementYears({ year: 2026, quarter: 2 }).years).toEqual([2026])
    expect(requirementYears({ year: 2026, quarter: 4 }).years).toEqual([2026, 2027])
  })
})
