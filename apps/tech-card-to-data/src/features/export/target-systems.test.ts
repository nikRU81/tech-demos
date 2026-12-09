import { describe, expect, test } from "bun:test";
import { TARGET_SYSTEMS, modeBadgeLabel } from "./target-systems";

describe("target-systems", () => {
  test("unique ids and https sources", () => {
    const ids = new Set<string>();
    for (const row of TARGET_SYSTEMS) {
      expect(row.sourceUrl.startsWith("https://")).toBe(true);
      expect(ids.has(row.id)).toBe(false);
      ids.add(row.id);
      expect(row.modes.json).toBeDefined();
      expect(row.modes.b2mml).toBeDefined();
      expect(row.modes.csv).toBeDefined();
    }
  });

  test("badge labels for modes", () => {
    expect(modeBadgeLabel("direct")).toBe("читает напрямую");
    expect(modeBadgeLabel("adapter")).toBe("нужен адаптер");
    expect(modeBadgeLabel("standard_import")).toBe(
      "через стандартный импорт CSV/XML/JSON",
    );
  });
});