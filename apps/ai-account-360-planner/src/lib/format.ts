export function formatRub(value: number): string {
  return `${Math.round(value).toLocaleString("ru-RU")} ₽`
}

export function formatPct(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

export function industryLabel(industry: string): string {
  switch (industry) {
    case "construction":
      return "Строительство"
    case "energy":
      return "Энергетика"
    case "manufacturing":
      return "Производство"
    case "logistics":
      return "Логистика"
    default:
      return industry
  }
}

export function healthLabel(band: string): string {
  switch (band) {
    case "stable":
      return "Стабильный"
    case "watch":
      return "Наблюдение"
    case "risk":
      return "Риск"
    default:
      return band
  }
}

export function capturePhaseLabel(phase: string): string {
  switch (phase) {
    case "idle":
      return "ожидание"
    case "recording":
      return "запись"
    case "transcribing":
      return "расшифровка"
    case "extracting":
      return "разбор"
    case "reviewing":
      return "проверка"
    case "approved":
      return "утверждено"
    case "rejected":
      return "отклонено"
    default:
      return phase
  }
}

export function intelKindLabel(kind: string): string {
  switch (kind) {
    case "news":
      return "Новость"
    case "leadership":
      return "Кадры"
    case "investment":
      return "Инвестиции"
    case "event":
      return "Событие"
    default:
      return kind
  }
}
