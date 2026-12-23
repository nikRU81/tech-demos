export const ENTITY_IDS = ["sfera", "service", "trade", "holding"] as const;
export type EntityId = (typeof ENTITY_IDS)[number];

export type PeriodId = "Q1-2026" | "Q2-2026" | "Q3-2026" | "Q4-2026" | "FY-2026";

export type PlLineKey =
  | "revenue"
  | "cogs"
  | "gross"
  | "sga"
  | "ebitda"
  | "operating"
  | "net";

export type BreakCode = "transit" | "mgmt_fee" | "cutoff" | null;

export type EntityMeta = {
  id: EntityId;
  shortName: string;
  legalName: string;
  segment: string;
};

export type PeriodMeta = {
  id: PeriodId;
  label: string;
  weight: number;
};

export type EntityPl = Record<PlLineKey, number>;

export type PlRow = {
  key: PlLineKey;
  label: string;
  marginOf?: PlLineKey;
  byEntity: Record<EntityId, number>;
  sumBeforeElim: number;
  elimination: number;
  consolidated: number;
  marginPct?: number;
};

export type IntercompanyCell = {
  sellerId: EntityId;
  buyerId: EntityId;
  sellerAmount: number;
  buyerAmount: number;
  matched: boolean;
  delta: number;
  breakCode: BreakCode;
  breakReason: string | null;
};

export type JournalEntry = {
  id: number;
  periodId: PeriodId;
  entryDate: string;
  entityId: EntityId;
  counterpartyId: EntityId | null;
  account: string;
  debitMln: number;
  creditMln: number;
  description: string;
  breakCode: BreakCode;
};

export type ConsolidationPack = {
  period: PeriodMeta;
  entities: EntityMeta[];
  plRows: PlRow[];
  matrix: IntercompanyCell[][];
  journal: JournalEntry[];
  kpis: {
    consolidatedRevenue: number;
    consolidatedEbitda: number;
    consolidatedNet: number;
    vgoMatchedPct: number;
    openBreaks: number;
  };
};