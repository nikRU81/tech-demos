import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { computeKpis, listJournalEntries } from '@/db/defects'
import {
  appendAudit,
  deleteJournalEntry,
  exportCsv,
  importCsv,
  listAudit,
  runConsoleSql,
  updateJournalCell,
  type UndoAction,
} from '@/db/operations'
import { openAndPrepareImportedDatabase } from '@/db/import-db'
import { parseConsoleSql } from '@/db/sql-guard'
import {
  createFreshDatabase,
  exportDatabaseBytes,
  initSqlEngine,
  loadDatabaseFromBytes,
  type SqlJsDatabase,
} from '@/db/sqlite'
import type { EditableColumn, FilterKey } from '@/db/types'
import { JournalTable } from '@/features/JournalTable'
import { KpiBar } from '@/features/KpiBar'
import { SqlPanel } from '@/features/SqlPanel'
import { filterEntries } from '@/lib/filters'
import { downloadBytes, downloadText } from '@/lib/utils'
import type { SqlJsStatic } from 'sql.js'
import { Database, Download, RotateCcw, Undo2, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Все проводки' },
  { key: 'duplicate', label: 'Дубли' },
  { key: 'imbalance', label: 'Расхождения Дт/Кт' },
  { key: 'empty_analytics', label: 'Пустая аналитика' },
  { key: 'period_error', label: 'Ошибки периода' },
  { key: 'fixed', label: 'Исправленные' },
]

