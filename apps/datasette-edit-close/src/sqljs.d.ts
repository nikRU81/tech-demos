declare module 'sql.js' {
  export type SqlValue = string | number | Uint8Array | null

  export interface Database {
    run(sql: string, params?: SqlValue[]): void
    exec(sql: string): Array<{ columns: string[]; values: SqlValue[][] }>
    prepare(sql: string): Statement
    export(): Uint8Array
    close(): void
  }

  export interface Statement {
    bind(params?: SqlValue[]): boolean
    step(): boolean
    get(): SqlValue[]
    free(): void
  }

  export interface SqlJsStatic {
    Database: new (data?: Uint8Array) => Database
  }

  export type InitSqlJs = (config?: {
    locateFile?: (file: string) => string
  }) => Promise<SqlJsStatic>

  const initSqlJs: InitSqlJs
  export default initSqlJs
}