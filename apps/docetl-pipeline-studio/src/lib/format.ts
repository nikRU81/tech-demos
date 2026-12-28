export function formatMoney(value: number): string {
  return new Intl.NumberFormat('ru-RU').format(value) + ' ₽'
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
