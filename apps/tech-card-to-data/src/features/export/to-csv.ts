import { hasValidationErrors, validate } from "@/features/techcard/validate";
import type { TechCardExtraction } from "@/features/techcard/types";

function escapeCsv(value: string): string {
  if (/[;"\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function formatNum(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "";
  return n.toString().replace(".", ",");
}

function minConfidence(values: number[]): string {
  if (values.length === 0) return "";
  return formatNum(Math.min(...values));
}

export function toTechCardCsv(card: TechCardExtraction): string {
  const flags = validate(card);
  const reviewStatus =
    hasValidationErrors(flags) || flags.length > 0 ? "needs_review" : "ok";

  const header =
    "№ оп.;операция;№ перехода;переход;оборудование;оснастка;материал;норма_материала;ед_материала;Тпз_мин;Тшт_мин;мин_уверенность;статус_проверки";

  const rows: string[] = [header];

  for (const op of card.operations) {
    const tooling = op.tooling.map((t) => t.value).join(", ");
    const mat = op.materials[0];
    const matName = mat?.name.value ?? "";
    const matQty = mat ? formatNum(mat.qty.value) : "";
    const matUnit = mat?.unit.value ?? "";
    const tpz = formatNum(op.setupTimeMin?.value ?? null);
    const tsht = formatNum(op.pieceTimeMin?.value ?? null);

    const transitions =
      op.transitions.length > 0
        ? op.transitions
        : [{ no: 0, text: { value: "", confidence: 1 }, timeMin: null }];

    for (const tr of transitions) {
      const confs = [
        op.name.confidence,
        tr.text.confidence,
        op.equipment?.confidence ?? 1,
        ...op.tooling.map((t) => t.confidence),
        ...(mat ? [mat.name.confidence, mat.qty.confidence, mat.unit.confidence] : []),
        op.setupTimeMin?.confidence ?? 1,
        op.pieceTimeMin?.confidence ?? 1,
      ];
      rows.push(
        [
          escapeCsv(op.opNo),
          escapeCsv(op.name.value),
          tr.no === 0 ? "" : String(tr.no),
          escapeCsv(tr.text.value),
          escapeCsv(op.equipment?.value ?? ""),
          escapeCsv(tooling),
          escapeCsv(matName),
          matQty,
          escapeCsv(matUnit),
          tpz,
          tsht,
          minConfidence(confs),
          reviewStatus,
        ].join(";"),
      );
    }
  }

  return `\uFEFF${rows.join("\n")}\n`;
}