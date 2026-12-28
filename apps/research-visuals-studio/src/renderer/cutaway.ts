import type { CutawayDocument, LaidOutCallout, LayerId, RenderOptions } from '../domain/types.ts'
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../domain/types.ts'
import { layoutCallouts, leaderPath } from './cutawayGeometry.ts'
import { escapeHtml, escapeXml } from './escape.ts'
import { palette, type Palette } from './tokens.ts'
import { standaloneHtml, svgRoot } from './document.ts'

export function renderCutaway(doc: CutawayDocument, options: RenderOptions): { html: string; svg: string } {
  const colors = palette(options.ground, options.accent)
  const laid = layoutCallouts(doc.callouts)
  const visible = new Set(doc.layers.filter((layer) => layer.visible).map((layer) => layer.id))
  const drawing = cutawayDrawing(colors, visible)
  const leaders = laid
    .map(
      (item) =>
        `<path d="${leaderPath(item)}" fill="none" stroke="${colors.hairline}" stroke-width="1"/>
         <circle cx="${item.target.x}" cy="${item.target.y}" r="2.4" fill="${colors.accent}"/>`,
    )
    .join('\n')

  const svgLabels = laid
    .map(
      (item) =>
        `<text data-direct-label="true" x="${item.labelX}" y="${item.labelY + 14}" fill="${colors.ink}" font-size="12">${escapeXml(item.label)}</text>
         <text x="${item.labelX}" y="${item.labelY + 28}" fill="${colors.secondary}" font-size="11">${escapeXml(item.detail)}</text>`,
    )
    .join('\n')

  const svg = svgRoot(
    colors,
    `${drawing}
     ${leaders}
     ${svgLabels}`,
    escapeXml(doc.title),
  )

  if (options.subtraction === 'before') {
    const html = standaloneHtml({
      title: doc.title,
      palette: colors,
      noisy: true,
      body: `<div class="slide"><div class="card">
        <div class="kicker">HARDWARE ANATOMY</div>
        <h1>${escapeHtml(doc.title.toUpperCase())}</h1>
        <div class="legend"><span><i class="swatch" style="background:#2563eb"></i>Оптика</span><span><i class="swatch" style="background:#f59e0b"></i>DSP</span></div>
        ${svgRoot(colors, drawing)}
      </div></div>`,
    })
    return { html, svg }
  }

  const htmlLabels = laid.map((item) => htmlCallout(item, colors)).join('\n')
  const html = standaloneHtml({
    title: doc.title,
    palette: colors,
    noisy: false,
    body: `<div class="ground" data-family="hardware-cutaway">
      <h1>${escapeHtml(doc.title)}</h1>
      ${svgRoot(colors, `${drawing}\n${leaders}`)}
      ${htmlLabels}
    </div>`,
  })
  return { html, svg }
}

function htmlCallout(item: LaidOutCallout, colors: Palette): string {
  return `<div data-direct-label="true" style="position:absolute;left:${item.labelX}px;top:${item.labelY}px;width:168px;color:${colors.ink};font:500 12px/1.25 Helvetica, Arial, sans-serif;font-variant-numeric:tabular-nums;">
    <div>${escapeHtml(item.label)}</div>
    <div class="sub">${escapeHtml(item.detail)}</div>
  </div>`
}

function layerOn(visible: Set<LayerId>, id: LayerId): boolean {
  return visible.has(id)
}

