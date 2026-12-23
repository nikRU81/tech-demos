import { ENTITIES, PERIODS, PL_LINE_LABELS, periodById } from "./catalog";
import type {
  BreakCode,
  ConsolidationPack,
  EntityId,
  EntityPl,
  IntercompanyCell,
  JournalEntry,
  PeriodId,
  PlLineKey,
  PlRow,
} from "./types";
import { ENTITY_IDS } from "./types";

const ANNUAL_PL: Record<EntityId, Omit<EntityPl, "gross" | "ebitda" | "operating">> = {
  sfera: { revenue: 4120, cogs: 2890, sga: 380, net: 312 },
  service: { revenue: 1280, cogs: 720, sga: 290, net: 98 },
  trade: { revenue: 3560, cogs: 2980, sga: 340, net: 76 },
  holding: { revenue: 420, cogs: 80, sga: 180, net: 68 },
};

type FlowTemplate = {
  sellerId: EntityId;
  buyerId: EntityId;
  annualSeller: number;
  annualBuyer: number;
  breakCode: BreakCode;
  breakReason: string | null;
  periodOverrides?: Partial<
    Record<Exclude<PeriodId, "FY-2026">, { seller: number; buyer: number }>
  >;
};

const FLOW_TEMPLATES: FlowTemplate[] = [
  {
    sellerId: "sfera",
    buyerId: "trade",
    annualSeller: 890,
    annualBuyer: 890,
    breakCode: "transit",
    breakReason:
      "Товары в пути: отгрузка учтена у продавца, поступление у покупателя — в следующем периоде",
    periodOverrides: {
      "Q1-2026": { seller: 218.5, buyer: 212.0 },
      "Q3-2026": { seller: 231.0, buyer: 225.4 },
    },
  },
  {
    sellerId: "sfera",
    buyerId: "service",
    annualSeller: 156,
    annualBuyer: 156,
    breakCode: null,
    breakReason: null,
  },
  {
    sellerId: "service",
    buyerId: "sfera",
    annualSeller: 124,
    annualBuyer: 124,
    breakCode: null,
    breakReason: null,
  },
  {
    sellerId: "trade",
    buyerId: "service",
    annualSeller: 78,
    annualBuyer: 78,
    breakCode: "cutoff",
    breakReason:
      "Разница отсечки периода: документ датирован последним днём квартала у одной стороны",
    periodOverrides: {
      "Q2-2026": { seller: 20.1, buyer: 21.3 },
      "Q4-2026": { seller: 19.2, buyer: 20.6 },
    },
  },
  {
    sellerId: "holding",
    buyerId: "sfera",
    annualSeller: 42,
    annualBuyer: 42,
    breakCode: null,
    breakReason: null,
  },
  {
    sellerId: "holding",
    buyerId: "trade",
    annualSeller: 38,
    annualBuyer: 38,
    breakCode: null,
    breakReason: null,
  },
  {
    sellerId: "trade",
    buyerId: "sfera",
    annualSeller: 210,
    annualBuyer: 210,
    breakCode: null,
    breakReason: null,
  },
  {
    sellerId: "service",
    buyerId: "holding",
    annualSeller: 48,
    annualBuyer: 48,
    breakCode: "mgmt_fee",
    breakReason: "Управленческое вознаграждение начислено дочерним обществом, в УК проводка отсутствует",
    periodOverrides: {
      "Q1-2026": { seller: 12.5, buyer: 0 },
      "Q2-2026": { seller: 11.8, buyer: 0 },
      "Q3-2026": { seller: 11.8, buyer: 0 },
      "Q4-2026": { seller: 11.9, buyer: 0 },
    },
  },
];

function derivePl(raw: (typeof ANNUAL_PL)[EntityId], scale: number): EntityPl {
  const revenue = raw.revenue * scale;
  const cogs = raw.cogs * scale;
  const sga = raw.sga * scale;
  const gross = revenue - cogs;
  const depreciation = revenue * 0.028;
  const ebitda = gross - sga;
  const operating = ebitda - depreciation;
  const net = raw.net * scale;
  return { revenue, cogs, gross, sga, ebitda, operating, net };
}

