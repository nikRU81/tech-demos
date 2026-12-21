import { getMaterial } from "@/domain/materials";
import { computeBodyMetrics, PROCESSING_RATES } from "@/domain/geometry/metrics";
import type { CostComparison, CostDriver, CostLine, PartDefinition, PartParams } from "@/domain/types";

function pctDelta(a: number, b: number): number {
  if (a === 0) {
    return b === 0 ? 0 : 100;
  }
  return ((b - a) / a) * 100;
}

export function costLineFromParams(params: PartParams): CostLine {
  const m = computeBodyMetrics(params);
  const material = getMaterial(params.materialId);
  const materialCostRub = m.blankMassKg * material.pricePerKgRub;
  const processingCostRub =
    m.machiningNormHours * PROCESSING_RATES.machiningRubPerNh +
    m.weldingNormHours * PROCESSING_RATES.weldingRubPerNh;

  return {
    volumeCm3: m.volumeCm3,
    netMassKg: m.netMassKg,
    blankMassKg: m.blankMassKg,
    machiningNormHours: m.machiningNormHours,
    weldingNormHours: m.weldingNormHours,
    materialCostRub,
    processingCostRub,
    unitCostRub: materialCostRub + processingCostRub,
  };
}

function materialChangeDriver(
  labelA: string,
  labelB: string,
  massB: number,
  priceA: number,
  priceB: number,
): CostDriver | null {
  if (labelA === labelB) {
    return null;
  }
  const atOldPrice = massB * priceA;
  const atNewPrice = massB * priceB;
  return {
    label: `Материал: ${labelA} → ${labelB}`,
    impactRub: atNewPrice - atOldPrice,
  };
}

export function compareCosts(
  part: PartDefinition,
  revisionA: PartParams,
  revisionB: PartParams,
  batchSize: number,
): CostComparison {
  const revisionALine = costLineFromParams(revisionA);
  const revisionBLine = costLineFromParams(revisionB);

  const batchCostA = revisionALine.unitCostRub * batchSize;
  const batchCostB = revisionBLine.unitCostRub * batchSize;

  const unitLimit = part.unitBudgetRub;
  const batchLimit = part.batchBudgetRub;
  const withinUnit = revisionBLine.unitCostRub <= unitLimit;
  const withinBatch = batchCostB <= batchLimit;
  const withinBudget = withinUnit && withinBatch;

  const overrunUnit = Math.max(0, revisionBLine.unitCostRub - unitLimit);
  const overrunBatch = Math.max(0, batchCostB - batchLimit);
  const overrunRub = Math.max(overrunUnit * batchSize, overrunBatch);

  let verdict: string;
  if (withinBudget) {
    verdict = "В рамках бюджета";
  } else {
    verdict = `Превышение лимита на +${Math.round(overrunRub).toLocaleString("ru-RU")} ₽ — требуется согласование`;
  }

  const matA = getMaterial(revisionA.materialId);
  const matB = getMaterial(revisionB.materialId);

  const drivers: CostDriver[] = [];

  const matDriver = materialChangeDriver(
    matA.label,
    matB.label,
    revisionBLine.blankMassKg,
    matA.pricePerKgRub,
    matB.pricePerKgRub,
  );
  if (matDriver) {
    drivers.push(matDriver);
  }

  const dMass = revisionBLine.blankMassKg - revisionALine.blankMassKg;
  if (Math.abs(dMass) > 0.001) {
    drivers.push({
      label: "Изменение массы заготовки (КИМ)",
      impactRub: dMass * matB.pricePerKgRub,
    });
  }

  const dMach =
    (revisionBLine.machiningNormHours - revisionALine.machiningNormHours) *
    PROCESSING_RATES.machiningRubPerNh;
  if (Math.abs(dMach) > 1) {
    drivers.push({
      label: "Трудоёмкость мехобработки",
      impactRub: dMach,
    });
  }

  const dWeld =
    (revisionBLine.weldingNormHours - revisionALine.weldingNormHours) *
    PROCESSING_RATES.weldingRubPerNh;
  if (Math.abs(dWeld) > 1) {
    drivers.push({
      label: "Трудоёмкость сварки",
      impactRub: dWeld,
    });
  }

  drivers.sort((a, b) => Math.abs(b.impactRub) - Math.abs(a.impactRub));

  return {
    revisionA: revisionALine,
    revisionB: revisionBLine,
    delta: {
      volumeCm3: revisionBLine.volumeCm3 - revisionALine.volumeCm3,
      volumePct: pctDelta(revisionALine.volumeCm3, revisionBLine.volumeCm3),
      netMassKg: revisionBLine.netMassKg - revisionALine.netMassKg,
      netMassPct: pctDelta(revisionALine.netMassKg, revisionBLine.netMassKg),
      blankMassKg: revisionBLine.blankMassKg - revisionALine.blankMassKg,
      blankMassPct: pctDelta(revisionALine.blankMassKg, revisionBLine.blankMassKg),
      machiningNormHours:
        revisionBLine.machiningNormHours - revisionALine.machiningNormHours,
      machiningPct: pctDelta(
        revisionALine.machiningNormHours,
        revisionBLine.machiningNormHours,
      ),
      weldingNormHours: revisionBLine.weldingNormHours - revisionALine.weldingNormHours,
      weldingPct: pctDelta(
        revisionALine.weldingNormHours,
        revisionBLine.weldingNormHours,
      ),
      materialCostRub: revisionBLine.materialCostRub - revisionALine.materialCostRub,
      materialPct: pctDelta(revisionALine.materialCostRub, revisionBLine.materialCostRub),
      processingCostRub:
        revisionBLine.processingCostRub - revisionALine.processingCostRub,
      processingPct: pctDelta(
        revisionALine.processingCostRub,
        revisionBLine.processingCostRub,
      ),
      unitCostRub: revisionBLine.unitCostRub - revisionALine.unitCostRub,
      unitPct: pctDelta(revisionALine.unitCostRub, revisionBLine.unitCostRub),
      batchCostRub: batchCostB - batchCostA,
      batchPct: pctDelta(batchCostA, batchCostB),
    },
    batchSize,
    batchCostA,
    batchCostB,
    budget: {
      unitLimitRub: unitLimit,
      batchLimitRub: batchLimit,
      withinBudget,
      overrunRub,
      verdict,
    },
    drivers: drivers.slice(0, 4),
  };
}