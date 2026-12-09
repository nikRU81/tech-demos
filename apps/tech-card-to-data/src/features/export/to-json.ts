import { hasValidationErrors, validate } from "@/features/techcard/validate";
import type { TechCardExtraction, ValidationFlag } from "@/features/techcard/types";

export type ExportPayload = {
  cardId: string;
  documentTitle: string;
  part: TechCardExtraction["part"];
  declaredTotalTimeMin: TechCardExtraction["declaredTotalTimeMin"];
  operations: TechCardExtraction["operations"];
  validation: {
    flags: ValidationFlag[];
    errorCount: number;
    warningCount: number;
  };
  needsReview: string[];
  status: "ok" | "needs_review";
};

function collectNeedsReview(flags: ValidationFlag[]): string[] {
  const paths = new Set<string>();
  for (const f of flags) {
    if (f.fieldPath) paths.add(f.fieldPath);
  }
  return [...paths].sort();
}

export function toTechCardJson(card: TechCardExtraction): string {
  const flags = validate(card);
  const needsReview = collectNeedsReview(flags);
  const payload: ExportPayload = {
    cardId: card.cardId,
    documentTitle: card.documentTitle,
    part: card.part,
    declaredTotalTimeMin: card.declaredTotalTimeMin,
    operations: card.operations,
    validation: {
      flags,
      errorCount: flags.filter((f) => f.severity === "error").length,
      warningCount: flags.filter((f) => f.severity === "warning").length,
    },
    needsReview,
    status: hasValidationErrors(flags) || needsReview.length > 0 ? "needs_review" : "ok",
  };
  return `${JSON.stringify(payload, null, 2)}\n`;
}