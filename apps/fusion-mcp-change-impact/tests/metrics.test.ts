import { describe, expect, test } from "bun:test";
import { compareCosts } from "@/domain/cost/calculate";
import { computeBodyMetrics } from "@/domain/geometry/metrics";
import { rebuildMcpSequence } from "@/domain/mcp/engine";
import { PARTS } from "@/domain/parts/catalog";

describe("computeBodyMetrics", () => {
  test("thicker housing wall increases volume and mass", () => {
    const base = PARTS[0].revisionABaseline;
    if (base.kind !== "housing") {
      throw new Error("expected housing");
    }
    const thicker = { ...base, wallThicknessMm: 16 };
    const mBase = computeBodyMetrics(base);
    const mThick = computeBodyMetrics(thicker);
    expect(mThick.volumeCm3).toBeGreaterThan(mBase.volumeCm3);
    expect(mThick.netMassKg).toBeGreaterThan(mBase.netMassKg);
  });

  test("adding ribs increases welding norm-hours on housing", () => {
    const base = PARTS[0].revisionABaseline;
    if (base.kind !== "housing") {
      throw new Error("expected housing");
    }
    const ribs = { ...base, ribCount: 4 };
    const mBase = computeBodyMetrics(base);
    const mRibs = computeBodyMetrics(ribs);
    expect(mRibs.weldingNormHours).toBeGreaterThan(mBase.weldingNormHours);
  });
});

describe("compareCosts", () => {
  test("wall thickness preset raises unit cost vs revision A", () => {
    const part = PARTS[0];
    const preset = part.presets[0];
    const revisionB = preset.apply(structuredClone(part.revisionABaseline));
    const cmp = compareCosts(part, part.revisionABaseline, revisionB, 250);
    expect(cmp.revisionB.unitCostRub).toBeGreaterThan(cmp.revisionA.unitCostRub);
    expect(cmp.delta.unitCostRub).toBeGreaterThan(0);
  });
});

describe("mcp sequence", () => {
  test("emits expected fusion tools for a parametric change", () => {
    const part = PARTS[0];
    const revisionB = part.presets[0].apply(structuredClone(part.revisionABaseline));
    const log = rebuildMcpSequence(part.designation, part.revisionABaseline, revisionB);
    const tools = log.map((c) => c.tool);
    expect(tools).toContain("fusion.get_parameters");
    expect(tools).toContain("fusion.update_parameter");
    expect(tools).toContain("fusion.get_body_metrics");
    expect(tools).toContain("fusion.diff_revisions");
  });
});