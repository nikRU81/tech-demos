import type { HomeFs } from './homeFs.ts'
import type { RecallHit, RecallResult, RecallWindow } from './types.ts'
import {
  AFTER,
  BEFORE,
  HEAD_CHARS,
  OUTPUT_CAP,
  OUTPUT_LINES,
  RECALL_LIMIT,
  RECALL_WIDTH,
  tokenCount,
} from './tokens.ts'

export function recall(home: HomeFs, query: string, limit = RECALL_LIMIT, width = RECALL_WIDTH): RecallResult {
  const terms = [...new Set((query.toLowerCase().match(/\w+/g) ?? []).filter((term) => term.length > 2))].sort()
  if (terms.length === 0) {
    return empty(query, terms)
  }

  const windows: Array<RecallWindow & { lines: string[] }> = []
  for (const path of home.markdownFiles()) {
    const text = home.read(path)
    const lines = text.split('\n')
    for (const [start, end] of parts(lines, terms)) {
      const chunk = lines.slice(start, end + 1).join('\n')
      const low = chunk.toLowerCase()
      const has = terms.filter((term) => low.includes(term))
      const density = has.reduce((sum, term) => sum + count(low, term), 0) / (1 + low.length / 1000)
      windows.push({
        path,
        startLine: start + 1,
        endLine: end + 1,
        text: chunk.trim(),
        terms: has,
        scoreTerms: has.length,
        scoreDensity: density,
        lines,
      })
    }
  }

  windows.sort((a, b) => {
    if (b.scoreTerms !== a.scoreTerms) return b.scoreTerms - a.scoreTerms
    if (b.scoreDensity !== a.scoreDensity) return b.scoreDensity - a.scoreDensity
    if (a.path !== b.path) return a.path.localeCompare(b.path)
    return a.startLine - b.startLine
  })

  const chosen = windows.slice(0, limit).sort((a, b) => {
    if (a.path !== b.path) return a.path.localeCompare(b.path)
    return a.startLine - b.startLine
  })

  const hits: RecallHit[] = []
  const rendered: string[] = []
  let last: string | null = null

  for (const window of chosen) {
    if (window.path !== last) {
      const lines = window.lines
      const head = lines.join('\n').split('\n\n')[0]?.trim().slice(0, HEAD_CHARS) ?? ''
      const entry = skillEntry(home, window.path)
      const hit: RecallHit = { path: window.path, head, windows: [] }
      if (entry && entry !== window.path) {
        const first = home.read(entry).split('\n\n')[0]?.trim().slice(0, HEAD_CHARS) ?? ''
        hit.skillEntry = { path: entry, head: first }
        rendered.push(`## ${entry} (the entry of this skill)\n${first}`)
      }
      rendered.push(`## ${window.path}${window.startLine > 1 && head ? `\n${head}` : ''}`)
      hits.push(hit)
      last = window.path
    }
    const current = hits[hits.length - 1]
    current.windows.push({
      path: window.path,
      startLine: window.startLine,
      endLine: window.endLine,
      text: window.text,
      terms: window.terms,
      scoreTerms: window.scoreTerms,
      scoreDensity: window.scoreDensity,
    })
    const clipped = window.text.length > width ? `${window.text.slice(0, width)} ...` : window.text
    rendered.push(`[${window.path}:${window.startLine}]\n${clipped}`)
  }

  let text = rendered.join('\n\n') || 'nothing found'
  const capped = capOutput(text)
  text = capped.text
  return {
    query,
    terms,
    hits,
    rendered: text,
    chars: text.length,
    lines: text.split('\n').length,
    tokens: tokenCount(text),
    capped: capped.capped,
  }
}

export function parts(lines: string[], terms: string[]): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let start: number | null = null
  let end: number | null = null
  for (let n = 0; n < lines.length; n += 1) {
    const line = lines[n]?.toLowerCase() ?? ''
    if (terms.some((term) => line.includes(term))) {
      if (start !== null && end !== null && n - BEFORE > end) {
        out.push([start, end])
        start = null
      }
      start = start === null ? Math.max(0, n - BEFORE) : start
      end = Math.min(lines.length - 1, n + AFTER)
    }
  }
  if (start !== null && end !== null) out.push([start, end])
  return out
}

export function capOutput(text: string, cap = OUTPUT_CAP, maxLines = OUTPUT_LINES): { text: string; capped: boolean } {
  const lines = text.split('\n')
  let next = text
  let capped = false
  if (lines.length > maxLines) {
    next = `${lines.slice(0, maxLines).join('\n')}\n[${lines.length - maxLines} more lines; mote result prints all of it]`
    capped = true
  }
  if (next.length > cap) {
    const head = Math.floor(cap * 0.6)
    const tail = cap - head
    next = `${next.slice(0, head)}\n[${next.length - cap} more chars; mote result prints all of it]\n${next.slice(-tail)}`
    capped = true
  }
  return { text: next, capped }
}

function skillEntry(home: HomeFs, path: string): string | null {
  const bits = path.split('/')
  for (let i = bits.length - 1; i >= 1; i -= 1) {
    const dir = bits.slice(0, i).join('/')
    const entry = `${dir}/SKILL.md`
    if (home.exists(entry)) return entry
  }
  return null
}

function count(hay: string, needle: string): number {
  let n = 0
  let from = 0
  while (true) {
    const at = hay.indexOf(needle, from)
    if (at < 0) return n
    n += 1
    from = at + needle.length
  }
}

function empty(query: string, terms: string[]): RecallResult {
  return {
    query,
    terms,
    hits: [],
    rendered: 'nothing found',
    chars: 'nothing found'.length,
    lines: 1,
    tokens: tokenCount('nothing found'),
    capped: false,
  }
}
