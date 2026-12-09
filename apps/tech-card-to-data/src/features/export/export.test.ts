import { describe, expect, test } from "bun:test";
import { execSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { getBundledExtraction } from "@/data/extractions";
import { minutesToXsdDuration, toB2MmlXml } from "./to-b2mml-xml";
import { toTechCardCsv } from "./to-csv";
import { toTechCardJson } from "./to-json";

describe("export", () => {
  const card = getBundledExtraction("ok-flange-005");
  if (!card) throw new Error("missing card");

  test("json contains status", () => {
    const json = toTechCardJson(card);
    const parsed = JSON.parse(json) as { status: string; cardId: string };
    expect(parsed.cardId).toBe("ok-flange-005");
    expect(["ok", "needs_review"]).toContain(parsed.status);
  });

  test("csv BOM and separator", () => {
    const csv = toTechCardCsv(card);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split("\n")[0]).toContain(";");
  });

  test("xsd duration", () => {
    expect(minutesToXsdDuration(12.5)).toBe("PT12M30S");
    expect(minutesToXsdDuration(12)).toBe("PT12M");
  });

  test("b2mml escapes entities", () => {
    const xml = toB2MmlXml(card);
    expect(xml).toContain("OperationsDefinitionInformation");
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;)/);
  });

  test("xmllint validates when available", () => {
    const xml = toB2MmlXml(card);
    try {
      execSync("xmllint --version", { stdio: "pipe" });
    } catch {
      expect(xml.length).toBeGreaterThan(200);
      return;
    }
    const xsd = path.join(
      process.cwd(),
      "test-fixtures",
      "b2mml",
      "B2MML-OperationsDefinition.xsd",
    );
    const tmp = path.join(process.cwd(), ".tmp-b2mml-test.xml");
    writeFileSync(tmp, xml, "utf8");
    try {
      execSync(`xmllint --noout --schema "${xsd}" "${tmp}"`, {
        stdio: "pipe",
      });
    } finally {
      try {
        unlinkSync(tmp);
      } catch {
        /* ignore */
      }
    }
  });
});