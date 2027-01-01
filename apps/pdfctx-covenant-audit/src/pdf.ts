import { getDocument, GlobalWorkerOptions, Util } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PageExtract, PageWord } from './engine/clientIndex'
import { copyPdfBytes } from './pdfBytes'

GlobalWorkerOptions.workerSrc = workerSrc

export async function loadPdf(source: string | ArrayBuffer) {
  const loading = typeof source === 'string' ? getDocument({ url: source }) : getDocument({ data: copyPdfBytes(source) })
  return loading.promise
}

export async function renderPage(
  pdf: Awaited<ReturnType<typeof loadPdf>>,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number,
) {
  const page = await pdf.getPage(pageNumber)
  const viewport = page.getViewport({ scale })
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Нет контекста canvas')
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  await page.render({ canvasContext: context, viewport, canvas }).promise
  return { width: viewport.width, height: viewport.height, pdfWidth: page.getViewport({ scale: 1 }).width, pdfHeight: page.getViewport({ scale: 1 }).height }
}

export async function extractPages(pdf: Awaited<ReturnType<typeof loadPdf>>): Promise<PageExtract[]> {
  const pages: PageExtract[] = []
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    const content = await page.getTextContent()
    const words: PageWord[] = []
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue
      const tx = Util.transform(viewport.transform, item.transform)
      const fontHeight = Math.hypot(item.transform[2], item.transform[3]) || 10
      const width = item.width || item.str.length * fontHeight * 0.5
      const x0 = tx[4]
      const top = tx[5] - fontHeight
      words.push({
        text: item.str.trim(),
        x0,
        top,
        x1: x0 + width,
        bottom: top + fontHeight,
      })
    }
    pages.push({ page: pageNumber, width: viewport.width, height: viewport.height, words })
  }
  return pages
}
