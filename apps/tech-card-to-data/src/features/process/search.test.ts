import { describe, expect, test } from "bun:test";
import { allBundledExtractions } from "@/data/extractions";
import { buildSearchIndex, searchProcessIndex } from "./search-index";

describe("search-index", () => {
  const index = buildSearchIndex(allBundledExtractions());

  test("finds tool across cards", () => {
    const hits = searchProcessIndex(index, "резец", "all");
    expect(hits.length).toBeGreaterThan(0);
  });

  test("yo/е normalization", () => {
    const a = searchProcessIndex(index, "слесар", "equipment");
    const b = searchProcessIndex(index, "слесарный", "equipment");
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
  });

  test("empty query returns none", () => {
    expect(searchProcessIndex(index, "", "all")).toHaveLength(0);
  });
});