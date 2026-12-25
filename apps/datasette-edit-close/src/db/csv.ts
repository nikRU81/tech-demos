const CSV_UTF8_BOM = '\uFEFF'

export function stripCsvBom(text: string): string {
  return text.startsWith(CSV_UTF8_BOM) ? text.slice(CSV_UTF8_BOM.length) : text
}

export function withCsvBom(text: string): string {
  return text.startsWith(CSV_UTF8_BOM) ? text : CSV_UTF8_BOM + text
}

export function parseCsvRecords(text: string): string[][] {
  const source = stripCsvBom(text)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  let i = 0

  while (i < source.length) {
    const ch = source[i]!

    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i += 1
        continue
      }
      field += ch
      i += 1
      continue
    }

    if (ch === '"') {
      inQuotes = true
      i += 1
      continue
    }
    if (ch === ',') {
      row.push(field)
      field = ''
      i += 1
      continue
    }
    if (ch === '\r') {
      row.push(field)
      if (!row.every((cell) => cell === '')) rows.push(row)
      row = []
      field = ''
      i += 1
      if (source[i] === '\n') i += 1
      continue
    }
    if (ch === '\n') {
      row.push(field)
      if (!row.every((cell) => cell === '')) rows.push(row)
      row = []
      field = ''
      i += 1
      continue
    }

    field += ch
    i += 1
  }

  if (inQuotes) {
    throw new Error('Незакрытая кавычка в CSV')
  }

  row.push(field)
  if (!row.every((cell) => cell === '')) rows.push(row)

  return rows
}

export function parseFiniteAmount(raw: string, label: string): number {
  const normalized = raw.replace(/\s/g, '').replace(',', '.')
  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) {
    throw new Error(`Некорректная сумма (${label})`)
  }
  return parsed
}