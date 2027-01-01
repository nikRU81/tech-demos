import { describe, expect, test } from 'bun:test'
import { parseViewerQuery, serializeViewerQuery } from './query'
import { cycleViewMode } from './view-modes'
import { sceneById } from './scenes/registry'

const durationFor = (scene: 'watchmaker' | 'orbital-foundry') =>
  scene === 'watchmaker' ? 24 : 40

describe('viewer query', () => {
  test('reads scene, time and mode from the address', () => {
    const query = parseViewerQuery('?scene=orbital-foundry&t=5&mode=wireframe', durationFor)
    expect(query).toEqual({ scene: 'orbital-foundry', t: 5, mode: 'wireframe' })
  })

  test('falls back when values are unknown', () => {
    const query = parseViewerQuery('?scene=nope&t=abc&mode=clay', durationFor)
    expect(query.scene).toBe('watchmaker')
    expect(query.t).toBe(0)
    expect(query.mode).toBe('final')
  })

  test('serialize round-trips a parsed query', () => {
    const query = parseViewerQuery('?scene=watchmaker&t=1.5&mode=normals', durationFor)
    expect(serializeViewerQuery(query)).toContain('mode=normals')
  })
})

describe('view modes', () => {
  test('cycle wraps from materials back to final', () => {
    expect(cycleViewMode('materials', 1)).toBe('final')
    expect(cycleViewMode('final', -1)).toBe('materials')
  })
})

describe('scenes', () => {
  test('watchmaker build returns a gear train', () => {
    const frame = sceneById('watchmaker').build(1.2)
    expect(frame.items.length).toBeGreaterThan(20)
    expect(frame.background).toBe('workshop')
  })

  test('orbital build returns hull and earth', () => {
    const frame = sceneById('orbital-foundry').build(3)
    expect(frame.items.some((item) => item.material === 'earth')).toBe(true)
    expect(frame.items.some((item) => item.material === 'tile')).toBe(true)
  })
})
