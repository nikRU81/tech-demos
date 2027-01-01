import { useEffect, useRef, useState } from 'react'
import type { BBox } from './engine/types'
import { loadPdf, renderPage } from './pdf'

type Overlay = {
  bbox: BBox
  tone: 'hit' | 'row' | 'cell'
}

type Props = {
  source: string | ArrayBuffer | null
  page: number
  overlays: Overlay[]
  onPages: (pages: number) => void
}

type LoadedPdf = Awaited<ReturnType<typeof loadPdf>>

export function PdfViewer({ source, page, overlays, onPages }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pdfRef = useRef<{ source: string | ArrayBuffer; pdf: LoadedPdf } | null>(null)
  const [size, setSize] = useState({ width: 1, height: 1, pdfWidth: 595, pdfHeight: 842 })
  const [error, setError] = useState<string | null>(null)
  const [paneWidth, setPaneWidth] = useState(720)

  useEffect(() => {
    const node = wrapRef.current
    if (!node) return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width) setPaneWidth(width)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    return () => {
      void pdfRef.current?.pdf.destroy()
      pdfRef.current = null
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function draw() {
      if (!source || !canvasRef.current) return
      try {
        let pdf = pdfRef.current?.source === source ? pdfRef.current.pdf : null
        if (!pdf) {
          pdf = await loadPdf(source)
          if (cancelled) {
            void pdf.destroy()
            return
          }
          void pdfRef.current?.pdf.destroy()
          pdfRef.current = { source, pdf }
        }
        onPages(pdf.numPages)
        const pageProxy = await pdf.getPage(page)
        const pdfWidth = pageProxy.getViewport({ scale: 1 }).width
        const scale = Math.max(0.8, Math.min(1.6, (paneWidth - 8) / pdfWidth))
        const next = await renderPage(pdf, page, canvasRef.current, scale)
        canvasRef.current.style.width = `${next.width}px`
        canvasRef.current.style.height = `${next.height}px`
        if (!cancelled) {
          setSize(next)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Не удалось открыть PDF')
      }
    }
    void draw()
    return () => {
      cancelled = true
    }
  }, [source, page, onPages, paneWidth])

  const scaleX = size.width / size.pdfWidth
  const scaleY = size.height / size.pdfHeight

  return (
    <div ref={wrapRef} className="w-full">
      <div className="relative inline-block bg-[#d9dee6] shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
        {error ? <p className="p-4 text-sm text-red-700">{error}</p> : null}
        <canvas ref={canvasRef} className="block" />
        {overlays.map((overlay, index) => {
          const [x0, top, x1, bottom] = overlay.bbox
          const color =
            overlay.tone === 'cell' ? 'rgba(201,132,42,0.38)' : overlay.tone === 'row' ? 'rgba(46,140,122,0.22)' : 'rgba(56,112,196,0.22)'
          const border = overlay.tone === 'cell' ? '#c9842a' : overlay.tone === 'row' ? '#2e8c7a' : '#3870c4'
          return (
            <div
              key={`${overlay.tone}-${index}`}
              className="pointer-events-none absolute"
              style={{
                left: x0 * scaleX,
                top: top * scaleY,
                width: Math.max(4, (x1 - x0) * scaleX),
                height: Math.max(4, (bottom - top) * scaleY),
                background: color,
                outline: `1.5px solid ${border}`,
              }}
            />
          )
        })}
      </div>
    </div>
  )
}