export default function App() {
  const sqlRef = useRef<SqlJsStatic | null>(null)
  const baselineRef = useRef<Uint8Array | null>(null)
  const [db, setDb] = useState<SqlJsDatabase | null>(null)
  const [version, setVersion] = useState(0)
  const [filter, setFilter] = useState<FilterKey>('all')
  const [search, setSearch] = useState('')
  const [sql, setSql] = useState('SELECT COUNT(*) FROM journal_entries')
  const [sqlResult, setSqlResult] = useState('')
  const [undoStack, setUndoStack] = useState<UndoAction[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  const bump = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const SQL = await initSqlEngine((file) =>
          file.endsWith('.wasm')
            ? `${import.meta.env.BASE_URL}sql-wasm.wasm`
            : `${import.meta.env.BASE_URL}${file}`,
        )
        if (cancelled) return
        sqlRef.current = SQL
        const database = createFreshDatabase(SQL)
        baselineRef.current = exportDatabaseBytes(database)
        setDb(database)
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Ошибка загрузки SQLite')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const entries = useMemo(() => {
    if (!db) return []
    return listJournalEntries(db)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version])

  const kpis = useMemo(() => {
    if (!db) return null
    return computeKpis(db)
  }, [db, version])

  const visible = useMemo(() => {
    if (!db) return []
    return filterEntries(db, entries, filter, search)
  }, [db, entries, filter, search, version])

  const audit = useMemo(() => {
    if (!db) return []
    return listAudit(db)
  }, [db, version])

  const handleSaveCell = (id: number, column: EditableColumn, value: string) => {
    if (!db) return
    try {
      const { previous } = updateJournalCell(db, id, column, value)
      setUndoStack((s) => [...s, { kind: 'update', entryId: id, column, previous }])
      bump()
    } catch (err) {
      setSqlResult(err instanceof Error ? err.message : 'Ошибка сохранения')
    }
  }

  const handleDelete = (id: number) => {
    if (!db) return
    const row = deleteJournalEntry(db, id)
    setUndoStack((s) => [...s, { kind: 'delete', row }])
    bump()
  }

  const handleUndo = () => {
    if (!db || !sqlRef.current) return
    const action = undoStack[undoStack.length - 1]
    if (!action) return
    setUndoStack((s) => s.slice(0, -1))
    if (action.kind === 'update') {
      updateJournalCell(db, action.entryId, action.column, String(action.previous))
      appendAudit(db, 'Отмена', `восстановлено id=${action.entryId} ${action.column}`)
    } else if (action.kind === 'delete') {
      const r = action.row
      db.run(
        `INSERT INTO journal_entries (
          id, entry_date, document_no, entity, account_debit, account_credit,
          amount_debit, amount_credit, cost_center, analytics, counterparty, comment
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          r.id,
          r.entry_date,
          r.document_no,
          r.entity,
          r.account_debit,
          r.account_credit,
          r.amount_debit,
          r.amount_credit,
          r.cost_center,
          r.analytics,
          r.counterparty,
          r.comment,
        ],
      )
      appendAudit(db, 'Отмена', `восстановлена проводка id=${r.id}`)
    } else if (action.kind === 'sql') {
      const next = loadDatabaseFromBytes(sqlRef.current, action.snapshot)
      setDb(next)
    }
    bump()
  }

  const handleReset = () => {
    if (!sqlRef.current || !baselineRef.current) return
    const next = loadDatabaseFromBytes(sqlRef.current, baselineRef.current)
    setDb(next)
    setUndoStack([])
    setSqlResult('')
    bump()
  }

  const handleRunSql = () => {
    if (!db) return
    const parsed = parseConsoleSql(sql)
    if (!parsed.ok) {
      setSqlResult(parsed.message)
      return
    }
    const snapshot = parsed.readOnly ? null : exportDatabaseBytes(db)
    try {
      const { output, mutated } = runConsoleSql(db, sql)
      setSqlResult(output)
      if (mutated && snapshot) {
        setUndoStack((s) => [...s, { kind: 'sql', snapshot }])
      }
      bump()
    } catch (err) {
      setSqlResult(err instanceof Error ? err.message : 'Ошибка SQL')
    }
  }

  const handleExportDb = () => {
    if (!db) return
    const bytes = exportDatabaseBytes(db)
    downloadBytes(bytes, 'uralprom-close-2026-12.db', 'application/x-sqlite3')
    appendAudit(db, 'Экспорт', 'Скачан файл SQLite (.db)')
    bump()
  }

  const handleExportCsv = () => {
    if (!db) return
    const text = exportCsv(db)
    downloadText(text, 'uralprom-journal-2026-12.csv', 'text/csv;charset=utf-8')
    appendAudit(db, 'Экспорт', 'Скачан CSV')
    bump()
  }

  const onFileImport = async (file: File) => {
    if (!sqlRef.current || !db) return
    const buf = new Uint8Array(await file.arrayBuffer())
    const snapshot = exportDatabaseBytes(db)
    try {
      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = new TextDecoder().decode(buf)
        importCsv(db, text)
        setImportError(null)
        setUndoStack((s) => [...s, { kind: 'sql', snapshot }])
        bump()
        return
      }
      const next = openAndPrepareImportedDatabase(sqlRef.current, buf)
      setImportError(null)
      setUndoStack((s) => [...s, { kind: 'sql', snapshot }])
      setDb(next)
      bump()
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Не удалось импортировать файл'
      setImportError(message)
      setSqlResult(message)
      bump()
    }
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <p className="text-destructive">{loadError}</p>
      </div>
    )
  }

  if (!db || !kpis) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-muted-foreground">
        Загрузка рабочей выгрузки…
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] flex-col gap-4 p-4 md:p-6">
      {importError && (
        <ImportErrorBanner message={importError} onDismiss={() => setImportError(null)} />
      )}

      <header className="flex flex-col gap-2 border-b border-border pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-primary">Группа «УралПром»</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Закрытие периода · Декабрь 2026
          </h1>
          <p className="text-sm text-muted-foreground">
            Редактор выгрузки проводок · локальная SQLite в браузере
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleUndo} disabled={undoStack.length === 0}>
            <Undo2 className="h-4 w-4" />
            Отменить
          </Button>
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-4 w-4" />
            Сброс
          </Button>
          <label className="inline-flex cursor-pointer">
            <Button variant="outline" size="sm" asChild>
              <span>
                <Upload className="h-4 w-4" />
                Импорт
              </span>
            </Button>
            <input
              type="file"
              accept=".csv,.db,.sqlite"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void onFileImport(f)
                e.target.value = ''
              }}
            />
          </label>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Скачать CSV
          </Button>
          <Button size="sm" onClick={handleExportDb} data-testid="export-db">
            <Database className="h-4 w-4" />
            Скачать SQLite (.db)
          </Button>
        </div>
      </header>

      <KpiBar kpis={kpis} />

      <Card>
        <CardHeader className="gap-3 space-y-0 md:flex-row md:items-center md:justify-between">
          <CardTitle>Журнал проводок</CardTitle>
          <Input
            placeholder="Поиск по документу, счёту, контрагенту…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-md"
            data-testid="search-input"
          />
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                data-testid={`filter-${f.key}`}
                onClick={() => setFilter(f.key)}
              >
                <Badge variant={filter === f.key ? 'default' : 'outline'} className="cursor-pointer">
                  {f.label}
                </Badge>
              </button>
            ))}
          </div>
          <JournalTable db={db} rows={visible} onSaveCell={handleSaveCell} onDelete={handleDelete} />
          <p className="text-xs text-muted-foreground">
            Показано {visible.length} из {entries.length}. Двойной щелчок по ячейке — правка, корзина — удаление дубля.
          </p>
        </CardContent>
      </Card>

      <SqlPanel sql={sql} result={sqlResult} onSqlChange={setSql} onRun={handleRunSql} />

      <Card>
        <CardHeader>
          <CardTitle>Журнал изменений</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-36">
            <ul className="space-y-1 text-xs">
              {audit.length === 0 && (
                <li className="text-muted-foreground">Правок пока нет.</li>
              )}
              {audit.map((a) => (
                <li key={a.id} className="border-b border-border/50 py-1">
                  <span className="text-muted-foreground">{a.at.slice(0, 19).replace('T', ' ')}</span>{' '}
                  <strong>{a.action}</strong> — {a.detail}
                </li>
              ))}
            </ul>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  )
}

function ImportErrorBanner({
  message,
  onDismiss,
}: {
  message: string
  onDismiss: () => void
}) {
  return (
    <Card className="border-destructive/40 bg-destructive/10" role="alert">
      <CardContent className="flex flex-col gap-2 p-3 text-sm text-destructive md:flex-row md:items-center md:justify-between">
        <span>{message}</span>
        <Button variant="outline" size="sm" onClick={onDismiss}>
          Закрыть
        </Button>
      </CardContent>
    </Card>
  )
}