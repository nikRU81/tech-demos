import initSqlJs, { type Database } from "sql.js";
import { ENTITIES, PERIODS } from "./catalog";
import { buildConsolidation } from "./seed";
import type { ConsolidationPack, EntityId, PeriodId } from "./types";
import { ENTITY_IDS } from "./types";

let sqlPromise: ReturnType<typeof initSqlJs> | null = null;

async function getSql() {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: () => `${import.meta.env.BASE_URL}sql-wasm.wasm`,
    });
  }
  return sqlPromise;
}

function execPack(db: Database, pack: ConsolidationPack) {
  const period = pack.period.id;
  db.run(`DELETE FROM journal_entries WHERE period_id = ?`, [period]);
  db.run(`DELETE FROM intercompany_turnover WHERE period_id = ?`, [period]);
  db.run(`DELETE FROM pl_lines WHERE period_id = ?`, [period]);
  db.run(`DELETE FROM vgo_breaks WHERE period_id = ?`, [period]);

  for (const row of pack.plRows) {
    for (const entityId of ENTITY_IDS) {
      db.run(
        `INSERT INTO pl_lines (period_id, entity_id, line_key, line_label, amount_mln)
         VALUES (?, ?, ?, ?, ?)`,
        [period, entityId, row.key, row.label, row.byEntity[entityId]],
      );
    }
  }

  for (const row of pack.matrix) {
    for (const cell of row) {
      if (cell.sellerId === cell.buyerId) continue;
      if (cell.sellerAmount < 0.01 && cell.buyerAmount < 0.01) continue;
      db.run(
        `INSERT INTO intercompany_turnover (
          period_id, seller_id, buyer_id, seller_amount_mln, buyer_amount_mln,
          delta_mln, matched, break_code, break_reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          period,
          cell.sellerId,
          cell.buyerId,
          cell.sellerAmount,
          cell.buyerAmount,
          cell.delta,
          cell.matched ? 1 : 0,
          cell.breakCode,
          cell.breakReason,
        ],
      );
      if (!cell.matched) {
        db.run(
          `INSERT INTO vgo_breaks (
            period_id, seller_id, buyer_id, seller_amount_mln, buyer_amount_mln,
            delta_mln, break_code, explanation
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            period,
            cell.sellerId,
            cell.buyerId,
            cell.sellerAmount,
            cell.buyerAmount,
            cell.delta,
            cell.breakCode,
            cell.breakReason,
          ],
        );
      }
    }
  }

  for (const entry of pack.journal) {
    db.run(
      `INSERT INTO journal_entries (
        period_id, entry_date, entity_id, counterparty_id, account,
        debit_mln, credit_mln, description, break_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.periodId,
        entry.entryDate,
        entry.entityId,
        entry.counterpartyId,
        entry.account,
        entry.debitMln,
        entry.creditMln,
        entry.description,
        entry.breakCode,
      ],
    );
  }
}

function createSchema(db: Database) {
  db.run(`
    CREATE TABLE IF NOT EXISTS legal_entities (
      id TEXT PRIMARY KEY,
      short_name TEXT NOT NULL,
      legal_name TEXT NOT NULL,
      segment TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS periods (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      weight REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pl_lines (
      period_id TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      line_key TEXT NOT NULL,
      line_label TEXT NOT NULL,
      amount_mln REAL NOT NULL,
      PRIMARY KEY (period_id, entity_id, line_key)
    );
    CREATE TABLE IF NOT EXISTS intercompany_turnover (
      period_id TEXT NOT NULL,
      seller_id TEXT NOT NULL,
      buyer_id TEXT NOT NULL,
      seller_amount_mln REAL NOT NULL,
      buyer_amount_mln REAL NOT NULL,
      delta_mln REAL NOT NULL,
      matched INTEGER NOT NULL,
      break_code TEXT,
      break_reason TEXT
    );
    CREATE TABLE IF NOT EXISTS vgo_breaks (
      period_id TEXT NOT NULL,
      seller_id TEXT NOT NULL,
      buyer_id TEXT NOT NULL,
      seller_amount_mln REAL NOT NULL,
      buyer_amount_mln REAL NOT NULL,
      delta_mln REAL NOT NULL,
      break_code TEXT,
      explanation TEXT
    );
    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_id TEXT NOT NULL,
      entry_date TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      counterparty_id TEXT,
      account TEXT NOT NULL,
      debit_mln REAL NOT NULL,
      credit_mln REAL NOT NULL,
      description TEXT NOT NULL,
      break_code TEXT
    );
  `);

  for (const entity of ENTITIES) {
    db.run(
      `INSERT OR IGNORE INTO legal_entities (id, short_name, legal_name, segment)
       VALUES (?, ?, ?, ?)`,
      [entity.id, entity.shortName, entity.legalName, entity.segment],
    );
  }
  for (const p of PERIODS) {
    db.run(`INSERT OR IGNORE INTO periods (id, label, weight) VALUES (?, ?, ?)`, [
      p.id,
      p.label,
      p.weight,
    ]);
  }
}

const periodIds: PeriodId[] = ["Q1-2026", "Q2-2026", "Q3-2026", "Q4-2026", "FY-2026"];

export async function buildConsolidationDatabase(): Promise<Uint8Array> {
  const SQL = await getSql();
  const db = new SQL.Database();
  createSchema(db);
  for (const periodId of periodIds) {
    execPack(db, buildConsolidation(periodId));
  }
  const bytes = db.export();
  db.close();
  return bytes;
}

export function entityLabel(id: EntityId): string {
  return ENTITIES.find((e) => e.id === id)?.shortName ?? id;
}

export function eliminationCsv(pack: ConsolidationPack): string {
  const header =
    "period_id;line_key;line_label;sum_before_elim_mln;elimination_mln;consolidated_mln;margin_pct";
  const lines = pack.plRows.map(
    (r) =>
      `${pack.period.id};${r.key};${r.label};${r.sumBeforeElim};${r.elimination};${r.consolidated};${r.marginPct ?? ""}`,
  );
  return [header, ...lines].join("\n");
}

export function plCsv(pack: ConsolidationPack): string {
  const entityHeaders = ENTITY_IDS.map((id) => entityLabel(id)).join(";");
  const header = `line_label;${entityHeaders};sum_before_elim_mln;elimination_mln;consolidated_mln;margin_pct`;
  const lines = pack.plRows.map((r) => {
    const entityCols = ENTITY_IDS.map((id) => r.byEntity[id]).join(";");
    return `${r.label};${entityCols};${r.sumBeforeElim};${r.elimination};${r.consolidated};${r.marginPct ?? ""}`;
  });
  return [header, ...lines].join("\n");
}

export type SqlPresetId = "breaks" | "pair" | "trial" | "cutoff";

export function presetSql(
  preset: SqlPresetId,
  periodId: PeriodId,
  sellerId?: EntityId,
  buyerId?: EntityId,
): string {
  switch (preset) {
    case "breaks":
      return `SELECT period_id, seller_id, buyer_id, seller_amount_mln, buyer_amount_mln,
        delta_mln, break_code, explanation
FROM vgo_breaks
WHERE period_id = '${periodId}'
ORDER BY abs(delta_mln) DESC`;
    case "pair":
      return `SELECT j.entry_date, j.entity_id, j.counterparty_id, j.account,
        j.debit_mln, j.credit_mln, j.description, j.break_code
FROM journal_entries j
WHERE j.period_id = '${periodId}'
  AND (
    (j.entity_id = '${sellerId}' AND j.counterparty_id = '${buyerId}')
    OR (j.entity_id = '${buyerId}' AND j.counterparty_id = '${sellerId}')
  )
ORDER BY j.entry_date, j.id`;
    case "trial":
      return `SELECT j.account,
  SUM(j.debit_mln) AS debit_mln,
  SUM(j.credit_mln) AS credit_mln,
  SUM(j.debit_mln) - SUM(j.credit_mln) AS turnover_mln
FROM journal_entries j
WHERE j.period_id = '${periodId}'
GROUP BY j.account
ORDER BY j.account`;
    case "cutoff":
      return `SELECT period_id, seller_id, buyer_id, seller_amount_mln, buyer_amount_mln,
        delta_mln, break_code, break_reason
FROM intercompany_turnover
WHERE period_id = '${periodId}'
  AND matched = 0
ORDER BY break_code, seller_id`;
    default: {
      const _exhaustive: never = preset;
      return _exhaustive;
    }
  }
}

export function breakDrillSql(
  periodId: PeriodId,
  sellerId: EntityId,
  buyerId: EntityId,
): string {
  return `SELECT
  t.period_id,
  t.seller_id,
  t.buyer_id,
  t.seller_amount_mln,
  t.buyer_amount_mln,
  t.delta_mln,
  t.break_code,
  t.break_reason,
  j.entry_date,
  j.entity_id,
  j.account,
  j.debit_mln,
  j.credit_mln,
  j.description
FROM intercompany_turnover t
LEFT JOIN journal_entries j
  ON j.period_id = t.period_id
 AND (
   (j.entity_id = t.seller_id AND j.counterparty_id = t.buyer_id)
   OR (j.entity_id = t.buyer_id AND j.counterparty_id = t.seller_id)
 )
WHERE t.period_id = '${periodId}'
  AND t.seller_id = '${sellerId}'
  AND t.buyer_id = '${buyerId}'
  AND t.matched = 0
ORDER BY j.entry_date, j.id`;
}