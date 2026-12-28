export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "")
}

export function normalizeQuery(value: string): string {
  return value.trim().toLowerCase().replace(/ё/g, "е")
}

export function looksLikeOkpd2(value: string): boolean {
  const trimmed = value.trim().replace(/^из\s+/i, "")
  return /^\d{2}(\.\d{1,3}){0,4}$/.test(trimmed) || /^\d{2,9}$/.test(trimmed)
}

export function extractOkpd2(value: string): { iz: boolean; code: string; digits: string } | null {
  const trimmed = value.trim()
  const iz = /^из\s+/i.test(trimmed)
  const code = trimmed.replace(/^из\s+/i, "").replace(/\s+/g, "")
  if (!looksLikeOkpd2(code) && !looksLikeOkpd2(trimmed)) return null
  const normalized = looksLikeOkpd2(code) ? code : trimmed
  return { iz, code: normalized, digits: digitsOnly(normalized) }
}

export function codeCovers(parent: string, child: string): boolean {
  if (parent === child) return true
  return child.startsWith(`${parent}.`)
}
