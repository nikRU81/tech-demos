export function normalizeSearchText(value: string): string {
  return value.toLowerCase().replace(/ё/g, "е").trim();
}