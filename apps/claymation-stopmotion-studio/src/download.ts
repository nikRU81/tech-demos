export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = window.document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function downloadDataUrl(filename: string, url: string): void {
  const link = window.document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
}
