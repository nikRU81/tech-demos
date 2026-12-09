import { normalizeUnitToken, timeToMinutes } from "./normalize-units";
import type { Operation, TechCardExtraction, ValidationFlag } from "./types";

const MACHINING_KEYWORDS = [
  "токарн",
  "фрезер",
  "сверлил",
  "шлифов",
  "расточ",
];

function isMachiningOperation(name: string): boolean {
  const n = name.toLowerCase().replace(/ё/g, "е");
  return MACHINING_KEYWORDS.some((k) => n.includes(k));
}

function timeTolerance(a: number, b: number): boolean {
  const diff = Math.abs(a - b);
  const pct = b === 0 ? diff : diff / Math.abs(b);
  return diff <= 0.1 || pct <= 0.01;
}

function sumOperationTimes(ops: Operation[]): number {
  return ops.reduce((sum, op) => {
    const tpz = op.setupTimeMin?.value ?? 0;
    const tsht = op.pieceTimeMin?.value ?? 0;
    return sum + tpz + tsht;
  }, 0);
}

function collectLowConfidence(
  card: TechCardExtraction,
  flags: ValidationFlag[],
  path: string,
  field: { confidence: number },
  label: string,
): void {
  if (field.confidence < 0.8) {
    flags.push({
      severity: "warning",
      opNo: null,
      fieldPath: path,
      code: "low_confidence",
      message: `Требует проверки: ${label}`,
    });
  }
}

export function validate(card: TechCardExtraction): ValidationFlag[] {
  const flags: ValidationFlag[] = [];

  collectLowConfidence(
    card,
    flags,
    "part.name",
    card.part.name,
    "наименование детали",
  );
  collectLowConfidence(
    card,
    flags,
    "part.designation",
    card.part.designation,
    "обозначение",
  );
  collectLowConfidence(
    card,
    flags,
    "part.material",
    card.part.material,
    "материал",
  );

  if (card.declaredTotalTimeMin) {
    const sum = sumOperationTimes(card.operations);
    const declared = card.declaredTotalTimeMin.value;
    if (!timeTolerance(sum, declared)) {
      flags.push({
        severity: "error",
        opNo: null,
        fieldPath: "declaredTotalTimeMin",
        code: "time_sum_header",
        message: `Сумма времени операций ${sum.toLocaleString("ru-RU")} мин ≠ итог в шапке ${declared.toLocaleString("ru-RU")} мин`,
      });
    }
    collectLowConfidence(
      card,
      flags,
      "declaredTotalTimeMin",
      card.declaredTotalTimeMin,
      "итоговое время",
    );
  }

  const opNos = card.operations.map((o) => o.opNo);
  const numericOps = opNos
    .map((n) => parseInt(n, 10))
    .filter((n) => Number.isFinite(n));
  if (new Set(opNos).size !== opNos.length) {
    flags.push({
      severity: "error",
      opNo: null,
      fieldPath: null,
      code: "op_duplicate",
      message: "Повторяющиеся номера операций",
    });
  }
  for (let i = 1; i < numericOps.length; i++) {
    if (numericOps[i] < numericOps[i - 1]) {
      flags.push({
        severity: "warning",
        opNo: opNos[i],
        fieldPath: null,
        code: "op_order",
        message: `Номера операций не по возрастанию у ${opNos[i]}`,
      });
      break;
    }
  }

  for (const op of card.operations) {
    const opPath = (suffix: string) => `operations[${op.opNo}].${suffix}`;

    if (op.equipment == null) {
      flags.push({
        severity: "error",
        opNo: op.opNo,
        fieldPath: opPath("equipment"),
        code: "missing_equipment",
        message: `Операция ${op.opNo}: не указано оборудование`,
      });
    } else if (op.equipment.confidence < 0.8) {
      flags.push({
        severity: "warning",
        opNo: op.opNo,
        fieldPath: opPath("equipment"),
        code: "low_confidence",
        message: `Требует проверки: оборудование (оп. ${op.opNo})`,
      });
    }

    if (
      isMachiningOperation(op.name.value) &&
      op.tooling.length === 0
    ) {
      flags.push({
        severity: "error",
        opNo: op.opNo,
        fieldPath: opPath("tooling"),
        code: "missing_tool",
        message: `Операция ${op.opNo}: для мехобработки не указан инструмент`,
      });
    }

    for (let ti = 0; ti < op.tooling.length; ti++) {
      const tool = op.tooling[ti];
      if (tool.confidence < 0.8) {
        flags.push({
          severity: "warning",
          opNo: op.opNo,
          fieldPath: opPath(`tooling[${ti}]`),
          code: "low_confidence",
          message: `Требует проверки: инструмент (оп. ${op.opNo})`,
        });
      }
    }

    if (op.setupTimeMin && op.setupTimeMin.confidence < 0.8) {
      flags.push({
        severity: "warning",
        opNo: op.opNo,
        fieldPath: opPath("setupTimeMin"),
        code: "low_confidence",
        message: `Требует проверки: Тпз (оп. ${op.opNo})`,
      });
    }
    if (op.pieceTimeMin && op.pieceTimeMin.confidence < 0.8) {
      flags.push({
        severity: "warning",
        opNo: op.opNo,
        fieldPath: opPath("pieceTimeMin"),
        code: "low_confidence",
        message: `Требует проверки: Тшт (оп. ${op.opNo})`,
      });
    }

    const tsht = op.pieceTimeMin?.value;
    if (tsht != null && op.transitions.length > 0) {
      let transitionSum = 0;
      let unknownUnit = false;
      for (const tr of op.transitions) {
        if (tr.timeMin?.value == null) continue;
        const unit = tr.rawUnit ?? "мин";
        const norm = normalizeUnitToken(unit);
        const { minutes, known } = timeToMinutes(tr.timeMin.value, unit);
        if (!known || (norm !== "мин" && norm !== "сек" && norm !== "ч")) {
          unknownUnit = true;
        }
        transitionSum += norm === "сек" ? minutes : tr.timeMin.value;
      }
      if (unknownUnit) {
        flags.push({
          severity: "warning",
          opNo: op.opNo,
          fieldPath: opPath("transitions"),
          code: "unit_unknown",
          message: `Операция ${op.opNo}: неизвестная единица времени в переходе`,
        });
      } else if (!timeTolerance(transitionSum, tsht)) {
        flags.push({
          severity: "warning",
          opNo: op.opNo,
          fieldPath: opPath("pieceTimeMin"),
          code: "time_sum_transitions",
          message: `Операция ${op.opNo}: сумма переходов ${transitionSum.toLocaleString("ru-RU")} мин ≠ Тшт ${tsht.toLocaleString("ru-RU")} мин`,
        });
      }

      for (const tr of op.transitions) {
        if (tr.rawUnit && tr.timeMin?.value != null) {
          const norm = normalizeUnitToken(tr.rawUnit);
          if (norm === "сек" && tr.timeMin.value > 30) {
            flags.push({
              severity: "error",
              opNo: op.opNo,
              fieldPath: opPath(`transitions[${tr.no}].timeMin`),
              code: "unit_mismatch",
              message: `Операция ${op.opNo}, переход ${tr.no}: значение ${tr.timeMin.value} указано в сек, но прочитано как мин`,
            });
          }
        }
      }
    }
  }

  return flags;
}

export function hasValidationErrors(flags: ValidationFlag[]): boolean {
  return flags.some((f) => f.severity === "error");
}