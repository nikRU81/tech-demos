import { BUSINESS_CONFIG } from "./config";
import { timeToMinutes } from "@/features/techcard/normalize-units";
import type { Operation, TechCardExtraction } from "@/features/techcard/types";

function normEquipment(value: string): string {
  return value.toLowerCase().replace(/ё/g, "е").trim();
}

function normMaterial(value: string): string {
  return value.toLowerCase().replace(/ё/g, "е").trim();
}

function effectivePieceMinutes(op: Operation, reviewed: boolean): number {
  const piece = op.pieceTimeMin?.value ?? 0;
  let transitionSum = 0;
  for (const tr of op.transitions) {
    if (tr.timeMin?.value == null) continue;
    if (reviewed) {
      transitionSum += timeToMinutes(
        tr.timeMin.value,
        tr.rawUnit ?? "мин",
      ).minutes;
    } else {
      transitionSum += tr.timeMin.value;
    }
  }
  if (op.transitions.length === 0) return piece;
  return Math.max(piece, transitionSum);
}

function allocatedSetupMinutes(op: Operation): number {
  const tpz = op.setupTimeMin?.value ?? 0;
  return tpz / BUSINESS_CONFIG.batchSize;
}

export type MachineLoadRow = {
  machineId: string;
  machineName: string;
  requiredHoursPerPart: number;
  requiredHoursProgramme: number;
  fundHours: number;
  loadPercent: number;
};

export type BusinessResult = {
  labourNormoHoursPerPart: number;
  labourNormoHoursProgramme: number;
  machineLoads: MachineLoadRow[];
  bottleneckMachineId: string | null;
  partCostRub: number;
  programmeCostRub: number;
  materialCostRub: number;
  machineCostRub: number;
  operationBreakdown: { opNo: string; normoHours: number }[];
};

export function computeBusinessResult(
  card: TechCardExtraction,
  reviewed: boolean,
): BusinessResult {
  const machineHours: Record<string, number> = {};
  for (const m of BUSINESS_CONFIG.machines) {
    machineHours[m.id] = 0;
  }

  const operationBreakdown: { opNo: string; normoHours: number }[] = [];
  let labourMinPerPart = 0;

  for (const op of card.operations) {
    const pieceMin = effectivePieceMinutes(op, reviewed);
    const setupAlloc = allocatedSetupMinutes(op);
    const opMin = pieceMin + setupAlloc;
    labourMinPerPart += opMin;
    operationBreakdown.push({
      opNo: op.opNo,
      normoHours: opMin / 60,
    });

    const eq = op.equipment?.value;
    if (eq) {
      const key = normEquipment(eq);
      const machineId =
        BUSINESS_CONFIG.equipmentToMachine[key] ?? "bench";
      machineHours[machineId] = (machineHours[machineId] ?? 0) + opMin / 60;
    }
  }

  const programme = BUSINESS_CONFIG.programmePartsPerMonth;
  const machineLoads: MachineLoadRow[] = BUSINESS_CONFIG.machines.map((m) => {
    const requiredHoursPerPart = machineHours[m.id] ?? 0;
    const requiredHoursProgramme = requiredHoursPerPart * programme;
    const loadPercent =
      m.fundHoursPerMonth > 0
        ? (requiredHoursProgramme / m.fundHoursPerMonth) * 100
        : 0;
    return {
      machineId: m.id,
      machineName: m.name,
      requiredHoursPerPart,
      requiredHoursProgramme,
      fundHours: m.fundHoursPerMonth,
      loadPercent,
    };
  });

  let bottleneckMachineId: string | null = null;
  let maxLoad = -1;
  for (const row of machineLoads) {
    if (row.loadPercent > maxLoad) {
      maxLoad = row.loadPercent;
      bottleneckMachineId = row.machineId;
    }
  }

  const materialKey = normMaterial(card.part.material.value);
  const pricePerKg =
    BUSINESS_CONFIG.materialPriceRubPerKg[materialKey] ?? 100;
  let materialKg = 0;
  for (const op of card.operations) {
    for (const mat of op.materials) {
      const u = mat.unit.value.toLowerCase();
      if (u.includes("кг")) {
        materialKg += mat.qty.value;
      }
    }
  }
  const materialCostRub = materialKg * pricePerKg;

  let machineCostRub = 0;
  for (const m of BUSINESS_CONFIG.machines) {
    const h = machineHours[m.id] ?? 0;
    machineCostRub += h * m.rateRubPerHour;
  }

  const partCostRub = machineCostRub + materialCostRub;
  const labourNormoHoursPerPart = labourMinPerPart / 60;
  const labourNormoHoursProgramme = labourNormoHoursPerPart * programme;

  return {
    labourNormoHoursPerPart,
    labourNormoHoursProgramme,
    machineLoads,
    bottleneckMachineId,
    partCostRub,
    programmeCostRub: partCostRub * programme,
    materialCostRub,
    machineCostRub,
    operationBreakdown,
  };
}