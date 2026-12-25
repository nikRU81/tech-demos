import * as duckdb from '@duckdb/duckdb-wasm'
import ehWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url'
import ehWasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url'
import mvpWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url'
import mvpWasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url'
import type { SqlRow } from './parse'
import { prepareDatabase, serializeClient, type SqlClient } from './query'

export const WASM_SIZES = {
  eh: 34_242_586,
  mvp: 39_362_651,
} as const

export type BrowserEngine = SqlClient & {
  wasmBytes: number
  bundleName: 'eh' | 'mvp'
}

function tableToRows(table: { toArray: () => Array<{ toJSON: () => SqlRow }> }): SqlRow[] {
  return table.toArray().map((row) => row.toJSON())
}

let enginePromise: Promise<BrowserEngine> | null = null

async function instantiateEngine(): Promise<BrowserEngine> {
  const bundles: duckdb.DuckDBBundles = {
    mvp: { mainModule: mvpWasm, mainWorker: mvpWorker },
    eh: { mainModule: ehWasm, mainWorker: ehWorker },
  }
  const bundle = await duckdb.selectBundle(bundles)
  if (!bundle.mainWorker) {
    throw new Error('Не найден локальный worker DuckDB')
  }
  const worker = new Worker(bundle.mainWorker)
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker)
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker)
  await db.open({
    path: ':memory:',
    query: {
      castBigIntToDouble: false,
      castDecimalToDouble: true,
    },
  })
  const conn = await db.connect()
  const bundleName: 'eh' | 'mvp' = bundle.mainModule.includes('mvp') ? 'mvp' : 'eh'

  const raw: SqlClient = {
    exec: async (sql) => {
      await conn.query(sql)
    },
    query: async (sql) => tableToRows(await conn.query(sql)),
  }
  const queued = serializeClient(raw)
  const client: BrowserEngine = {
    wasmBytes: WASM_SIZES[bundleName],
    bundleName,
    exec: queued.exec,
    query: queued.query,
  }
  await prepareDatabase(client)
  return client
}

export function openBrowserDatabase(): Promise<BrowserEngine> {
  if (!enginePromise) {
    enginePromise = instantiateEngine().catch((error) => {
      enginePromise = null
      throw error
    })
  }
  return enginePromise
}
