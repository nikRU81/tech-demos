import { describe, expect, it } from 'vitest'
import { LIDAR_CUTAWAY, CELL_MULTIPLES } from '../data/presets.ts'
import { layoutCallouts } from '../renderer/cutawayGeometry.ts'
import { renderVisual } from '../renderer/index.ts'
import { auditVisual } from './audit.ts'

const cleanOptions = { ground: 'editorial' as const, accent: 'oxide' as const, subtraction: 'after' as const }

describe('auditVisual', () => {
  it('scores a clean cutaway at 10 of 10', () => {
    const visual = renderVisual(LIDAR_CUTAWAY, cleanOptions)
    const report = auditVisual({
      html: visual.html,
      family: 'hardware-cutaway',
      laidOutCallouts: layoutCallouts(LIDAR_CUTAWAY.callouts),
    })
    expect(report.score).toBe(10)
    expect(report.checks.every((check) => check.pass)).toBe(true)
  })

  it('flags shadows, gradients, dual axes, extra accents, and external URLs', () => {
    const dirty = `<!DOCTYPE html><html><head>
      <style>
        body { background: linear-gradient(#fff, #eee); box-shadow: 0 8px 24px #000; font-variant-numeric: tabular-nums; }
      </style>
      </head><body>
      <h1>СРАВНЕНИЕ ХИМИЙ</h1>
      <div class="legend">LFP</div>
      <svg data-axis="secondary"><line data-axis="left"/><line data-axis="secondary"/></svg>
      <rect fill="#2563EB"/><rect fill="#F59E0B"/>
      <img src="https://example.invalid/chart.png"/>
      </body></html>`
    const report = auditVisual({ html: dirty, family: 'svg-small-multiples' })
    const failed = report.checks.filter((check) => !check.pass).map((check) => check.id)
    expect(failed).toEqual(expect.arrayContaining(['chrome', 'accent', 'direct-labels', 'heading', 'axes', 'self-contained']))
    expect(report.score).toBeLessThan(10)
  })

  it('fails the before-subtraction multiples slide', () => {
    const visual = renderVisual(CELL_MULTIPLES, { ...cleanOptions, subtraction: 'before' })
    const report = auditVisual({ html: visual.html, family: 'svg-small-multiples' })
    expect(report.score).toBeLessThan(10)
    expect(report.checks.find((check) => check.id === 'chrome')?.pass).toBe(false)
  })
})
