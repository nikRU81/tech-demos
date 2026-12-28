import type { MetricPanel, RenderOptions, SmallMultiplesDocument } from '../domain/types.ts'
import { escapeHtml, escapeXml } from './escape.ts'
import { palette, type Palette } from './tokens.ts'
import { standaloneHtml, svgRoot } from './document.ts'

export function renderSmallMultiples(
  doc: SmallMultiplesDocument,
  options: RenderOptions,
): { html: string; svg: string } {
  const colors = palette(options.ground, options.accent)
  const svgInner = multiplesSvg(doc, colors, options.subtraction === 'before')
  const svg = svgRoot(colors, svgInner, escapeXml(doc.title))
  const canvasSvg = svgRoot(colors, svgInner)

  if (options.subtraction === 'before') {
    const html = standaloneHtml({
      title: doc.title,
      palette: colors,
      noisy: true,
      body: `<div class="slide"><div class="card">
        <div class="kicker">BATTERY BENCHMARK</div>
        <h1>СРАВНЕНИЕ ХИМИЙ ЯЧЕЕК</h1>
        <div class="legend">
          <span><i class="swatch" style="background:#2563eb"></i>LFP</span>
          <span><i class="swatch" style="background:#f59e0b"></i>NMC-811</span>
          <span><i class="swatch" style="background:#10b981"></i>LMFP</span>
          <span><i class="swatch" style="background:#a855f7"></i>Na-ion</span>
        </div>
        ${dualAxisChart(doc)}
      </div></div>`,
    })
    return { html, svg }
  }

  const html = standaloneHtml({
    title: doc.title,
    palette: colors,
    noisy: false,
    body: `<div class="ground" data-family="svg-small-multiples">
      <h1>${escapeHtml(doc.title)}</h1>
      ${canvasSvg}
    </div>`,
  })
  return { html, svg }
}

function multiplesSvg(doc: SmallMultiplesDocument, colors: Palette, noisy: boolean): string {
  const top = 78
  const panelH = 128
  return doc.panels
    .map((panel, index) => panelSvg(panel, doc.focalSeriesId, colors, top + index * panelH, noisy))
    .join('\n')
}

function panelSvg(
  panel: MetricPanel,
  focalId: string,
  colors: Palette,
  top: number,
  noisy: boolean,
): string {
  const max = Math.max(...panel.series.map((item) => item.value), 1)
  const bars = panel.series
    .map((item, index) => {
      const y = top + 28 + index * 22
      const width = Math.max(4, (item.value / max) * 420)
      const focal = item.id === focalId
      const fill = noisy ? ['#2563eb', '#f59e0b', '#10b981', '#a855f7'][index] : focal ? colors.accent : colors.mute
      const labelFill = focal && !noisy ? colors.ink : colors.secondary
      return `<text data-direct-label="true" x="36" y="${y + 11}" fill="${labelFill}" font-size="12">${escapeXml(item.label)}</text>
        <rect x="118" y="${y}" width="${width}" height="12" fill="${fill}"/>
        <text data-direct-label="true" data-metric="${panel.id}-${item.id}" x="${126 + width}" y="${y + 11}" fill="${colors.ink}" font-size="12" style="font-variant-numeric:tabular-nums">${formatValue(item.value)} ${escapeXml(panel.unit)}</text>`
    })
    .join('\n')
  return `<g data-panel="${panel.id}">
    <text x="36" y="${top + 14}" fill="${colors.ink}" font-size="13">${escapeXml(panel.label)}</text>
    <text x="250" y="${top + 14}" fill="${colors.secondary}" font-size="12">${escapeXml(panel.unit)}</text>
    ${bars}
  </g>`
}

function dualAxisChart(doc: SmallMultiplesDocument): string {
  const energy = doc.panels[0]
  const cycle = doc.panels[1]
  const bars = energy.series
    .map((item, index) => {
      const x = 80 + index * 90
      const h = item.value * 0.7
      return `<rect x="${x}" y="${280 - h}" width="36" height="${h}" fill="#2563eb"/>
        <circle cx="${x + 18}" cy="${280 - cycle.series[index].value / 20}" r="5" fill="#f59e0b"/>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="320" data-axis="secondary">
    <line x1="48" y1="24" x2="48" y2="280" stroke="#2563eb" data-axis="left"/>
    <line x1="820" y1="24" x2="820" y2="280" stroke="#f59e0b" data-axis="secondary"/>
    ${bars}
  </svg>`
}

function formatValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',')
}
