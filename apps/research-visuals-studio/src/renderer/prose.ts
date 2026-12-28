import type { ProseDocument, RenderOptions } from '../domain/types.ts'
import { escapeHtml, escapeXml } from './escape.ts'
import { palette } from './tokens.ts'
import { standaloneHtml, svgRoot } from './document.ts'

export function renderProse(doc: ProseDocument, options: RenderOptions): { html: string; svg: string } {
  const colors = palette(options.ground, options.accent)
  const svg = svgRoot(
    colors,
    `<text x="48" y="80" fill="${colors.ink}" font-size="20">${escapeXml(doc.title)}</text>
     <foreignObject x="48" y="110" width="860" height="400">
       <p xmlns="http://www.w3.org/1999/xhtml" style="font: 16px/1.5 Helvetica, Arial, sans-serif; color: ${colors.ink};">${escapeHtml(doc.body)}</p>
     </foreignObject>`,
  )
  const html = standaloneHtml({
    title: doc.title,
    palette: colors,
    noisy: options.subtraction === 'before',
    body:
      options.subtraction === 'before'
        ? `<div class="slide"><div class="card"><div class="kicker">NOTES</div><h1>${escapeHtml(doc.title.toUpperCase())}</h1><p>${escapeHtml(doc.body)}</p></div></div>`
        : `<div class="ground" data-family="skip-prose-only"><h1>${escapeHtml(doc.title)}</h1><p data-direct-label="true" class="sub" style="margin:18px 36px;max-width:720px;color:${colors.ink};font-size:16px;line-height:1.5">${escapeHtml(doc.body)}</p></div>`,
  })
  return { html, svg }
}
