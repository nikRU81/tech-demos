import mammoth from 'mammoth'
import type { IncomingFormat } from './corpus'

export async function parseIncoming(
  format: IncomingFormat,
  data: ArrayBuffer,
): Promise<string> {
  switch (format) {
    case 'txt':
      return new TextDecoder('utf-8').decode(data)
    case 'docx': {
      const result =
        typeof Buffer !== 'undefined'
          ? await mammoth.extractRawText({ buffer: Buffer.from(data) })
          : await mammoth.extractRawText({ arrayBuffer: data })
      return result.value
    }
    case 'pdf':
      return parsePdf(data)
    default: {
      const exhaustive: never = format
      throw new Error(`неизвестный формат: ${String(exhaustive)}`)
    }
  }
}

async function parsePdf(data: ArrayBuffer): Promise<string> {
  const inBrowser = typeof window !== 'undefined'
  const pdfjs = inBrowser
    ? await import('pdfjs-dist')
    : await import('pdfjs-dist/legacy/build/pdf.mjs')
  if (inBrowser) {
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  }
  const loading = pdfjs.getDocument({
    data: new Uint8Array(data),
    useWorkerFetch: false,
    isEvalSupported: false,
    useSystemFonts: true,
  })
  const pdf = await loading.promise
  const pages: string[] = []
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const content = await page.getTextContent()
    const line = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
    pages.push(line)
  }
  return pages.join('\n')
}
