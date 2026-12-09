import type { TechCardExtraction } from "@/features/techcard/types";
import okFlange005 from "./ok-flange-005.json";
import okFlange010 from "./ok-flange-010.json";
import okVtulka015 from "./ok-vtulka-015.json";

const BY_ID: Record<string, TechCardExtraction> = {
  "ok-flange-005": okFlange005 as TechCardExtraction,
  "ok-flange-010": okFlange010 as TechCardExtraction,
  "ok-vtulka-015": okVtulka015 as TechCardExtraction,
};

export function getBundledExtraction(cardId: string): TechCardExtraction | null {
  return BY_ID[cardId] ?? null;
}

export function allBundledExtractions(): TechCardExtraction[] {
  return Object.values(BY_ID);
}