import type { TechCardExtraction } from "@/features/techcard/types";

export type PartType = "flange" | "bushing" | "shaft" | "cover";

export type MaterialGroup =
  | "carbon_steel"
  | "alloy_steel"
  | "stainless"
  | "cast_iron"
  | "nonferrous";

export type PartFeatures = {
  outerDiameterMm: number | null;
  innerDiameterMm: number | null;
  lengthMm: number | null;
  massKg: number | null;
  material: string;
  materialGroup: MaterialGroup;
  tolerance: string | null;
};

export type FundPart = {
  fundId: string;
  partType: PartType;
  designation: string;
  archiveYear: number;
  features: PartFeatures;
  card: TechCardExtraction;
};

export type TechnologistQuery = {
  rawText: string;
  partType: PartType | null;
  designation: string | null;
  material: string | null;
  materialGroup: MaterialGroup | null;
  outerDiameterMm: number | null;
  innerDiameterMm: number | null;
  lengthMm: number | null;
  massKg: number | null;
  tolerance: string | null;
};

export type AnalogMatch = {
  part: FundPart;
  score: number;
  scoreBreakdown: { dim: number; material: number; mass: number };
};

export type DifferenceRelation =
  | "same"
  | "larger"
  | "smaller"
  | "different"
  | "unknown";

export type AttributeDifference = {
  attribute: string;
  label: string;
  queryValue: string | null;
  analogValue: string | null;
  relation: DifferenceRelation;
  deltaText: string;
};

export type ValueStatus = "as_analog" | "adjusted" | "needs_input";

export type DraftValue<T> = {
  value: T | null;
  status: ValueStatus;
  rule: string | null;
  sourceOpNo: string;
};

export type DraftOperation = {
  opNo: string;
  name: DraftValue<string>;
  equipment: DraftValue<string | null>;
  tooling: DraftValue<string>[];
  setupTimeMin: DraftValue<number | null>;
  pieceTimeMin: DraftValue<number | null>;
  cuttingModesStatus: ValueStatus;
};

export type DraftRoute = {
  baseFundId: string;
  baseDesignation: string;
  baseSimilarity: number;
  operations: DraftOperation[];
  needsInput: string[];
};

export type AgentFacts = {
  query: TechnologistQuery;
  analogs: AnalogMatch[];
  differencesByFundId: Record<string, AttributeDifference[]>;
  draft: DraftRoute;
  fundSize: number;
};