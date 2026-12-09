export type ExportFormat = "json" | "csv";

export type ImportMode = "direct" | "adapter" | "not_applicable";

export type TargetSystem = {
  id: string;
  name: string;
  kind: string;
  modes: Record<ExportFormat, ImportMode>;
  note: string;
  sourceUrl: string;
};

export const TARGET_SYSTEMS: TargetSystem[] = [
  {
    id: "excel-calc",
    name: "Microsoft Excel / LibreOffice Calc",
    kind: "табличный редактор",
    modes: {
      json: "adapter",
      csv: "direct",
    },
    note: "CSV открывается как таблица; JSON как текст.",
    sourceUrl:
      "https://support.microsoft.com/en-us/office/import-or-export-text-txt-or-csv-files-5250ac4c-663c-47ce-937b-339e391393ba",
  },
  {
    id: "vertical",
    name: "ВЕРТИКАЛЬ (АСКОН)",
    kind: "САПР ТП",
    modes: {
      json: "adapter",
      csv: "adapter",
    },
    note: "Нет прямого импорта нашего JSON/CSV в публичной документации.",
    sourceUrl:
      "https://ascon.ru/source/info_materials/2022/ВЕРТИКАЛЬ/ВЕРТИКАЛЬ_22_Новые_возможности.pdf",
  },
  {
    id: "tflex",
    name: "T-FLEX DOCs / T-FLEX Технология",
    kind: "PLM / САПР ТП",
    modes: {
      json: "adapter",
      csv: "adapter",
    },
    note: "Загрузка из Excel как вторичный путь; наш формат не совпадает без адаптера.",
    sourceUrl: "https://tflex.ru/products/docs/features/",
  },
];

export function importModeLabel(mode: ImportMode): string {
  switch (mode) {
    case "direct":
      return "читает напрямую";
    case "adapter":
      return "нужен адаптер";
    case "not_applicable":
      return "не применимо";
    default: {
      const _exhaustive: never = mode;
      return _exhaustive;
    }
  }
}