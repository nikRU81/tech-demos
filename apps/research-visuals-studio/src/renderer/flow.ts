import type { FlowDocument, FlowNode, RenderOptions } from '../domain/types.ts'
import { escapeHtml, escapeXml } from './escape.ts'
import { palette, type Palette } from './tokens.ts'
import { standaloneHtml, svgRoot } from './document.ts'

const NODE_W = 132
const NODE_H = 54

export function renderFlow(doc: FlowDocument, options: RenderOptions): { html: string; svg: string } {
  const colors = palette(options.ground, options.accent)
  const inner = flowSvg(doc, colors, options.subtraction === 'before')
  const svg = svgRoot(colors, inner, escapeXml(doc.title))
  const canvasSvg = svgRoot(colors, inner)

  if (options.subtraction === 'before') {
    const html = standaloneHtml({
      title: doc.title,
      palette: colors,
      noisy: true,
      body: `<div class="slide"><div class="card">
        <div class="kicker">PIPELINE VIEW</div>
        <h1>${escapeHtml(doc.title.toUpperCase())}</h1>
        <div class="legend"><span><i class="swatch" style="background:#2563eb"></i>Поток</span><span><i class="swatch" style="background:#f59e0b"></i>Слияние</span></div>
        ${canvasSvg}
      </div></div>`,
    })
    return { html, svg }
  }

  const html = standaloneHtml({
    title: doc.title,
    palette: colors,
    noisy: false,
    body: `<div class="ground" data-family="architecture-flow">
      <h1>${escapeHtml(doc.title)}</h1>
      ${canvasSvg}
    </div>`,
  })
  return { html, svg }
}

function flowSvg(doc: FlowDocument, colors: Palette, noisy: boolean): string {
  const nodes = new Map(doc.nodes.map((node) => [node.id, node]))
  const edges = doc.edges
    .map((edge) => {
      const from = nodes.get(edge.from)
      const to = nodes.get(edge.to)
      if (!from || !to) {
        return ''
      }
      return edgeSvg(from, to, edge.label, colors, noisy)
    })
    .join('\n')
  const nodeMarkup = doc.nodes.map((node) => nodeSvg(node, colors, noisy)).join('\n')
  return `<defs>
    <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L8 4 L0 8 Z" fill="${colors.ink}"/>
    </marker>
  </defs>
  ${edges}
  ${nodeMarkup}`
}

function nodeSvg(node: FlowNode, colors: Palette, noisy: boolean): string {
  const stroke = noisy ? '#2563eb' : colors.ink
  const fill = noisy ? '#eff6ff' : colors.ground
  return `<g data-node="${node.id}">
    <rect x="${node.x}" y="${node.y}" width="${NODE_W}" height="${NODE_H}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>
    <text data-direct-label="true" x="${node.x + 10}" y="${node.y + 22}" fill="${colors.ink}" font-size="12">${escapeXml(node.label)}</text>
    <text data-direct-label="true" data-metric="${node.id}" x="${node.x + 10}" y="${node.y + 40}" fill="${colors.accent}" font-size="12" style="font-variant-numeric:tabular-nums">${escapeXml(node.metric)}</text>
  </g>`
}

function edgeSvg(from: FlowNode, to: FlowNode, label: string, colors: Palette, noisy: boolean): string {
  const x1 = from.x + NODE_W
  const y1 = from.y + NODE_H / 2
  const x2 = to.x
  const y2 = to.y + NODE_H / 2
  const vertical = Math.abs(from.x - to.x) < 8
  const path = vertical
    ? `M ${from.x + NODE_W / 2} ${from.y} L ${to.x + NODE_W / 2} ${to.y + NODE_H}`
    : `M ${x1} ${y1} L ${x2} ${y2}`
  const lx = vertical ? from.x + NODE_W / 2 + 8 : (x1 + x2) / 2 - 18
  const ly = vertical ? (from.y + to.y + NODE_H) / 2 : y1 - 10
  const halo = noisy ? 'none' : colors.ground
  return `<g data-edge="${from.id}-${to.id}">
    <path d="${path}" fill="none" stroke="${colors.ink}" stroke-width="1.1" marker-end="url(#arrow)"/>
    <rect x="${lx - 4}" y="${ly - 11}" width="${Math.max(36, label.length * 7)}" height="14" fill="${halo}"/>
    <text data-direct-label="true" x="${lx}" y="${ly}" fill="${colors.secondary}" font-size="11">${escapeXml(label)}</text>
  </g>`
}
