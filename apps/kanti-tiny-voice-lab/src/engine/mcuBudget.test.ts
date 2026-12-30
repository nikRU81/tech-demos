import { describe, expect, it } from "vitest";
import { ENGINE_BYTES, SMALL_BYTES } from "./kantiRunner.ts";
import { budgetFor } from "./mcuBudget.ts";

describe("mcuBudget", () => {
  it("uses the published Tiny size and ESP32-C3 measured RAM", () => {
    const c3 = budgetFor("esp32-c3");
    expect(c3.tiny.bytes).toBe(ENGINE_BYTES);
    expect(c3.tiny.sramUsed).toBe(293580);
    expect(c3.tiny.sramFit).toBe("fits");
    expect(c3.tiny.rtf).toBe(6);
    expect(c3.tiny.rtfKind).toBe("measured");
    expect(c3.small.bytes).toBe(SMALL_BYTES);
    expect(c3.small.flashFit).toBe("no-fit");
    expect(c3.small.sramUsed).toBeNull();
  });

  it("marks STM32F407 and RP2040 as unable to hold Tiny working memory", () => {
    expect(budgetFor("stm32f4").tiny.sramFit).toBe("no-fit");
    expect(budgetFor("rp2040").tiny.sramFit).toBe("no-fit");
  });
});
