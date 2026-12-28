import type { BomLine } from "@/data/types"

export function markPassingSubset(lines: BomLine[], required: number): BomLine[] {
  const ranked = [...lines].sort((a, b) => b.points - a.points)
  const keep = new Set<string>()
  let earned = 0
  for (const line of ranked) {
    if (earned >= required + 4) break
    keep.add(line.id)
    earned += line.points
  }
  if (keep.size === 0 && ranked[0]) keep.add(ranked[0].id)
  return lines.map((line) => ({
    ...line,
    origin: keep.has(line.id) ? "rf_rrpp" : "import",
  }))
}
