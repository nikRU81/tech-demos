import type { DraftRoute, TechnologistQuery, ValueStatus } from "@/features/fund/types";
import {
  buildTechProcessExport,
  type TechProcessExport,
} from "@/features/export/to-json";

const STATUS_RU: Record<ValueStatus, string> = {
  as_analog: "как у аналога",
  adjusted: "скорректировано",
  needs_input: "нужно задать",
};

export type ExportPreviewRow = {
  opNo: string;
  operation: string;
  equipment: string;
  tooling: string;
  setupTimeMin: string;
  pieceTimeMin: string;
  status: string;
  source: string;
};

export const EXPORT_PREVIEW_COLUMNS: {
  key: keyof ExportPreviewRow;
  label: string;
}[] = [
  { key: "opNo", label: "№ операции" },
  { key: "operation", label: "Операция" },
  { key: "equipment", label: "Оборудование" },
  { key: "tooling", label: "Оснастка" },
  { key: "setupTimeMin", label: "Тпз" },
  { key: "pieceTimeMin", label: "Тшт" },
  { key: "status", label: "Статус" },
  { key: "source", label: "Источник" },
];

function formatNum(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toString().replace(".", ",");
}

function combineStatus(
  setup: ValueStatus,
  piece: ValueStatus,
  cutting: ValueStatus,
): string {
  const parts = [
    `Тпз: ${STATUS_RU[setup]}`,
    `Тшт: ${STATUS_RU[piece]}`,
  ];
  if (cutting === "needs_input") {
    parts.push("режимы резания: нужно задать");
  }
  return parts.join("; ");
}

export function buildExportPreviewRows(
  query: TechnologistQuery,
  draft: DraftRoute,
  sourceFundIds: string[],
): ExportPreviewRow[] {
  const payload = buildTechProcessExport(query, draft, sourceFundIds);
  return payload.operations.map((op) => ({
    opNo: op.opNo,
    operation: op.name ?? "—",
    equipment: op.equipment ?? "—",
    tooling: op.tooling.length > 0 ? op.tooling.join(", ") : "—",
    setupTimeMin: formatNum(op.setupTimeMin.value),
    pieceTimeMin: formatNum(op.pieceTimeMin.value),
    status: combineStatus(
      op.setupTimeMin.status,
      op.pieceTimeMin.status,
      op.cuttingModesStatus,
    ),
    source: `${payload.basedOn.designation}, оп. ${op.sourceOpNo}`,
  }));
}

function displayQuery(query: TechnologistQuery) {
  return {
    исходный_текст: query.rawText,
    тип_детали: query.partType,
    обозначение: query.designation,
    материал: query.material,
    наружный_диаметр_мм: query.outerDiameterMm,
    длина_мм: query.lengthMm,
    масса_кг: query.massKg,
    допуск: query.tolerance,
  };
}

export function buildExportJsonDisplay(
  query: TechnologistQuery,
  draft: DraftRoute,
  sourceFundIds: string[],
): string {
  const payload = buildTechProcessExport(query, draft, sourceFundIds);
  const display = techProcessToDisplay(payload);
  return `${JSON.stringify(display, null, 2)}\n`;
}

export function techProcessToDisplay(payload: TechProcessExport): object {
  return {
    статус: "утверждён технологом",
    запрос: displayQuery(payload.query),
    основание: {
      идентификатор_фонда: payload.basedOn.fundId,
      обозначение: payload.basedOn.designation,
      сходство: payload.basedOn.similarity,
    },
    источники_фонда: payload.sources,
    операции: payload.operations.map((op) => ({
      номер_операции: op.opNo,
      операция: op.name,
      оборудование: op.equipment,
      оснастка: op.tooling,
      тпз_мин: {
        значение: op.setupTimeMin.value,
        статус: STATUS_RU[op.setupTimeMin.status],
        правило: op.setupTimeMin.rule,
      },
      тшт_мин: {
        значение: op.pieceTimeMin.value,
        статус: STATUS_RU[op.pieceTimeMin.status],
        правило: op.pieceTimeMin.rule,
      },
      режимы_резания: STATUS_RU[op.cuttingModesStatus],
      источник_операции: op.sourceOpNo,
    })),
    требует_ввода_технолога: payload.needsInput,
  };
}