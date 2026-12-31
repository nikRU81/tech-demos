import { expect, test } from 'bun:test'
import { assetUrl, frameRect, parseActor } from './atlas'

const actor = {
  frameWidth: 34,
  frameHeight: 58,
  anchor: [17, 50],
  directions: ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'],
  idle: { frames: 4, ticks: [34, 5, 30, 5], columns: [0, 1, 2, 3] },
  walk: { frames: 8, ticks: [5, 5, 5, 5, 5, 5, 5, 5], columns: [4, 5, 6, 7, 8, 9, 10, 11] },
  scale: 3,
}

test('parseActor reads the eight direction atlas', () => {
  const parsed = parseActor(actor)
  expect(parsed.directions).toHaveLength(8)
  expect(frameRect(parsed, 'e', 4)).toEqual({ x: 136, y: 116, w: 34, h: 58 })
})

test('asset urls stay under the portal base', () => {
  expect(assetUrl('/sprite-forge-living-map/', 'manifest.json')).toBe('/sprite-forge-living-map/assets/manifest.json')
})
