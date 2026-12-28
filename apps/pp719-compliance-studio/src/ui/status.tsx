import { Badge } from "@/components/ui/badge"
import type { ReadinessColor } from "@/data/types"

export function StatusBadge({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "bad" | "neutral"
  children: string
}) {
  const variant = tone === "bad" ? "destructive" : tone === "ok" ? "default" : "secondary"
  return <Badge variant={variant}>{children}</Badge>
}

export function readinessTone(color: ReadinessColor): "ok" | "warn" | "bad" {
  switch (color) {
    case "green":
      return "ok"
    case "amber":
      return "warn"
    case "red":
      return "bad"
    default: {
      const exhaustive: never = color
      return exhaustive
    }
  }
}
