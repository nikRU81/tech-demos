export function normalizeItemName(value: string): string {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[«»"']/g, "")
    .replace(/\s+/g, " ")
    .replace(/[.,;:!?()-]/g, " ")
    .trim();
}