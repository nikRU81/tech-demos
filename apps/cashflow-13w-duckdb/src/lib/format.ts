export function formatMln(rubles: number): string {
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(rubles / 1_000_000)
}

export function formatRub(rubles: number): string {
  return new Intl.NumberFormat('ru-RU').format(rubles)
}

export function formatWasmSize(bytes: number): string {
  const megabytes = bytes / (1024 * 1024)
  return `${new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(megabytes)} МБ`
}

export function downloadText(text: string, filename: string, mime: string) {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
