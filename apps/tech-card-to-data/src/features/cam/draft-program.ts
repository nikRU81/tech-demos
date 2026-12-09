import type { TechCardExtraction } from "@/features/techcard/types";

export const NEEDS_VALUE = "нужно задать";

export type DraftProgramResult = {
  opNo: string;
  operationName: string;
  lines: string[];
  text: string;
};

export function buildDraftCncProgram(
  card: TechCardExtraction,
  opNo: string,
): DraftProgramResult {
  const op = card.operations.find((o) => o.opNo === opNo);
  if (!op) {
    throw new Error(`Операция ${opNo} не найдена в карте ${card.cardId}`);
  }

  const lines: string[] = [
    `; Черновик УП (не для запуска на станке)`,
    `; Операция ${op.opNo} — ${op.name.value}`,
    `; Деталь: ${card.part.designation.value} (${card.part.name.value})`,
    `; Материал: ${card.part.material.value}`,
  ];

  if (op.equipment) {
    lines.push(`; Станок: ${op.equipment.value}`);
  } else {
    lines.push(`; Станок: ${NEEDS_VALUE}`);
  }

  if (op.tooling.length > 0) {
    for (let i = 0; i < op.tooling.length; i++) {
      lines.push(`; T${i + 1} ${op.tooling[i].value}`);
    }
  } else {
    lines.push(`; T1 ${NEEDS_VALUE}`);
  }

  lines.push(
    `; S=${NEEDS_VALUE}  F=${NEEDS_VALUE}  (режимы резания: ${NEEDS_VALUE})`,
    `; Глубина резания ap=${NEEDS_VALUE}`,
    ``,
    `G21 G40 G80`,
    `G00 X${NEEDS_VALUE} Z${NEEDS_VALUE}`,
  );

  const tpz = op.setupTimeMin?.value;
  if (tpz != null) {
    lines.push(`; Тпз по карте: ${tpz} мин`);
  }

  for (const tr of op.transitions) {
    lines.push(`; --- Переход ${tr.no}: ${tr.text.value} ---`);
    if (tr.timeMin?.value != null) {
      const unit = tr.rawUnit ?? "мин";
      lines.push(`; Время перехода (карта): ${tr.timeMin.value} ${unit}`);
    }
    lines.push(
      `G01 X${NEEDS_VALUE} Z${NEEDS_VALUE} F${NEEDS_VALUE} ; п. ${tr.no}`,
    );
  }

  const tsht = op.pieceTimeMin?.value;
  if (tsht != null) {
    lines.push(`; Тшт по карте: ${tsht} мин`);
  }

  if (op.materials.length > 0) {
    lines.push(`; Материалы:`);
    for (const m of op.materials) {
      lines.push(
        `;   ${m.name.value}: ${m.qty.value} ${m.unit.value}`,
      );
    }
  }

  lines.push(
    ``,
    `M30 ; конец черновика`,
    `; ${NEEDS_VALUE.toUpperCase()}: проверка в CAM-системе обязательна`,
  );

  return {
    opNo: op.opNo,
    operationName: op.name.value,
    lines,
    text: lines.join("\n"),
  };
}

export function defaultCamOperationNo(card: TechCardExtraction): string {
  const lathe = card.operations.find((o) =>
    o.name.value.toLowerCase().includes("токар"),
  );
  return lathe?.opNo ?? card.operations[0]?.opNo ?? "005";
}