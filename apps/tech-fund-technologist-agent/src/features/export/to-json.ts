import type { DraftRoute, TechnologistQuery } from "@/features/fund/types";
import type { ValueStatus } from "@/features/fund/types";

export type TechProcessExport = {
  status: "approved_by_technologist";
  query: TechnologistQuery;
  basedOn: {
    fundId: string;
    designation: string;
    similarity: number;
  };
  sources: string[];
  operations: {
    opNo: string;
    name: string | null;
    equipment: string | null;
    tooling: string[];
    setupTimeMin: { value: number | null; status: ValueStatus; rule: string | null };
    pieceTimeMin: { value: number | null; status: ValueStatus; rule: string | null };
    cuttingModesStatus: ValueStatus;
    sourceOpNo: string;
  }[];
  needsInput: string[];
};

export function buildTechProcessExport(
  query: TechnologistQuery,
  draft: DraftRoute,
  sourceFundIds: string[],
): TechProcessExport {
  return {
    status: "approved_by_technologist",
    query,
    basedOn: {
      fundId: draft.baseFundId,
      designation: draft.baseDesignation,
      similarity: draft.baseSimilarity,
    },
    sources: sourceFundIds,
    operations: draft.operations.map((op) => ({
      opNo: op.opNo,
      name: op.name.value,
      equipment: op.equipment.value,
      tooling: op.tooling.map((t) => t.value ?? "").filter(Boolean),
      setupTimeMin: {
        value: op.setupTimeMin.value,
        status: op.setupTimeMin.status,
        rule: op.setupTimeMin.rule,
      },
      pieceTimeMin: {
        value: op.pieceTimeMin.value,
        status: op.pieceTimeMin.status,
        rule: op.pieceTimeMin.rule,
      },
      cuttingModesStatus: op.cuttingModesStatus,
      sourceOpNo: op.pieceTimeMin.sourceOpNo,
    })),
    needsInput: draft.needsInput,
  };
}

export function toTechProcessJson(
  query: TechnologistQuery,
  draft: DraftRoute,
  sourceFundIds: string[],
): string {
  const payload = buildTechProcessExport(query, draft, sourceFundIds);
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export const buildExportJson = toTechProcessJson;