function scaleFlow(
  template: FlowTemplate,
  periodId: PeriodId,
  weight: number,
): { seller: number; buyer: number; breakCode: BreakCode; breakReason: string | null } {
  if (periodId !== "FY-2026" && template.periodOverrides?.[periodId]) {
    const o = template.periodOverrides[periodId]!;
    return {
      seller: o.seller,
      buyer: o.buyer,
      breakCode: template.breakCode,
      breakReason: template.breakReason,
    };
  }
  if (periodId === "FY-2026") {
    let seller = 0;
    let buyer = 0;
    for (const q of PERIODS) {
      if (q.id === "FY-2026") continue;
      const slice = scaleFlow(template, q.id, q.weight);
      seller += slice.seller;
      buyer += slice.buyer;
    }
    const matched = Math.abs(seller - buyer) < 0.05;
    return {
      seller,
      buyer,
      breakCode: matched ? null : template.breakCode,
      breakReason: matched ? null : template.breakReason,
    };
  }
  return {
    seller: template.annualSeller * weight,
    buyer: template.annualBuyer * weight,
    breakCode: null,
    breakReason: null,
  };
}

function intercompanyElimination(periodId: PeriodId, weight: number): number {
  let elim = 0;
  for (const t of FLOW_TEMPLATES) {
    const { seller } = scaleFlow(t, periodId, weight);
    elim += seller;
  }
  return elim;
}

function buildMatrix(periodId: PeriodId, weight: number): IntercompanyCell[][] {
  const matrix: IntercompanyCell[][] = [];
  for (const sellerId of ENTITY_IDS) {
    const row: IntercompanyCell[] = [];
    for (const buyerId of ENTITY_IDS) {
      if (sellerId === buyerId) {
        row.push({
          sellerId,
          buyerId,
          sellerAmount: 0,
          buyerAmount: 0,
          matched: true,
          delta: 0,
          breakCode: null,
          breakReason: null,
        });
        continue;
      }
      const flow = FLOW_TEMPLATES.find(
        (f) => f.sellerId === sellerId && f.buyerId === buyerId,
      );
      if (!flow) {
        row.push({
          sellerId,
          buyerId,
          sellerAmount: 0,
          buyerAmount: 0,
          matched: true,
          delta: 0,
          breakCode: null,
          breakReason: null,
        });
        continue;
      }
      const amounts = scaleFlow(flow, periodId, weight);
      const delta = amounts.seller - amounts.buyer;
      const matched = Math.abs(delta) < 0.05;
      row.push({
        sellerId,
        buyerId,
        sellerAmount: amounts.seller,
        buyerAmount: amounts.buyer,
        matched,
        delta,
        breakCode: matched ? null : amounts.breakCode,
        breakReason: matched ? null : amounts.breakReason,
      });
    }
    matrix.push(row);
  }
  return matrix;
}

