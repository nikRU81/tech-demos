import { describe, expect, test } from "bun:test";
import { getBundledExtraction } from "@/data/extractions";
import {
  NEEDS_VALUE,
  buildDraftCncProgram,
  defaultCamOperationNo,
} from "./draft-program";

describe("draft-program", () => {
  const card = getBundledExtraction("ok-flange-005");
  if (!card) throw new Error("missing card");

  test("default operation is lathe", () => {
    expect(defaultCamOperationNo(card)).toBe("005");
  });

  test("includes tool from extraction and placeholders for modes", () => {
    const draft = buildDraftCncProgram(card, "005");
    expect(draft.text).toContain("Резец проходной Т15К6");
    expect(draft.text).toContain(NEEDS_VALUE);
    expect(draft.text).toContain("T1");
    expect(draft.text).toContain("Черновик УП");
    expect(draft.text).toContain("Установить заготовку");
  });

  test("deterministic output", () => {
    const a = buildDraftCncProgram(card, "005").text;
    const b = buildDraftCncProgram(card, "005").text;
    expect(a).toBe(b);
  });
});