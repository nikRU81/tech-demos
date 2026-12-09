export type ExportFormat = "json" | "b2mml" | "csv";

export type ImportMode =
  | "direct"
  | "standard_import"
  | "adapter"
  | "not_applicable";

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
      b2mml: "adapter",
      csv: "direct",
    },
    note: "CSV открывается как таблица; JSON и XML как текст.",
    sourceUrl:
      "https://support.microsoft.com/en-us/office/import-or-export-text-txt-or-csv-files-5250ac4c-663c-47ce-937b-339e391393ba",
  },
  {
    id: "1c-erp",
    name: "1С:ERP",
    kind: "ERP",
    modes: {
      json: "adapter",
      b2mml: "adapter",
      csv: "standard_import",
    },
    note: "Загрузка через табличный документ и сопоставление колонок.",
    sourceUrl:
      "https://www.koderline.ru/expert/narabotki/article-zagruzka-iz-comma-separated-values-csv-v-konfiguratsiyu-sistemy-1s-predpriyatie/",
  },
  {
    id: "1c-vertical-xml",
    name: "1С:ERP (через XML техпроцесса ВЕРТИКАЛЬ)",
    kind: "ERP ← CAPP",
    modes: {
      json: "not_applicable",
      b2mml: "adapter",
      csv: "not_applicable",
    },
    note: "Обмен через проприетарный XML ВЕРТИКАЛЬ, не B2MML.",
    sourceUrl: "https://infostart.ru/1c/tools/1068895/",
  },
  {
    id: "vertical",
    name: "ВЕРТИКАЛЬ (АСКОН)",
    kind: "САПР ТП",
    modes: {
      json: "adapter",
      b2mml: "adapter",
      csv: "adapter",
    },
    note: "Нет прямого импорта B2MML в публичной документации.",
    sourceUrl:
      "https://ascon.ru/source/info_materials/2022/ВЕРТИКАЛЬ/ВЕРТИКАЛЬ_22_Новые_возможности.pdf",
  },
  {
    id: "locman-plm",
    name: "ЛОЦМАН:PLM",
    kind: "PLM",
    modes: {
      json: "adapter",
      b2mml: "adapter",
      csv: "adapter",
    },
    note: "Импорт в формате ЛОЦМАН XML из ODBC и др.",
    sourceUrl:
      "https://ascon.ru/source/info_materials/2020/ЛОЦМАН%20PLM%20Импорт/ЛОЦМАН_PLM%20Импорт.%20Функциональное%20описание.pdf",
  },
  {
    id: "tflex",
    name: "T-FLEX DOCs / T-FLEX Технология",
    kind: "PLM / САПР ТП",
    modes: {
      json: "adapter",
      b2mml: "adapter",
      csv: "standard_import",
    },
    note: "XML для ERP и загрузка из Excel как вторичный путь.",
    sourceUrl: "https://tflex.ru/products/docs/features/",
  },
  {
    id: "sap-s4",
    name: "SAP S/4HANA (Routing)",
    kind: "ERP / PP",
    modes: {
      json: "adapter",
      b2mml: "adapter",
      csv: "adapter",
    },
    note: "Migration Cockpit ожидает шаблон Routing, не наш CSV.",
    sourceUrl:
      "https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/29193bf0ebdd4583930b2176cb993268/3b07414692aa4baa9c61347b4e2195a0.html",
  },
  {
    id: "sap-mii",
    name: "SAP MII",
    kind: "интеграция MES",
    modes: {
      json: "adapter",
      b2mml: "adapter",
      csv: "adapter",
    },
    note: "B2MML — reference schema для маппинга в транзакциях.",
    sourceUrl:
      "https://help.sap.com/docs/SAP_MANUFACTURING_INTEGRATION_AND_INTELLIGENCE/d70c3ac3566b41dd896cd7cecc94e14a/4cc8e1068e9b60c5e10000000a15822d.html",
  },
];

export function modeBadgeLabel(mode: ImportMode): string {
  switch (mode) {
    case "direct":
      return "читает напрямую";
    case "standard_import":
      return "через стандартный импорт CSV/XML/JSON";
    case "adapter":
      return "нужен адаптер";
    case "not_applicable":
      return "—";
    default: {
      const _exhaustive: never = mode;
      return _exhaustive;
    }
  }
}