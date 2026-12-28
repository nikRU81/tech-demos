import { join } from 'node:path'
import * as blocking from '@duckdb/duckdb-wasm/blocking'
import type { SqlRow } from './parse'
import { prepareDatabase, serializeClient, type SqlClient } from './query'

function distFile(name: string): string {
  return join(process.cwd(), 'node_modules/@duckdb/duckdb-wasm/dist', name)
}

function tableToRows(table: { toArray: () => Array<{ toJSON: () => SqlRow }> }): SqlRow[] {
  return table.toArray().map((row) => row.toJSON())
}

export async function openNodeDatabase(): Promise<SqlClient & { close: () => void }> {
  const duck = await blocking.createDuckDB(
    {
      mvp: {
        mainModule: distFile('duckdb-mvp.wasm'),
        mainWorker: distFile('duckdb-node-mvp.worker.cjs'),
      },
      eh: {
        mainModule: distFile('duckdb-eh.wasm'),
        mainWorker: distFile('duckdb-node-eh.worker.cjs'),
      },
    },
    new blocking.VoidLogger(),
    blocking.NODE_RUNTIME,
  )
  await duck.instantiate()
  const conn = duck.connect()

  const queued = serializeClient({
    exec: async (sql) => {
      conn.query(sql)
    },
    query: async (sql) => tableToRows(conn.query(sql)),
  })
  const client: SqlClient & { close: () => void } = {
    exec: queued.exec,
    query: queued.query,
    close: () => {
      conn.close()
    },
  }

  await prepareDatabase(client)
  return client
}
