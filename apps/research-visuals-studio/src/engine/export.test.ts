import { describe, expect, it } from 'vitest'
import { LIDAR_CUTAWAY, LIDAR_TABLE } from '../data/presets.ts'
import { renderVisual } from '../renderer/index.ts'
import { markdownReport, standaloneHtmlFile } from './export.ts'

const options = { ground: 'editorial' as const, accent: 'navy' as const, subtraction: 'after' as const }

describe('standalone export', () => {
  it('builds self-contained HTML with tabular-nums and no external http(s) assets', () => {
    const visual = renderVisual(LIDAR_CUTAWAY, options)
    const html = standaloneHtmlFile(visual)
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
    expect(html).toContain('tabular-nums')
    const stripped = html
      .replaceAll('http://www.w3.org/2000/svg', '')
      .replaceAll('http://www.w3.org/1999/xhtml', '')
    expect(stripped).not.toMatch(/https?:\/\//)
    expect(html).toContain('<svg')
  })

  it('writes a markdown report with an italic sources line', () => {
    const visual = renderVisual(LIDAR_TABLE, options)
    const markdown = markdownReport(LIDAR_TABLE, visual)
    expect(markdown).toContain('| Параметр | Значение |')
    expect(markdown).toContain('*Источники:')
  })
})
