import { describe, expect, it } from 'vitest'
import { LIDAR_CUTAWAY } from '../data/presets.ts'
import {
  labelsOverlap,
  labelsStayInMargins,
  layoutCallouts,
  targetsStayOnSubject,
} from './cutawayGeometry.ts'

describe('cutaway callout geometry', () => {
  it('places preset labels in open margins without overlap', () => {
    const laid = layoutCallouts(LIDAR_CUTAWAY.callouts)
    expect(laid).toHaveLength(LIDAR_CUTAWAY.callouts.length)
    expect(labelsStayInMargins(laid)).toBe(true)
    expect(labelsOverlap(laid)).toBe(false)
    expect(targetsStayOnSubject(LIDAR_CUTAWAY.callouts)).toBe(true)
  })

  it('detects overlapping boxes after a colliding edit', () => {
    const laid = layoutCallouts(LIDAR_CUTAWAY.callouts)
    const collided = laid.map((item, index) =>
      index === 1 ? { ...item, box: { ...laid[0].box } } : item,
    )
    expect(labelsOverlap(collided)).toBe(true)
  })
})
