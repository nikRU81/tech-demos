import { describe, expect, test } from "bun:test";
import {
  computeSavingsTable,
  verifySavingsConfigConsistency,
} from "@/features/business/technologist-savings";

describe("technologist savings", () => {
  test("config consistency", () => {
    expect(verifySavingsConfigConsistency()).toBe(true);
  });

  test("cumulative table", () => {
    const rows = computeSavingsTable();
    expect(rows.map((r) => r.cumulative)).toEqual([2400, 4800, 7200]);
    expect(rows[0].savedThisYear).toBe(2400);
  });
});