function cutawayDrawing(colors: Palette, visible: Set<LayerId>): string {
  const ink = colors.ink
  const hair = colors.hairline
  const mute = colors.mute
  const accent = colors.accent
  const parts: string[] = []

  parts.push(`<g data-subject="hv-l1">`)

  if (layerOn(visible, 'housing')) {
    parts.push(`<g data-layer="housing">
      <rect x="268" y="148" width="392" height="344" rx="18" fill="none" stroke="${ink}" stroke-width="1.6"/>
      <rect x="280" y="160" width="368" height="320" rx="12" fill="none" stroke="${hair}" stroke-width="1"/>
      <circle cx="292" cy="176" r="3" fill="none" stroke="${mute}" stroke-width="1"/>
      <circle cx="636" cy="176" r="3" fill="none" stroke="${mute}" stroke-width="1"/>
      <circle cx="292" cy="464" r="3" fill="none" stroke="${mute}" stroke-width="1"/>
      <circle cx="636" cy="464" r="3" fill="none" stroke="${mute}" stroke-width="1"/>
    </g>`)
  }

  if (layerOn(visible, 'optics')) {
    parts.push(`<g data-layer="optics">
      <rect x="280" y="214" width="28" height="168" fill="none" stroke="${ink}" stroke-width="1.2"/>
      <path d="M286 222 L302 236 L286 250 L302 264 L286 278 L302 292 L286 306 L302 320 L286 334 L302 348 L286 362" fill="none" stroke="${hair}" stroke-width="1"/>
      <line x1="308" y1="230" x2="348" y2="248" stroke="${hair}" stroke-width="1"/>
      <line x1="308" y1="366" x2="348" y2="348" stroke="${hair}" stroke-width="1"/>
    </g>`)
  }

  if (layerOn(visible, 'emitter')) {
    const diodes = Array.from({ length: 8 }, (_, index) => {
      const y = 236 + index * 10
      return `<rect x="352" y="${y}" width="34" height="6" fill="${accent}" fill-opacity="0.88"/>`
    }).join('')
    parts.push(`<g data-layer="emitter">
      <rect x="344" y="226" width="52" height="96" fill="none" stroke="${ink}" stroke-width="1.2"/>
      ${diodes}
      <text x="400" y="246" fill="${colors.secondary}" font-size="10">VCSEL</text>
    </g>`)
  }

  parts.push(`<g data-layer="receiver">
    <rect x="344" y="332" width="52" height="52" fill="none" stroke="${ink}" stroke-width="1.2"/>
    ${Array.from({ length: 6 }, (_, index) => `<circle cx="${356 + (index % 3) * 14}" cy="${348 + Math.floor(index / 3) * 18}" r="4" fill="none" stroke="${ink}" stroke-width="1"/>`).join('')}
  </g>`)

  if (layerOn(visible, 'dsp')) {
    parts.push(`<g data-layer="dsp">
      <rect x="412" y="418" width="196" height="58" fill="none" stroke="${ink}" stroke-width="1.2"/>
      <rect x="424" y="430" width="48" height="34" fill="none" stroke="${hair}" stroke-width="1"/>
      <rect x="484" y="430" width="48" height="34" fill="none" stroke="${hair}" stroke-width="1"/>
      <rect x="544" y="430" width="48" height="34" fill="none" stroke="${accent}" stroke-width="1.2"/>
      <line x1="412" y1="418" x2="396" y2="384" stroke="${hair}" stroke-width="1"/>
    </g>`)
  }

  if (layerOn(visible, 'heatsink')) {
    const fins = Array.from({ length: 11 }, (_, index) => {
      const x = 668 + index * 6
      return `<line x1="${x}" y1="188" x2="${x}" y2="452" stroke="${ink}" stroke-width="1.2"/>`
    }).join('')
    parts.push(`<g data-layer="heatsink">
      <rect x="660" y="180" width="72" height="280" fill="none" stroke="${ink}" stroke-width="1.2"/>
      ${fins}
    </g>`)
  }

  parts.push(`<line x1="268" y1="512" x2="732" y2="512" stroke="${hair}" stroke-width="1"/>`)
  parts.push(`<text x="268" y="532" fill="${colors.secondary}" font-size="11">HV-L1 · сечение по оптической оси</text>`)
  parts.push(`</g>`)
  return parts.join('\n')
}

export function cutawayCanvasHint(): { width: number; height: number } {
  return { width: CANVAS_WIDTH, height: CANVAS_HEIGHT }
}
