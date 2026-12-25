const FORBIDDEN_KEYWORDS = [
  'DROP',
  'ALTER',
  'ATTACH',
  'DETACH',
  'PRAGMA',
  'VACUUM',
  'CREATE',
  'REINDEX',
] as const

export type ConsoleSqlStatement =
  | { ok: true; sql: string; readOnly: boolean }
  | { ok: false; message: string }

export function parseConsoleSql(input: string): ConsoleSqlStatement {
  const trimmed = input.trim()
  if (!trimmed) {
    return { ok: false, message: 'Пустой запрос' }
  }

  const statements = splitSqlStatements(trimmed)
  if (statements.length !== 1) {
    return {
      ok: false,
      message: 'Разрешён только один SQL-запрос (без нескольких команд через «;»)',
    }
  }

  const sql = statements[0]!
  const firstKeyword = firstSignificantKeyword(sql)
  if (!firstKeyword) {
    return { ok: false, message: 'Не удалось распознать команду SQL' }
  }

  if (!['SELECT', 'UPDATE', 'DELETE'].includes(firstKeyword)) {
    return {
      ok: false,
      message: 'Разрешены только SELECT, UPDATE и DELETE',
    }
  }

  for (const forbidden of FORBIDDEN_KEYWORDS) {
    if (containsKeyword(sql, forbidden)) {
      return {
        ok: false,
        message: `Запрещённая команда: ${forbidden}`,
      }
    }
  }

  return { ok: true, sql, readOnly: firstKeyword === 'SELECT' }
}

function splitSqlStatements(source: string): string[] {
  const statements: string[] = []
  let current = ''
  let i = 0
  let inSingle = false
  let inDouble = false
  let inLineComment = false
  let inBlockComment = false

  while (i < source.length) {
    const ch = source[i]!
    const next = source[i + 1]

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false
        current += ch
      }
      i += 1
      continue
    }

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false
        i += 2
        continue
      }
      i += 1
      continue
    }

    if (inSingle) {
      current += ch
      if (ch === "'" && next === "'") {
        current += next
        i += 2
        continue
      }
      if (ch === "'") inSingle = false
      i += 1
      continue
    }

    if (inDouble) {
      current += ch
      if (ch === '"' && next === '"') {
        current += next
        i += 2
        continue
      }
      if (ch === '"') inDouble = false
      i += 1
      continue
    }

    if (ch === '-' && next === '-') {
      inLineComment = true
      i += 2
      continue
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true
      i += 2
      continue
    }
    if (ch === "'") {
      inSingle = true
      current += ch
      i += 1
      continue
    }
    if (ch === '"') {
      inDouble = true
      current += ch
      i += 1
      continue
    }
    if (ch === ';') {
      const piece = current.trim()
      if (piece) statements.push(piece)
      current = ''
      i += 1
      continue
    }

    current += ch
    i += 1
  }

  const tail = current.trim()
  if (tail) statements.push(tail)
  return statements
}

function firstSignificantKeyword(sql: string): string | null {
  let i = 0
  let inSingle = false
  let inDouble = false
  while (i < sql.length) {
    const ch = sql[i]!
    if (inSingle) {
      if (ch === "'" && sql[i + 1] === "'") {
        i += 2
        continue
      }
      if (ch === "'") inSingle = false
      i += 1
      continue
    }
    if (inDouble) {
      if (ch === '"' && sql[i + 1] === '"') {
        i += 2
        continue
      }
      if (ch === '"') inDouble = false
      i += 1
      continue
    }
    if (ch === "'" || ch === '"') {
      if (ch === "'") inSingle = true
      else inDouble = true
      i += 1
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      let word = ''
      while (i < sql.length && /[A-Za-z0-9_]/.test(sql[i]!)) {
        word += sql[i]!
        i += 1
      }
      return word.toUpperCase()
    }
    i += 1
  }
  return null
}

function containsKeyword(sql: string, keyword: string): boolean {
  const re = new RegExp(`\\b${keyword}\\b`, 'i')
  let stripped = ''
  let i = 0
  let inSingle = false
  let inDouble = false
  while (i < sql.length) {
    const ch = sql[i]!
    if (inSingle) {
      stripped += ' '
      if (ch === "'" && sql[i + 1] === "'") {
        i += 2
        continue
      }
      if (ch === "'") inSingle = false
      i += 1
      continue
    }
    if (inDouble) {
      stripped += ' '
      if (ch === '"' && sql[i + 1] === '"') {
        i += 2
        continue
      }
      if (ch === '"') inDouble = false
      i += 1
      continue
    }
    if (ch === "'" || ch === '"') {
      stripped += ' '
      if (ch === "'") inSingle = true
      else inDouble = true
      i += 1
      continue
    }
    stripped += ch
    i += 1
  }
  return re.test(stripped)
}