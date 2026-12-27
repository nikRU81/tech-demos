import type { ClauseKind, Extraction, LineItem, SourceDoc } from './types.ts'

const SUPPLIER_RE =
  /((?:ООО|АО|ПАО)\s*«[^»]+»|Общество с ограниченной ответственностью\s+[А-ЯЁA-Z][^\n,]{2,40}|[А-ЯЁA-Z][А-ЯЁа-яёA-Za-z0-9\- ]{2,40}\s+(?:ООО|АО))/u

const CONTRACT_RE = /(?:договор[ауе]?|соглашени[еяю]|№)\s*№?\s*([A-ZА-ЯЁ]{1,4}-\d{1,4}\/\d{2})/iu
const DATE_RE = /(\d{2}\.\d{2}\.\d{4})/
const AMOUNT_RE = /(\d[\d\s]{2,})\s*(?:руб|₽)/giu

function parseAmount(raw: string): number {
  return Number(raw.replace(/\s+/g, ''))
}

function clauseFrom(line: string): { clause: string | null; risk: ClauseKind } {
  const lower = line.toLocaleLowerCase('ru-RU')
  if (/(штраф|неустойк)/.test(lower)) return { clause: line.trim(), risk: 'penalty' }
  if (/скидк/.test(lower)) return { clause: line.trim(), risk: 'discount' }
  if (/гарант/.test(lower)) return { clause: line.trim(), risk: 'warranty' }
  return { clause: null, risk: 'none' }
}

function skuFrom(line: string): string {
  const cleaned = line
    .replace(/^[\s\-—•\d.)]+/, '')
    .replace(/\d[\d\s.,]*\s*(?:руб|₽).*$/iu, '')
    .replace(/[—\-–]\s*\d.*$/, '')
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
    const clause = clauseFrom(line)
    if (clause.risk !== 'none' && !AMOUNT_RE.test(line)) {
      pendingClause = clause
      AMOUNT_RE.lastIndex = 0
      continue
    }
    AMOUNT_RE.lastIndex = 0
    const amounts = [...line.matchAll(AMOUNT_RE)]
    if (amounts.length === 0) continue
    const amount = parseAmount(amounts[amounts.length - 1]?.[1] ?? '0')
    if (!Number.isFinite(amount) || amount <= 0) continue
    const sku = skuFrom(line)
    if (/итого|сумма договора|сумма\s+\d/i.test(sku)) continue
    const own = clauseFrom(line)
    const risk = own.risk !== 'none' ? own : pendingClause
    items.push({
      sku,
      qty: 1,
      unit: 'ед',
      amount,
      clause: risk.clause,
      risk: risk.risk,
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
