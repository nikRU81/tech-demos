import { describe, expect, test } from "bun:test";
import { getBundledExtraction } from "@/data/extractions";
import { validate } from "./validate";

describe("validate", () => {
  test("чистая карта без ошибок времени", () => {
    const card = getBundledExtraction("ok-flange-005")!;
    const errors = validate(card).filter((f) => f.severity === "error");
    expect(errors.length).toBe(0);
  });

  test("нет инструмента на мехобработке", () => {
    const card = getBundledExtraction("ok-flange-010")!;
    const flags = validate(card);
    expect(flags.some((f) => f.code === "missing_tool")).toBe(true);
  });

  test("расхождение итога времени", () => {
    const card = getBundledExtraction("ok-vtulka-015")!;
    const flags = validate(card);
    expect(flags.some((f) => f.code === "time_sum_header")).toBe(true);
  });

  test("сек/мин на переходе", () => {
    const card = getBundledExtraction("ok-vtulka-015")!;
    const flags = validate(card);
    expect(flags.some((f) => f.code === "unit_mismatch")).toBe(true);
  });

  test("низкая уверенность", () => {
    const card = getBundledExtraction("ok-flange-010")!;
    const flags = validate(card);
    expect(flags.some((f) => f.code === "low_confidence")).toBe(true);
  });
});