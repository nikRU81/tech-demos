import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import { CREATE_AUDIT_TABLE, CREATE_EDITED_TABLE, CREATE_JOURNAL_TABLE } from './schema'
import { buildInsertStatements } from './seed'

export type SqlJsDatabase = Database

let sqlPromise: Promise<SqlJsStatic> | null = null

export type WasmLocator = (file: string) => string

export function initSqlEngine(locateFile: WasmLocator): Promise<SqlJsStatic> {
  sqlPromise ??= initSqlJs({ locateFile })
  return sqlPromise
}

export function createFreshDatabase(SQL: SqlJsStatic): Database {
  const db = new SQL.Database()
  db.run(CREATE_JOURNAL_TABLE)
  db.run(CREATE_AUDIT_TABLE)
  db.run(CREATE_EDITED_TABLE)
  for (const stmt of buildInsertStatements()) {
    db.run(stmt.sql, stmt.params)
  }
  return db
}

export function loadDatabaseFromBytes(SQL: SqlJsStatic, data: Uint8Array): Database {
  return new SQL.Database(data)
}

export function exportDatabaseBytes(db: Database): Uint8Array {
  return db.export()
}

export function isValidSqlForConsole(sql: string): boolean {
  const trimmed = sql.trim()
  if (!trimmed) return false
  const upper = trimmed.toUpperCase()
  if (upper.startsWith('SELECT')) return true
  if (upper.startsWith('UPDATE')) return true
  if (upper.startsWith('DELETE')) return true
  return false
}