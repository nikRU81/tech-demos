import { describe, expect, test } from "bun:test";
import { CAM_HERO_CONFIG } from "./cam-hero-config";
import {
  computeCamSavings,
  verifyCamConfigConsistency,
} from "./cam-savings";

describe("cam-savings", () => {
  test("config internal consistency", () => {
    verifyCamConfigConsistency();
  });

  test("3-year programmer and machine hours", () => {
    const s = computeCamSavings();
    expect(s.programmerHoursTotalHorizon).toBe(18_000);
    expect(s.machineHoursTotalHorizon).toBe(24_000);
    expect(s.horizonRows).toHaveLength(3);
    expect(s.horizonRows[2].programmerHoursCumulative).toBe(18_000);
    expect(s.horizonRows[2].machineHoursCumulative).toBe(24_000);
  });

  test("manual vs draft hours", () => {
    const s = computeCamSavings();
    expect(s.manualHoursPerProgram).toBe(4);
    expect(s.draftHoursPerProgram).toBe(1);
    expect(CAM_HERO_CONFIG.hoursSavedPerProgram).toBe(3);
  });

  test("machine cost from config rate", () => {
    const s = computeCamSavings();
    expect(s.machineCostRubPerYear).toBe(8_000 * 1_800);
    expect(s.machineCostRubHorizon).toBe(8_000 * 1_800 * 3);
  });
});