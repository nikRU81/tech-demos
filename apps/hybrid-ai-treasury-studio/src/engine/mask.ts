import type { MaskResult, MaskStrictness, MaskToken } from "../domain/types"

const INN_RE = /\b\d{10}(?:\d{2})?\b/g
const ACC_RE = /\b\d{20}\b/g
const CTR_RE = /\b(?:Д|ДК|РД|РН|СЧ)-\d{4}\/\d{3}\b/g
const FIO_RE = /\b[А-ЯЁ][а-яё]+ [А-ЯЁ]\.\s?[А-ЯЁ]\./g
const AMT_RE = /\b\d{1,3}(?:[ \u00a0]\d{3})+(?:[.,]\d{2})?\b|\b\d+[.,]\d{2}\b/g

export interface MaskLexicon {
  orgs: string[]
  inns: string[]
  accounts: string[]
  contracts: string[]
  fios: string[]
}

function nextToken(kind: MaskToken["kind"], index: number): string {
  return `[${kind}_${String(index).padStart(2, "0")}]`
}

function collectKnown(text: string, values: string[]): string[] {
  return values
    .filter((value) => value.length > 0 && text.includes(value))
    .sort((a, b) => b.length - a.length)
}

function collectRegex(text: string, regex: RegExp): string[] {
  const found = text.match(regex) ?? []
  return [...new Set(found)].sort((a, b) => b.length - a.length)
}

function replaceAll(source: string, original: string, token: string): string {
  return source.split(original).join(token)
}

export function maskDocument(
  text: string,
  lexicon: MaskLexicon,
  strictness: MaskStrictness,
): MaskResult {
  const started = performance.now()
  const tokens: MaskToken[] = []
  let masked = text

  const take = (kind: MaskToken["kind"], originals: string[]) => {
    for (const original of originals) {
      if (!masked.includes(original)) continue
      if (tokens.some((item) => item.original === original)) continue
      const token = nextToken(kind, tokens.filter((item) => item.kind === kind).length + 1)
      tokens.push({ token, kind, original })
      masked = replaceAll(masked, original, token)
    }
  }

  take("ORG", collectKnown(text, lexicon.orgs))
  take("CTR", [...collectKnown(text, lexicon.contracts), ...collectRegex(masked, CTR_RE)])
  take("ACC", [...collectKnown(text, lexicon.accounts), ...collectRegex(masked, ACC_RE)])
  take("INN", [...collectKnown(text, lexicon.inns), ...collectRegex(masked, INN_RE)])
  take("FIO", [...collectKnown(text, lexicon.fios), ...collectRegex(masked, FIO_RE)])
  if (strictness === "strict") {
    take("AMT", collectRegex(masked, AMT_RE))
  }

  const restored = unmaskDocument(masked, tokens)
  return {
    original: text,
    masked,
    tokens,
    restored,
    elapsedMs: Math.max(1, Math.round(performance.now() - started)),
  }
}

export function unmaskDocument(masked: string, tokens: MaskToken[]): string {
  let restored = masked
  const ordered = [...tokens].sort((a, b) => b.token.length - a.token.length)
  for (const item of ordered) {
    restored = replaceAll(restored, item.token, item.original)
  }
  return restored
}

export function maskedPayloadLeaks(masked: string, secrets: string[]): string[] {
  return secrets.filter((secret) => secret.length >= 8 && masked.includes(secret))
}
