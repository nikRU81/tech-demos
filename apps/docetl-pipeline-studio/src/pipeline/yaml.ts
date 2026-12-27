import type { PipelineConfig } from './types.ts'

function indent(text: string, spaces: number): string {
  const pad = ' '.repeat(spaces)
  return text
    .split('\n')
    .map((line) => `${pad}${line}`)
    .join('\n')
}

export function buildPipelineYaml(config: PipelineConfig): string {
  const threshold = config.resolve.threshold.toFixed(2)
  if (config.plan === 'baseline') {
    return `datasets:
  supplier_docs:
    type: file
    path: supplier_docs.json

default_model: gpt-4o

operations:
  - name: extract_contract
    type: map
    prompt: |
${indent(config.mapPrompt, 6)}
    output:
      schema:
        supplier: string
        contract_no: string
        date: string
        items: "list[{sku: string, amount: number, clause: string}]"

  - name: summarize_supplier
    type: reduce
    reduce_key: supplier
    prompt: |
      Сведи документы поставщика {{ inputs[0].supplier }}.
      Посчитай сумму и перечисли оговорки.
    output:
      schema:
        total_spend: number
        item_count: integer
        summary: string

pipeline:
  steps:
    - name: baseline_spend
      input: supplier_docs
      operations:
        - extract_contract
        - summarize_supplier
  output:
    type: file
    path: supplier_spend_baseline.json
`
  }

  const blocking: string[] = []
  if (config.resolve.stripLegalForm) {
    blocking.push('      - "strip_legal_form"')
  }
  if (config.resolve.normalizeHyphensQuotes) {
    blocking.push('      - "normalize_hyphens_quotes"')
  }

  return `datasets:
  supplier_docs:
    type: file
    path: supplier_docs.json

default_model: gpt-4o-mini

operations:
  - name: split_sections
    type: split
    split_key: text
    method: delimiter
    method_kwargs:
      delimiter: "Приложение"

  - name: extract_line_items
    type: map
    model: gpt-4o-mini
    prompt: |
${indent(config.mapPrompt, 6)}
    output:
      schema:
        supplier: string
        contract_no: string
        date: string
        items: "list[{sku: string, qty: number, unit: string, amount: number, clause: string}]"

  - name: check_amounts_and_dates
    type: code_filter
    code: |
      def transform(doc):
          if not doc.get("date"):
              return False
          return all(item.get("amount", 0) > 0 for item in doc.get("items", []))

  - name: explode_items
    type: unnest
    unnest_key: items
    expand_fields:
      - sku
      - qty
      - unit
      - amount
      - clause

  - name: resolve_suppliers
    type: resolve
    blocking_threshold: ${threshold}
    blocking_keys:
      - supplier
    comparison_prompt: |
      Сравни написания контрагента:
      1: {{ input1.supplier }}
      2: {{ input2.supplier }}
      Верни True, если это одна организация.
    resolution_prompt: |
      Выбери каноническое имя для группы:
      {% for entry in inputs %}
      - {{ entry.supplier }}
      {% endfor %}
    output:
      schema:
        supplier: string
    normalize_rules:
${blocking.join('\n') || '      []'}

  - name: resolve_sku
    type: resolve
    blocking_threshold: ${threshold}
    blocking_keys:
      - sku
    comparison_prompt: |
      Сравни номенклатуру {{ input1.sku }} и {{ input2.sku }}.
    resolution_prompt: |
      Каноническое имя позиции для {{ inputs }}.
    output:
      schema:
        sku: string

  - name: aggregate_by_supplier
    type: reduce
    reduce_key: supplier
    prompt: |
      Сведи позиции поставщика {{ inputs[0].supplier }}.
      Верни сумму, число позиций и оговорки.
    output:
      schema:
        total_spend: number
        item_count: integer
        flagged_clauses: list[string]
        summary: string

pipeline:
  steps:
    - name: optimized_spend
      input: supplier_docs
      operations:
        - split_sections
        - extract_line_items
        - check_amounts_and_dates
        - explode_items
        - resolve_suppliers
        - resolve_sku
        - aggregate_by_supplier
  output:
    type: file
    path: supplier_spend.json
`
}

export function reduceToCsv(rows: { supplier: string; totalSpend: number; itemCount: number; flaggedClauses: string[]; summary: string }[]): string {
  const header = 'поставщик;сумма;позиций;оговорки;сводка'
  const body = rows.map((row) =>
    [
      row.supplier,
      String(row.totalSpend),
      String(row.itemCount),
      row.flaggedClauses.join(' | '),
      row.summary,
    ]
      .map((cell) => `"${cell.replaceAll('"', '""')}"`)
      .join(';'),
  )
  return `\uFEFF${[header, ...body].join('\n')}`
}
