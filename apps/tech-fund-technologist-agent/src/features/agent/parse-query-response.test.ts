import { describe, expect, test } from "bun:test";
import {
  parseTechnologistQueryJson,
  stripModelContent,
} from "@/features/agent/parse-query-response";

describe("parseTechnologistQueryJson", () => {
  test("valid JSON accepted", () => {
    const q = parseTechnologistQueryJson(
      JSON.stringify({
        rawText: "фланец",
        partType: "flange",
        designation: "Фланец Ф-240",
        material: "Сталь 40Х",
        materialGroup: "alloy_steel",
        outerDiameterMm: 240,
        innerDiameterMm: null,
        lengthMm: null,
        massKg: null,
        tolerance: null,
      }),
    );
    expect(q?.partType).toBe("flange");
    expect(q?.outerDiameterMm).toBe(240);
  });

  test("strips thinking and fences", () => {
    const wrapped =
      "<think>скрыто</think>\n```json\n{\"partType\":\"flange\",\"designation\":null,\"material\":null,\"materialGroup\":null,\"outerDiameterMm\":null,\"innerDiameterMm\":null,\"lengthMm\":null,\"massKg\":null,\"tolerance\":null,\"rawText\":\"\"}\n```";
    const cleaned = stripModelContent(wrapped);
    expect(cleaned.startsWith("{")).toBe(true);
    expect(parseTechnologistQueryJson(wrapped)?.partType).toBe("flange");
  });

  test("malformed rejected", () => {
    expect(parseTechnologistQueryJson("{not json")).toBeNull();
  });

  test("unknown material rejected from model", () => {
    const q = parseTechnologistQueryJson(
      JSON.stringify({
        rawText: "",
        partType: "flange",
        material: "Неведомый сплав XYZ",
        materialGroup: "alloy_steel",
      }),
    );
    expect(q?.material).toBeNull();
  });
});