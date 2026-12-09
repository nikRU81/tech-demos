import type {
  AnalogMatch,
  DraftOperation,
  DraftRoute,
  DraftValue,
  FundPart,
  TechnologistQuery,
  ValueStatus,
} from "@/features/fund/types";
import { needPlaceholder } from "@/features/route/need-placeholder";
import {
  computeScaleFactor,
  cuttingModesLabel,
  equipmentNeedsOversizeCheck,
  isMachiningOperation,
  isQueryToleranceTighter,
  materialChangeFlags,
  scaledPieceTime,
} from "@/features/route/route-rules";

function asAnalog<T>(value: T, sourceOpNo: string): DraftValue<T> {
  return { value, status: "as_analog", rule: null, sourceOpNo };
}

function needsInput<T>(
  value: T | null,
  rule: string,
  sourceOpNo: string,
): DraftValue<T> {
  return { value, status: "needs_input", rule, sourceOpNo };
}

function adjusted<T>(
  value: T,
  rule: string,
  sourceOpNo: string,
): DraftValue<T> {
  return { value, status: "adjusted", rule, sourceOpNo };
}

function collectNeedsInput(ops: DraftOperation[]): string[] {
  const items = new Set<string>();
  for (const op of ops) {
    for (const field of [
      op.name,
      op.equipment,
      op.setupTimeMin,
      op.pieceTimeMin,
      ...op.tooling,
    ]) {
      if (field.status === "needs_input" && field.rule) {
        items.add(field.rule);
      }
    }
    if (op.cuttingModesStatus === "needs_input") {
      items.add("режимы резания");
    }
  }
  return [...items].sort();
}

export function adaptRoute(
  query: TechnologistQuery,
  analogMatch: AnalogMatch,
): DraftRoute {
  const analog = analogMatch.part;
  const { k, rule: scaleRule } = computeScaleFactor(query, analog);
  const matFlags = materialChangeFlags(query, analog);
  const oversize = equipmentNeedsOversizeCheck(query, analog);
  const tighterTol = isQueryToleranceTighter(query, analog);

  const operations: DraftOperation[] = analog.card.operations.map((op) => {
    const opName = op.name.value;
    const machining = isMachiningOperation(opName);

    let equipmentStatus: ValueStatus = "as_analog";
    let equipmentRule: string | null = null;
    const equipmentValue = op.equipment?.value ?? "";
    if (oversize && machining) {
      equipmentStatus = "needs_input";
      equipmentRule = "нужно задать: проверить габарит станка";
    }

    const tooling: DraftValue<string>[] = op.tooling.map((t) => {
      if (machining && matFlags.toolingCheck) {
        return needsInput(
          t.value,
          "нужно задать: проверить материал инструмента",
          op.opNo,
        );
      }
      return asAnalog(t.value, op.opNo);
    });

    const analogTpz = op.setupTimeMin?.value ?? 0;
    const setupTimeMin = asAnalog(analogTpz, op.opNo);

    const analogTsht = op.pieceTimeMin?.value ?? 0;
    const scaled = scaledPieceTime(analogTsht, k, scaleRule);
    const pieceTimeMin: DraftValue<number> = {
      value: scaled.value,
      status: scaled.status,
      rule: scaled.rule,
      sourceOpNo: op.opNo,
    };

    let cuttingModesStatus: ValueStatus = "as_analog";
    if (machining && matFlags.cuttingModes === "needs_input") {
      cuttingModesStatus = "needs_input";
    }

    if (
      tighterTol &&
      machining &&
      /чистов|шлиф|финиш/i.test(opName)
    ) {
      return {
        opNo: op.opNo,
        name: adjusted(
          opName,
          "скорректировано: ужесточён допуск, проверить переходы",
          op.opNo,
        ),
        equipment:
          equipmentStatus === "needs_input"
            ? needsInput(equipmentValue, equipmentRule!, op.opNo)
            : asAnalog(equipmentValue, op.opNo),
        tooling,
        setupTimeMin,
        pieceTimeMin,
        cuttingModesStatus,
      };
    }

    return {
      opNo: op.opNo,
      name: asAnalog(opName, op.opNo),
      equipment:
        equipmentStatus === "needs_input"
          ? needsInput(equipmentValue, equipmentRule!, op.opNo)
          : asAnalog(equipmentValue, op.opNo),
      tooling,
      setupTimeMin,
      pieceTimeMin,
      cuttingModesStatus,
    };
  });

  const hasFinishing = operations.some((op) =>
    /шлиф|чистов|финиш/i.test(op.name.value ?? ""),
  );
  if (tighterTol && !hasFinishing) {
    operations.push({
      opNo: "—",
      name: needsInput(
        `Шлифовальная — ${needPlaceholder("нужна ли чистовая операция")}`,
        "ужесточён допуск без чистовой в аналоге",
        "—",
      ),
      equipment: needsInput("", "нужно задать", "—"),
      tooling: [],
      setupTimeMin: needsInput<number | null>(null, "нужно задать", "—"),
      pieceTimeMin: needsInput<number | null>(null, "нужно задать", "—"),
      cuttingModesStatus: "needs_input",
    });
  }

  const draft: DraftRoute = {
    baseFundId: analog.fundId,
    baseDesignation: analog.designation,
    baseSimilarity: analogMatch.score,
    operations,
    needsInput: collectNeedsInput(operations),
  };

  for (const op of draft.operations) {
    if (op.cuttingModesStatus === "needs_input" && cuttingModesLabel(op.cuttingModesStatus)) {
      draft.needsInput.push("режимы резания");
    }
  }
  draft.needsInput = [...new Set(draft.needsInput)].sort();

  return draft;
}

export function adaptRouteFromPart(
  query: TechnologistQuery,
  part: FundPart,
  score: number,
  breakdown: AnalogMatch["scoreBreakdown"],
): DraftRoute {
  return adaptRoute(query, { part, score, scoreBreakdown: breakdown });
}