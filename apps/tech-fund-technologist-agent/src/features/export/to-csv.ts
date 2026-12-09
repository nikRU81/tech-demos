import type { DraftRoute, TechnologistQuery, ValueStatus } from "@/features/fund/types";
import { buildTechProcessExport } from "@/features/export/to-json";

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

const STATUS_RU: Record<ValueStatus, string> = {
  as_analog: "как у аналога",
  adjusted: "скорректировано",
  needs_input: "нужно задать",
};

export function toTechProcessCsv(
  query: TechnologistQuery,
  draft: DraftRoute,
  sourceFundIds: string[],
): string {
  const payload = buildTechProcessExport(query, draft, sourceFundIds);
  const header =
    "№ оп.;операция;оборудование;оснастка;Тпз, мин;Тшт, мин;статус Тпз;статус Тшт;источник (фонд, № оп.);статус черновика";

  const rows: string[] = [header];
  const draftStatus = STATUS_RU.needs_input;

  for (const op of payload.operations) {
    const tooling = op.tooling.join(", ");
    const source = `${payload.basedOn.designation}, оп. ${op.sourceOpNo}`;
    rows.push(
      [
        escapeCsv(op.opNo),
        escapeCsv(op.name ?? ""),
        escapeCsv(op.equipment ?? ""),
        escapeCsv(tooling),
        formatNum(op.setupTimeMin.value),
        formatNum(op.pieceTimeMin.value),
        STATUS_RU[op.setupTimeMin.status],
        STATUS_RU[op.pieceTimeMin.status],
        escapeCsv(source),
        payload.status === "approved_by_technologist"
          ? "утверждён технологом"
          : draftStatus,
      ].join(";"),
    );
  }

  return `\uFEFF${rows.join("\n")}\n`;
}

export const buildExportCsv = toTechProcessCsv;