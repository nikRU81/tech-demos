export const CREATE_JOURNAL_TABLE = `
CREATE TABLE IF NOT EXISTS journal_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_date TEXT NOT NULL,
  document_no TEXT NOT NULL,
  entity TEXT NOT NULL,
  account_debit TEXT NOT NULL,
  account_credit TEXT NOT NULL,
  amount_debit REAL NOT NULL,
  amount_credit REAL NOT NULL,
  cost_center TEXT NOT NULL DEFAULT '',
  analytics TEXT NOT NULL DEFAULT '',
  counterparty TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT ''
);
`

export const CREATE_AUDIT_TABLE = `
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL
);
`

export const CREATE_EDITED_TABLE = `
CREATE TABLE IF NOT EXISTS edited_entries (
  entry_id INTEGER PRIMARY KEY
);
`