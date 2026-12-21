import { computeBodyMetrics } from "@/domain/geometry/metrics";
import { applyParamUpdate, diffParams, paramsToFusionRecord } from "@/domain/params";
import type {
  McpCallRecord,
  McpToolName,
  PartParams,
  RevisionDiff,
} from "@/domain/types";

export type FusionModelState = {
  designId: string;
  revisionA: PartParams;
  revisionB: PartParams;
  callLog: McpCallRecord[];
};

export function createModelState(
  designId: string,
  revisionABaseline: PartParams,
  revisionB: PartParams,
): FusionModelState {
  return {
    designId,
    revisionA: structuredClone(revisionABaseline),
    revisionB: structuredClone(revisionB),
    callLog: [],
  };
}

function pushCall(
  state: FusionModelState,
  tool: McpToolName,
  input: Record<string, unknown>,
  output: Record<string, unknown>,
): void {
  state.callLog.push({
    tool,
    input,
    output,
    timestamp: Date.now(),
  });
}

export function runGetParameters(
  state: FusionModelState,
  revision: "A" | "B",
): Record<string, unknown> {
  const params = revision === "A" ? state.revisionA : state.revisionB;
  const output = {
    designId: state.designId,
    revision,
    parameters: paramsToFusionRecord(params),
  };
  pushCall(state, "fusion.get_parameters", { designId: state.designId, revision }, output);
  return output;
}

export function runUpdateParameter(
  state: FusionModelState,
  name: string,
  value: string | number,
): Record<string, unknown> {
  const input = {
    designId: state.designId,
    revision: "B",
    parameter: name,
    value,
  };
  state.revisionB = applyParamUpdate(state.revisionB, name, value);
  const output = {
    ok: true,
    parameters: paramsToFusionRecord(state.revisionB),
  };
  pushCall(state, "fusion.update_parameter", input, output);
  return output;
}

export function runGetBodyMetrics(
  state: FusionModelState,
  revision: "A" | "B",
): Record<string, unknown> {
  const params = revision === "A" ? state.revisionA : state.revisionB;
  const metrics = computeBodyMetrics(params);
  const output = { designId: state.designId, revision, metrics };
  pushCall(state, "fusion.get_body_metrics", { designId: state.designId, revision }, output);
  return output;
}

export function runDiffRevisions(state: FusionModelState): RevisionDiff & Record<string, unknown> {
  const changedParameters = diffParams(state.revisionA, state.revisionB);
  const mA = computeBodyMetrics(state.revisionA);
  const mB = computeBodyMetrics(state.revisionB);
  const diff: RevisionDiff = {
    changedParameters,
    metricsDelta: {
      volumeCm3: mB.volumeCm3 - mA.volumeCm3,
      netMassKg: mB.netMassKg - mA.netMassKg,
    },
  };
  const output = { designId: state.designId, ...diff };
  pushCall(
    state,
    "fusion.diff_revisions",
    { designId: state.designId, revisionA: "A", revisionB: "B" },
    output,
  );
  return output;
}

export function rebuildMcpSequence(
  designId: string,
  revisionA: PartParams,
  revisionB: PartParams,
): McpCallRecord[] {
  const state = createModelState(designId, revisionA, revisionB);
  runGetParameters(state, "A");
  runGetParameters(state, "B");

  const changed = diffParams(revisionA, revisionB);
  for (const ch of changed) {
    runUpdateParameter(state, ch.name, ch.revisionB);
  }

  runGetBodyMetrics(state, "A");
  runGetBodyMetrics(state, "B");
  runDiffRevisions(state);
  return state.callLog;
}