import type { ClauseKind, Extraction, LineItem, SourceDoc } from './types.ts'

const SUPPLIER_RE =
  /((?:ООО|АО|ПАО)\s*«[^»]+»|Общество с ограниченной ответственностью\s+[А-ЯЁA-Z][^\n,]{2,40}|[А-ЯЁA-Z][А-ЯЁа-яёA-Za-z0-9\- ]{2,40}\s+(?:ООО|АО))/u

const CONTRACT_RE = /(?:договор[ауе]?|соглашени[еяю]|№)\s*№?\s*([A-ZА-ЯЁ]{1,4}-\d{1,4}\/\d{2})/iu
const DATE_RE = /(\d{2}\.\d{2}\.\d{4})/
const AMOUNT_RE =
  /(\d{1,3}(?:[\s\u00a0]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(?:руб\.?|₽)/giu

function parseAmount(raw: string): number {
  return Number(raw.replace(/[\s\u00a0]/g, '').replace(',', '.'))
}

function clauseFrom(line: string): { clause: string | null; risk: ClauseKind } {
  const lower = line.toLocaleLowerCase('ru-RU')
  if (/(штраф|неустойк)/.test(lower)) return { clause: line.trim(), risk: 'penalty' }
  if (/скидк/.test(lower)) return { clause: line.trim(), risk: 'discount' }
  if (/гарант/.test(lower)) return { clause: line.trim(), risk: 'warranty' }
  return { clause: null, risk: 'none' }
}

function amountsIn(line: string): string[] {
  return [...line.matchAll(AMOUNT_RE)].map((match) => match[1] ?? '')
}

function isTotalLine(line: string): boolean {
  return /^(?:итого|сумма(?:\s+договора)?)(?:\s|$|:)/i.test(line.trim())
}

function isContinuationClause(line: string, risk: ClauseKind): boolean {
  if (risk === 'none') return false
  const lead = line
    .trim()
    .replace(/^[\s\-—•\d.)]+/, '')
    .toLocaleLowerCase('ru-RU')
  return /^(?:штраф|неустойк|скидк|гарант|при срыве)/.test(lead)
}

function attachClause(
  items: LineItem[],
  clause: { clause: string | null; risk: ClauseKind },
): boolean {
  const last = items[items.length - 1]
  if (!last || last.risk !== 'none') return false
  last.clause = clause.clause
  last.risk = clause.risk
  return true
}

function skuFrom(line: string): string {
  const cleaned = line
    .replace(/^[\s\-—•\d.)]+/, '')
    .replace(/\d[\d\s.,]*\s*(?:руб\.?|₽).*$/iu, '')
    .replace(/\s+[—–-]\s*\d.*$/, '')
    .replace(/[,\s]+$/g, '')
    .trim()
  return cleaned || line.trim()
}

export function extractFromText(text: string): Extraction {
  const supplier = text.match(SUPPLIER_RE)?.[1]?.trim() ?? 'Контрагент не указан'
  const contractNo = text.match(CONTRACT_RE)?.[1] ?? 'б/н'
  const date = text.match(DATE_RE)?.[1] ?? ''
  const lines = text.split('\n')
  const items: LineItem[] = []
  let pendingClause: { clause: string | null; risk: ClauseKind } = { clause: null, risk: 'none' }

  for (const line of lines) {
    if (!line.trim() || isTotalLine(line)) continue
    const clause = clauseFrom(line)
    const amounts = amountsIn(line)
    if (isContinuationClause(line, clause.risk)) {
      if (!attachClause(items, clause)) pendingClause = clause
      continue
    }
    if (amounts.length === 0) continue
    const amount = parseAmount(amounts[amounts.length - 1] ?? '0')
    if (!Number.isFinite(amount) || amount <= 0) continue
    const sku = skuFrom(line)
    if (/^(?:итого|сумма)(?:\s|$|:)/i.test(sku)) continue
    const own = clause.risk !== 'none' ? clause : pendingClause
    items.push({
      sku,
      qty: 1,
      unit: 'ед',
      amount,
      clause: own.clause,
      risk: own.risk,
      fromAddendum: /приложени|допсогл/i.test(text.slice(0, text.indexOf(line) + line.length)) &&
        /приложени|вложенн/i.test(line + text.slice(Math.max(0, text.indexOf(line) - 80), text.indexOf(line))),
    })
    pendingClause = { clause: null, risk: 'none' }
  }

  return { supplier, contractNo, date, items }
}

export function documentFromPaste(title: string, text: string, index: number): SourceDoc {
  return {
    id: `custom-${index}`,
    title: title.trim() || `Документ ${index}`,
    kind: 'contract',
    text,
    extraction: extractFromText(text),
  }
}

export type TextSpan = {
  start: number
  end: number
  kind: 'supplier' | 'contract' | 'date' | 'sku' | 'amount' | 'clause'
}

export function findSpans(doc: SourceDoc): TextSpan[] {
  const needles: { value: string; kind: TextSpan['kind'] }[] = [
    { value: doc.extraction.supplier, kind: 'supplier' },
    { value: doc.extraction.contractNo, kind: 'contract' },
    { value: doc.extraction.date, kind: 'date' },
  ]
  for (const item of doc.extraction.items) {
    needles.push({ value: item.sku, kind: 'sku' })
    needles.push({
      value: item.amount.toLocaleString('ru-RU').replace(/\u00a0/g, ' '),
      kind: 'amount',
    })
    needles.push({ value: String(item.amount), kind: 'amount' })
    if (item.clause) needles.push({ value: item.clause, kind: 'clause' })
  }

  const spans: TextSpan[] = []
  for (const needle of needles) {
    if (!needle.value) continue
    let from = 0
    while (from < doc.text.length) {
      const start = doc.text.indexOf(needle.value, from)
      if (start < 0) break
      spans.push({ start, end: start + needle.value.length, kind: needle.kind })
      from = start + needle.value.length
    }
  }
  return spans.sort((a, b) => a.start - b.start || b.end - a.end)
}
