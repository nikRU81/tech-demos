import { BUSINESS_CONFIG } from "@/features/business/config";
import { computeBusinessResult } from "@/features/business/compute";
import { hasValidationErrors, validate } from "@/features/techcard/validate";
import type { TechCardExtraction } from "@/features/techcard/types";

export type RequestCalcInput = {
  card: TechCardExtraction;
  quantity: number;
  workingDaysUntilDeadline: number;
};

export type RequestCalcResult =
  | {
      ok: true;
      labourNormoHours: number;
      orderCostRub: number;
      verdict: "feasible";
      hasValidationIssues: boolean;
      machineRows: {
        machineName: string;
        requiredHours: number;
        availableHours: number;
        fits: boolean;
      }[];
    }
  | {
      ok: true;
      labourNormoHours: number;
      orderCostRub: number;
      verdict: "bottleneck";
      bottleneckMachine: string;
      shortfallHours: number;
      shortfallShifts: number;
      hasValidationIssues: boolean;
      machineRows: {
        machineName: string;
        requiredHours: number;
        availableHours: number;
        fits: boolean;
      }[];
    }
  | { ok: false; error: string };

function workingHoursInPeriod(days: number): number {
  return days * BUSINESS_CONFIG.shiftsPerDay * BUSINESS_CONFIG.shiftHours;
}

export function calculateRequest(
  input: RequestCalcInput,
): RequestCalcResult {
  if (!Number.isFinite(input.quantity) || input.quantity < 0) {
    return { ok: false, error: "Количество должно быть неотрицательным" };
  }
  if (input.quantity === 0) {
    return { ok: false, error: "Укажите количество больше нуля" };
  }
  if (
    !Number.isFinite(input.workingDaysUntilDeadline) ||
    input.workingDaysUntilDeadline < 0
  ) {
    return { ok: false, error: "Срок должен быть неотрицательным" };
  }
  if (input.workingDaysUntilDeadline === 0) {
    return { ok: false, error: "Срок истёк или не задан" };
  }

  const reviewed = computeBusinessResult(input.card, true);
  const setups = Math.ceil(input.quantity / BUSINESS_CONFIG.batchSize);
  const setupHours =
    input.card.operations.reduce(
      (s, op) => s + (op.setupTimeMin?.value ?? 0) / 60,
      0,
    ) * (setups > 0 ? 1 : 0);

  const labourNormoHours =
    reviewed.labourNormoHoursPerPart * input.quantity + setupHours;
  const orderCostRub = reviewed.partCostRub * input.quantity;

  const availableHours = workingHoursInPeriod(
    input.workingDaysUntilDeadline,
  );

  const machineRows = reviewed.machineLoads.map((row) => {
    const requiredHours = row.requiredHoursPerPart * input.quantity;
    return {
      machineName: row.machineName,
      requiredHours,
      availableHours,
      fits: requiredHours <= availableHours,
    };
  });

  const flags = validate(input.card);
  const hasValidationIssues = hasValidationErrors(flags) || flags.length > 0;

  const bottleneck = machineRows.find((r) => !r.fits);
  if (!bottleneck) {
    return {
      ok: true,
      labourNormoHours,
      orderCostRub,
      verdict: "feasible",
      hasValidationIssues,
      machineRows,
    };
  }

  const shortfallHours = bottleneck.requiredHours - bottleneck.availableHours;
  const shortfallShifts = Math.ceil(
    shortfallHours / BUSINESS_CONFIG.shiftHours,
  );

  return {
    ok: true,
    labourNormoHours,
    orderCostRub,
    verdict: "bottleneck",
    bottleneckMachine: bottleneck.machineName,
    shortfallHours,
    shortfallShifts,
    hasValidationIssues,
    machineRows,
  };
}