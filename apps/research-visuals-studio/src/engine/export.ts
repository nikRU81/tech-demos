import type { RenderedVisual, SpecTableDocument, VisualDocument } from '../domain/types.ts'
import { PNG_HEIGHT, PNG_WIDTH } from '../domain/types.ts'
import { tableHtmlFragment, tableMarkdown } from '../renderer/table.ts'

export function standaloneHtmlFile(visual: RenderedVisual): string {
  return visual.html
}

export function svgFile(visual: RenderedVisual): string {
  return visual.svg
}

export function markdownReport(doc: VisualDocument, visual: RenderedVisual): string {
  const embed =
    doc.family === 'native-table'
      ? `${tableMarkdown(doc)}\n\nHTML-фрагмент для вставки:\n\n\`\`\`html\n${tableHtmlFragment(doc)}\n\`\`\``
      : `![${doc.title}](visuals/01_${visual.slug}.png)`
  return `# ${doc.title}\n\n${embed}\n\n*Источники: ${doc.sources}*\n`
}

export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  triggerDownload(filename, blob)
}

export async function rasterizeSvg(svg: string): Promise<Blob> {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const image = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = PNG_WIDTH
    canvas.height = PNG_HEIGHT
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas 2D недоступен.')
    }
    context.drawImage(image, 0, 0, PNG_WIDTH, PNG_HEIGHT)
    const png = await canvasToBlob(canvas)
    return png
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function downloadPng(visual: RenderedVisual): Promise<void> {
  const png = await rasterizeSvg(visual.svg)
  triggerDownload(`01_${visual.slug}.png`, png)
}

function triggerDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('SVG не удалось растеризовать.'))
    image.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('PNG не собрался.'))
        return
      }
      resolve(blob)
    }, 'image/png')
  })
}

export function nativeTableClipboard(doc: SpecTableDocument): { markdown: string; html: string } {
  return {
    markdown: tableMarkdown(doc),
    html: tableHtmlFragment(doc),
  }
}
