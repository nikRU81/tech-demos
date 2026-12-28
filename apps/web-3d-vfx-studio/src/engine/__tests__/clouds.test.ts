import { describe, expect, test } from 'bun:test'
import {
  beerLambertTransmittance,
  computeAtmospherePalette,
  computeSunDirection,
  henyeyGreenstein,
} from '../clouds.ts'

describe('clouds', () => {
  test('sun at zenith points up', () => {
    const dir = computeSunDirection(90, 0)
    expect(dir.y).toBeCloseTo(1, 5)
    expect(dir.x).toBeCloseTo(0, 5)
    expect(dir.z).toBeCloseTo(0, 5)
  })

  test('sun at horizon follows azimuth', () => {
    const east = computeSunDirection(0, 90)
    expect(east.x).toBeCloseTo(1, 5)
    expect(east.y).toBeCloseTo(0, 5)
    const north = computeSunDirection(0, 0)
    expect(north.z).toBeCloseTo(1, 5)
  })

  test('beer-lambert falls with density and distance', () => {
    expect(beerLambertTransmittance(0, 10)).toBe(1)
    const thin = beerLambertTransmittance(0.2, 4)
    const thick = beerLambertTransmittance(0.8, 4)
    expect(thin).toBeGreaterThan(thick)
    expect(thick).toBeGreaterThan(0)
    expect(thick).toBeLessThan(1)
  })

  test('atmosphere palette shifts from night to sunset to day', () => {
    const night = computeAtmospherePalette(-5)
    const sunset = computeAtmospherePalette(6)
    const day = computeAtmospherePalette(45)
    expect(night.night).toBeGreaterThan(sunset.night)
    expect(day.zenith.b).toBeGreaterThan(night.zenith.b)
    expect(sunset.horizon.r).toBeGreaterThan(day.horizon.r)
  })

  test('henyey-greenstein peaks forward', () => {
    expect(henyeyGreenstein(1, 0.7)).toBeGreaterThan(henyeyGreenstein(-1, 0.7))
  })
})
