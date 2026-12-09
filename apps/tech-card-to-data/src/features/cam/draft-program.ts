import type { Operation, TechCardExtraction } from "@/features/techcard/types";

/** Single placeholder token for a missing numeric/axis value. */
export function needPlaceholder(param: string): string {
  return `<нужно задать: ${param}>`;
}

export type DraftProgramResult = {
  opNo: string;
  operationName: string;
  lines: string[];
  text: string;
};

function upperRus(value: string): string {
  return value.toLocaleUpperCase("ru-RU");
}

function shortPartLabel(designation: string): string {
  const dash = designation.indexOf(" ");
  const token = dash >= 0 ? designation.slice(dash + 1) : designation;
  return upperRus(token);
}

function transitionComment(tr: Operation["transitions"][number]): string {
  return `(${upperRus(tr.text.value)}: глубина резания ${needPlaceholder("ap")})`;
}

export function buildDraftCncProgram(
  card: TechCardExtraction,
  opNo: string,
): DraftProgramResult {
  const op = card.operations.find((o) => o.opNo === opNo);
  if (!op) {
    throw new Error(`Операция ${opNo} не найдена в карте ${card.cardId}`);
  }

  const partShort = shortPartLabel(card.part.designation.value);
  const opTitle = upperRus(op.name.value);
  const primaryTool = op.tooling[0]?.value ?? "инструмент не указан";

  const lines: string[] = [
    `(ЧЕРНОВИК УП — НЕ ДЛЯ ЗАПУСКА НА СТАНКЕ)`,
    `(ОП ${op.opNo} ${opTitle} — ${partShort})`,
    `(Деталь: ${card.part.designation.value}, материал: ${card.part.material.value})`,
  ];

  if (op.equipment) {
    lines.push(`(Станок: ${op.equipment.value})`);
  } else {
    lines.push(`(Станок: ${needPlaceholder("станок")})`);
  }

  lines.push(`T0101 (${primaryTool} — из карты)`);
  lines.push(`G96 S${needPlaceholder("Vc")} M03`);
  lines.push(`G00 X${needPlaceholder("X0")} Z2.0`);

  const tpz = op.setupTimeMin?.value;
  if (tpz != null) {
    lines.push(`(Тпз по карте: ${tpz} мин)`);
  }

  for (const tr of op.transitions) {
    lines.push(transitionComment(tr));
    if (tr.timeMin?.value != null) {
      const unit = tr.rawUnit ?? "мин";
      lines.push(`(Время перехода ${tr.no} по карте: ${tr.timeMin.value} ${unit})`);
    }
    lines.push(`G01 X${needPlaceholder(`X_${tr.no}`)}`);
    lines.push(`G01 Z${needPlaceholder(`Z_${tr.no}`)}`);
    lines.push(`G01 F${needPlaceholder(`F_${tr.no}`)}`);
  }

  const tsht = op.pieceTimeMin?.value;
  if (tsht != null) {
    lines.push(`(Тшт по карте: ${tsht} мин)`);
  }

  if (op.materials.length > 0) {
    lines.push(`(Материалы по карте)`);
    for (const m of op.materials) {
      lines.push(
        `(  ${m.name.value}: ${m.qty.value} ${m.unit.value})`,
      );
    }
  }

  lines.push("M30");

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