function buildJournal(periodId: PeriodId, weight: number): JournalEntry[] {
  const entries: JournalEntry[] = [];
  let id = 1;
  const quarter = periodId.startsWith("Q") ? periodId.slice(1, 2) : "4";
  const baseMonth = periodId === "FY-2026" ? 12 : Number(quarter) * 3;

  for (const flow of FLOW_TEMPLATES) {
    const amounts = scaleFlow(flow, periodId, weight);
    if (amounts.seller < 0.01 && amounts.buyer < 0.01) continue;

    const day = flow.breakCode === "cutoff" ? 31 : 15;
    const entryDate = `2026-${String(baseMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    entries.push({
      id: id++,
      periodId,
      entryDate,
      entityId: flow.sellerId,
      counterpartyId: flow.buyerId,
      account: "90.01",
      debitMln: 0,
      creditMln: amounts.seller,
      description: `Реализация группе: ${ENTITIES.find((e) => e.id === flow.buyerId)?.shortName}`,
      breakCode: amounts.breakCode,
    });
    entries.push({
      id: id++,
      periodId,
      entryDate,
      entityId: flow.sellerId,
      counterpartyId: flow.buyerId,
      account: "62.01",
      debitMln: amounts.seller,
      creditMln: 0,
      description: "Дебиторская задолженность группы",
      breakCode: amounts.breakCode,
    });
    if (amounts.buyer > 0.01) {
      entries.push({
        id: id++,
        periodId,
        entryDate,
        entityId: flow.buyerId,
        counterpartyId: flow.sellerId,
        account: "41.01",
        debitMln: amounts.buyer,
        creditMln: 0,
        description: `Поступление от группы: ${ENTITIES.find((e) => e.id === flow.sellerId)?.shortName}`,
        breakCode: amounts.breakCode,
      });
      entries.push({
        id: id++,
        periodId,
        entryDate,
        entityId: flow.buyerId,
        counterpartyId: flow.sellerId,
        account: "60.01",
        debitMln: 0,
        creditMln: amounts.buyer,
        description: "Кредиторская задолженность группы",
        breakCode: amounts.breakCode,
      });
    }
  }
  return entries;
}

const ELIM_LINE_SHARE: Record<PlLineKey, number> = {
  revenue: 1,
  cogs: 0.72,
  gross: 0.28,
  sga: 0.08,
  ebitda: 0.2,
  operating: 0.2,
  net: 0.18,
};

function buildPlRows(weight: number, elimination: number): PlRow[] {
  const entityPl: Record<EntityId, EntityPl> = {} as Record<EntityId, EntityPl>;
  for (const id of ENTITY_IDS) {
    entityPl[id] = derivePl(ANNUAL_PL[id], weight);
  }

  const lineKeys: PlLineKey[] = [
    "revenue",
    "cogs",
    "gross",
    "sga",
    "ebitda",
    "operating",
    "net",
  ];

  const rows = lineKeys.map((key) => {
    const byEntity = {} as Record<EntityId, number>;
    let sumBefore = 0;
    for (const id of ENTITY_IDS) {
      byEntity[id] = entityPl[id][key];
      sumBefore += entityPl[id][key];
    }
    const elim = elimination * ELIM_LINE_SHARE[key];
    const consolidated = sumBefore - elim;
    return {
      key,
      label: PL_LINE_LABELS[key] ?? key,
      byEntity,
      sumBeforeElim: sumBefore,
      elimination: elim,
      consolidated,
      marginPct: undefined as number | undefined,
    };
  });

  const consolidatedRevenue =
    rows.find((r) => r.key === "revenue")?.consolidated ?? 1;
  for (const row of rows) {
    if (row.key === "revenue") continue;
    row.marginPct =
      consolidatedRevenue > 0 ? (row.consolidated / consolidatedRevenue) * 100 : undefined;
  }

  return rows;
}

export function buildConsolidation(periodId: PeriodId): ConsolidationPack {
  const period = periodById(periodId);
  const weight = period.weight;
  const elimination = intercompanyElimination(periodId, weight);
  const matrix = buildMatrix(periodId, weight);
  const journal = buildJournal(periodId, weight);
  const plRows = buildPlRows(weight, elimination);

  let pairs = 0;
  let matchedPairs = 0;
  let openBreaks = 0;
  for (const row of matrix) {
    for (const cell of row) {
      if (cell.sellerId === cell.buyerId) continue;
      if (cell.sellerAmount < 0.01 && cell.buyerAmount < 0.01) continue;
      pairs += 1;
      if (cell.matched) matchedPairs += 1;
      else openBreaks += 1;
    }
  }

  const revenueRow = plRows.find((r) => r.key === "revenue")!;
  const ebitdaRow = plRows.find((r) => r.key === "ebitda")!;
  const netRow = plRows.find((r) => r.key === "net")!;

  return {
    period,
    entities: ENTITIES,
    plRows,
    matrix,
    journal,
    kpis: {
      consolidatedRevenue: revenueRow.consolidated,
      consolidatedEbitda: ebitdaRow.consolidated,
      consolidatedNet: netRow.consolidated,
      vgoMatchedPct: pairs > 0 ? (matchedPairs / pairs) * 100 : 100,
      openBreaks,
    },
  };
}