import { describe, expect, test } from "bun:test"
import { decideRoute } from "../src/engine/route"
import { findExactRecords, searchCatalog } from "../src/engine/search"
import { loadCompiled } from "./helpers"

describe("OKPD2 index and route", () => {
  test("index contains 983 distinct codes and 1146 groups", async () => {
    const { index, groups } = await loadCompiled()
    expect(index.distinctCodes).toHaveLength(983)
    expect(Object.keys(groups.groups)).toHaveLength(1146)
    expect(index.meta.counts.appendixGroups).toBe(1146)
  })

  test("exact match finds 28.41.2 in the machine-tool flagship group", async () => {
    const { index } = await loadCompiled()
    const hits = findExactRecords(index.records, "28.41.2")
    expect(hits.some((hit) => hit.groupId === "0008" && hit.code === "28.41.2")).toBe(true)
  })

  test("prefix search finds 28.41 machine-tool codes", async () => {
    const { index } = await loadCompiled()
    const hits = searchCatalog(index.records, "28.41", "all", 50)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.some((hit) => hit.code.startsWith("28.41"))).toBe(true)
  })

  test("iz 28.99.39.200 returns the three industrial robot groups", async () => {
    const { index, notes } = await loadCompiled()
    const hits = findExactRecords(index.records, "из 28.99.39.200", true)
    const groupIds = new Set(hits.map((hit) => hit.groupId))
    expect(groupIds.has("0015")).toBe(true)
    expect(groupIds.has("0017")).toBe(true)
    expect(groupIds.has("0019")).toBe(true)
    expect(hits.every((hit) => hit.iz)).toBe(true)

    const route = decideRoute({ query: "из 28.99.39.200", records: index.records, notes })
    expect(route.inAppendix).toBe(true)
    expect(route.route).toBe("tpp_expertise_act")
    expect(route.izCaveat).toContain("28.99.39.200")
  })

  test("out-of-appendix example 25.73.50.110 routes to ST-1", async () => {
    const { index, notes } = await loadCompiled()
    const route = decideRoute({ query: "25.73.50.110", records: index.records, notes })
    expect(route.inAppendix).toBe(false)
    expect(route.route).toBe("st1_certificate")
    expect(route.criterion).toBe("g")
    expect(route.validity).toContain("3 года")
  })

  test("unknown custom code routes to ST-1", async () => {
    const { index, notes } = await loadCompiled()
    const route = decideRoute({ query: "99.99.99.999", records: index.records, notes })
    expect(route.inAppendix).toBe(false)
    expect(route.route).toBe("st1_certificate")
  })
})
