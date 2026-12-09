import { describe, expect, test } from "bun:test";
import { parseQueryRegex } from "@/features/agent/parse-query";

describe("parseQueryRegex", () => {
  test("main flange query", () => {
    const q = parseQueryRegex("Нужен техпроцесс на фланец Ф-240, сталь 40Х");
    expect(q.partType).toBe("flange");
    expect(q.designation).toBe("Фланец Ф-240");
    expect(q.outerDiameterMm).toBe(240);
    expect(q.material).toBe("Сталь 40Х");
    expect(q.materialGroup).toBe("alloy_steel");
  });

  test("shaft with length", () => {
    const q = parseQueryRegex("Вал В-90, сталь 45, длина 400");
    expect(q.partType).toBe("shaft");
    expect(q.lengthMm).toBe(400);
    expect(q.material).toBe("Сталь 45");
  });

  test("cover cast iron", () => {
    const q = parseQueryRegex("Крышка К-160, чугун СЧ20");
    expect(q.partType).toBe("cover");
    expect(q.materialGroup).toBe("cast_iron");
    expect(q.outerDiameterMm).toBe(160);
  });

  test("ё and case", () => {
    const q = parseQueryRegex("ФЛАНЕЦ ф-220, СтАль 40Ё");
    expect(q.partType).toBe("flange");
    expect(q.material).toBe("Сталь 40Х");
  });

  test("type from prefix when word missing", () => {
    const q = parseQueryRegex("Нужна деталь К-150");
    expect(q.partType).toBe("cover");
  });

  test("unknown text", () => {
    const q = parseQueryRegex("Привет, склад");
    expect(q.partType).toBeNull();
  });
});