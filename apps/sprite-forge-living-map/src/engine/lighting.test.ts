import { expect, test } from 'bun:test'
import { shade, sunFromDay } from './lighting'

test('noon sun points upward and night ambient is darker', () => {
  const noon = sunFromDay(0.5)
  const midnight = sunFromDay(0)
  expect(noon.sun[2]).toBeGreaterThan(midnight.sun[2])
  expect(noon.ambient[0]).toBeGreaterThan(midnight.ambient[0])
})

test('a surface facing the sun is brighter than one facing away', () => {
  const light = {
    sun: [0, 0, 1] as [number, number, number],
    sunColor: [1, 1, 1] as [number, number, number],
    ambient: [0.1, 0.1, 0.1] as [number, number, number],
    floods: [],
    flash: 0,
    flashAt: [0, 0] as [number, number],
  }
  const front = shade([0, 0, 1], light, [10, 10])
  const back = shade([0, 0, -1], light, [10, 10])
  expect(front[0]).toBeGreaterThan(back[0])
})
