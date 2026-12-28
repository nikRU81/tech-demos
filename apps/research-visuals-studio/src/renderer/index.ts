import type { RenderOptions, RenderedVisual, VisualDocument } from '../domain/types.ts'
import { renderCutaway } from './cutaway.ts'
import { renderFlow } from './flow.ts'
import { renderProse } from './prose.ts'
import { renderSmallMultiples } from './smallMultiples.ts'
import { renderTable } from './table.ts'

export function renderVisual(doc: VisualDocument, options: RenderOptions): RenderedVisual {
  const rendered = renderFamily(doc, options)
  return {
    html: rendered.html,
    svg: rendered.svg,
    slug: doc.slug,
    family: doc.family,
  }
}

function renderFamily(doc: VisualDocument, options: RenderOptions): { html: string; svg: string } {
  switch (doc.family) {
    case 'hardware-cutaway':
      return renderCutaway(doc, options)
    case 'svg-small-multiples':
      return renderSmallMultiples(doc, options)
    case 'architecture-flow':
      return renderFlow(doc, options)
    case 'native-table':
      return renderTable(doc, options)
    case 'skip-prose-only':
      return renderProse(doc, options)
    default: {
      const exhaustive: never = doc
      return exhaustive
    }
  }
}

export { layoutCallouts, labelsOverlap, labelsStayInMargins } from './cutawayGeometry.ts'
export { tableHtmlFragment, tableMarkdown } from './table.ts'
