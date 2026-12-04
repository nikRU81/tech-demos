export type BundledQuoteMeta = {
  id: string;
  supplierName: string;
  label: string;
  scanPath: string;
  expectedVerdict: "take" | "clarify" | "reject";
};

export const BUNDLED_QUOTES: BundledQuoteMeta[] = [
  {
    id: "kp-sever",
    supplierName: 'ООО «СеверТрубСнаб»',
    label: "КП № СТС-148/26 от 18.02.2026",
    scanPath: "/quotes/kp-sever.png",
    expectedVerdict: "take",
  },
  {
    id: "kp-volga",
    supplierName: 'ООО «ВолгаМонтажСервис»',
    label: "КП № ВМС-902/26 от 19.02.2026",
    scanPath: "/quotes/kp-volga.png",
    expectedVerdict: "clarify",
  },
  {
    id: "kp-ural",
    supplierName: 'ООО «УралСтройКомплект»',
    label: "КП № УСК-441/26 от 20.02.2026",
    scanPath: "/quotes/kp-ural.png",
    expectedVerdict: "reject",
  },
];