import { normalizeSearchText } from "./normalize";
import type { TechCardExtraction } from "@/features/techcard/types";

export type SearchFieldKind = "tool" | "equipment" | "material";

export type SearchIndexRow = {
  cardId: string;
  partDesignation: string;
  opNo: string;
  operationName: string;
  fieldKind: SearchFieldKind;
  fieldValue: string;
};

export function buildSearchIndex(cards: TechCardExtraction[]): SearchIndexRow[] {
  const rows: SearchIndexRow[] = [];
  for (const card of cards) {
    const designation = card.part.designation.value;
    for (const op of card.operations) {
      if (op.equipment) {
        rows.push({
          cardId: card.cardId,
          partDesignation: designation,
          opNo: op.opNo,
          operationName: op.name.value,
          fieldKind: "equipment",
          fieldValue: op.equipment.value,
        });
      }
      for (const t of op.tooling) {
        rows.push({
          cardId: card.cardId,
          partDesignation: designation,
          opNo: op.opNo,
          operationName: op.name.value,
          fieldKind: "tool",
          fieldValue: t.value,
        });
      }
      for (const m of op.materials) {
        rows.push({
          cardId: card.cardId,
          partDesignation: designation,
          opNo: op.opNo,
          operationName: op.name.value,
          fieldKind: "material",
          fieldValue: m.name.value,
        });
      }
    }
  }
  return rows;
}

export type SearchKindFilter = "all" | SearchFieldKind;

export function searchProcessIndex(
  index: SearchIndexRow[],
  query: string,
  kind: SearchKindFilter,
): SearchIndexRow[] {
  const q = normalizeSearchText(query);
  if (!q) return [];

  const seen = new Set<string>();
  const results: SearchIndexRow[] = [];

  for (const row of index) {
    if (kind !== "all" && row.fieldKind !== kind) continue;
    if (!normalizeSearchText(row.fieldValue).includes(q)) continue;
    const key = `${row.cardId}|${row.opNo}|${row.fieldKind}|${row.fieldValue}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(row);
  }

  return results;
}