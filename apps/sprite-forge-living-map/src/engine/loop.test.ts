import { expect, test } from 'bun:test'
import { advanceClock, STEP } from './loop'

test('fixed step consumes whole sixtieths and keeps the remainder', () => {
  const first = advanceClock(0, STEP * 2.5)
  expect(first.steps).toBe(2)
  expect(first.accum).toBeCloseTo(STEP * 0.5, 5)
  const second = advanceClock(first.accum, STEP)
  expect(second.steps).toBe(1)
})
