import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createFreshDatabase,
  exportDatabaseBytes,
  initSqlEngine,
  loadDatabaseFromBytes,
} from './sqlite'

const here = dirname(fileURLToPath(import.meta.url))

export async function openTestDatabase() {
  const SQL = await initSqlEngine((file) =>
    join(here, '../../node_modules/sql.js/dist', file),
  )
  const db = createFreshDatabase(SQL)
  return { SQL, db }
}

export async function roundTripExport(db: import('./sqlite').SqlJsDatabase, SQL: import('sql.js').SqlJsStatic) {
  const bytes = exportDatabaseBytes(db)
  const reloaded = loadDatabaseFromBytes(SQL, bytes)
  return { bytes, reloaded }
}