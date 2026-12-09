import { describe, expect, test } from "bun:test";
import { getBundledExtraction } from "@/data/extractions";
import {
  buildDraftCncProgram,
  defaultCamOperationNo,
  needPlaceholder,
} from "./draft-program";

const PLACEHOLDER_RE = /<нужно задать: [^>]+>/g;

describe("draft-program", () => {
  const card = getBundledExtraction("ok-flange-005");
  if (!card) throw new Error("missing card");

  test("default operation is lathe", () => {
    expect(defaultCamOperationNo(card)).toBe("005");
  });

  test("includes tool from extraction and structured placeholders", () => {
    const draft = buildDraftCncProgram(card, "005");
    expect(draft.text).toContain("Резец проходной Т15К6");
    expect(draft.text).toContain(needPlaceholder("Vc"));
    expect(draft.text).toContain("T0101");
    expect(draft.text).toContain("(ЧЕРНОВИК УП");
    expect(draft.text).toContain("УСТАНОВИТЬ ЗАГОТОВКУ");
    expect(draft.text).toContain("M30");
  });

  test("deterministic output", () => {
    const a = buildDraftCncProgram(card, "005").text;
    const b = buildDraftCncProgram(card, "005").text;
    expect(a).toBe(b);
  });

  test("no garbled placeholder lines", () => {
    const draft = buildDraftCncProgram(card, "005");
    for (const line of draft.lines) {
      const matches = line.match(PLACEHOLDER_RE) ?? [];
      expect(matches.length).toBeLessThanOrEqual(1);
      if (matches.length === 1) {
        expect(line.split(matches[0]).length - 1).toBe(1);
      }
      expect(line).not.toMatch(/[A-Za-z]задать|задать[A-Za-zа-яё]/i);
      expect(line).not.toMatch(/[Хх][хХ]{2,}мо/);
      expect(line).not.toMatch(/Xнужно|Zнужно|Fнужно|Sнужно|ap=нужно/i);
    }
  });

  test("one g-code command per non-comment line", () => {
    const draft = buildDraftCncProgram(card, "005");
    for (const line of draft.lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("(")) continue;
      expect(trimmed).not.toMatch(/;\s*\S/);
      const words = trimmed.split(/\s+/);
      expect(words[0]).toMatch(/^G\d+|^M\d+|^T\d+/);
    }
  });
});