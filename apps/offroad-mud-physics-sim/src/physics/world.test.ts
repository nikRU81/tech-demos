import { describe, expect, test } from 'vitest'
import { splitAxleTorque } from './drivetrain.ts'
import { evaluateContact, effectiveMu, weatherWetness } from './soil.ts'
import {
  clampTravel,
  equilibriumCompression,
  MAX_TRAVEL,
  springDamperForce,
} from './suspension.ts'
import { carveRut, createFlatTerrain, createSplitTerrain, heightAt } from './terrain.ts'
import {
  createWorld,
  runFor,
  setCenterLock,
  setDriveMode,
  setInput,
  setRearLock,
  setTirePressure,
  setTransfer,
  snapshot,
  stepWorld,
} from './world.ts'

describe('давление в шинах на глубокой грязи', () => {
  test('снижение давления уменьшает осадку и поднимает тягу', () => {
    const high = evaluateContact({
      biome: 'mud',
      pressureBar: 2.4,
      loadN: 5400,
      wetness: 0.2,
      slip: 0.22,
      slipAngle: 0.02,
    })
    const low = evaluateContact({
      biome: 'mud',
      pressureBar: 0.9,
      loadN: 5400,
      wetness: 0.2,
      slip: 0.22,
      slipAngle: 0.02,
    })
    expect(low.sinkageM).toBeLessThan(high.sinkageM)
    expect(low.mu).toBeGreaterThan(high.mu)
    expect(Math.abs(low.tractionN)).toBeGreaterThan(Math.abs(high.tractionN))
  })
})

describe('влажная погода', () => {
  test('ливень снижает эффективный коэффициент μ', () => {
    const dry = effectiveMu('mud', weatherWetness('clear'))
    const storm = effectiveMu('mud', weatherWetness('storm'))
    expect(storm).toBeLessThan(dry)
    expect(storm).toBeLessThan(effectiveMu('rock', weatherWetness('storm')))
  })
})

describe('блокировка дифференциала', () => {
  test('заблокированный мост отдаёт больше момента колесу на камне', () => {
    const open = splitAxleTorque(800, 'open', { left: 18, right: 4 }, { left: 0.28, right: 0.9 })
    const locked = splitAxleTorque(800, 'locked', { left: 18, right: 4 }, { left: 0.28, right: 0.9 })
    expect(open.left).toBeCloseTo(open.right, 6)
    expect(locked.right).toBeGreaterThan(locked.left)
  })

  test('на разделённом покрытии блокировка снижает разницу пробуксовки', () => {
    const openWorld = createWorld(
      { driveMode: 'manual', transfer: '4H', centerLock: 'open', rearLock: 'open' },
      createSplitTerrain(),
    )
    const lockedWorld = createWorld(
      { driveMode: 'manual', transfer: '4H', centerLock: 'locked', rearLock: 'locked' },
      createSplitTerrain(),
    )
    setDriveMode(openWorld, 'manual')
    setDriveMode(lockedWorld, 'manual')
    setTransfer(openWorld, '4H')
    setTransfer(lockedWorld, '4H')
    setCenterLock(lockedWorld, 'locked')
    setRearLock(lockedWorld, 'locked')
    setInput(openWorld, { throttle: 0.85, brake: 0, steer: 0 })
    setInput(lockedWorld, { throttle: 0.85, brake: 0, steer: 0 })
    runFor(openWorld, 1.4)
    runFor(lockedWorld, 1.4)
    const openSnap = snapshot(openWorld)
    const lockedSnap = snapshot(lockedWorld)
    const openDelta = Math.abs(openSnap.wheels[2].slipPct - openSnap.wheels[3].slipPct)
    const lockedDelta = Math.abs(lockedSnap.wheels[2].slipPct - lockedSnap.wheels[3].slipPct)
    expect(openDelta).toBeGreaterThan(8)
    expect(lockedDelta).toBeLessThan(openDelta)
    expect(lockedSnap.speedKmh).toBeGreaterThan(openSnap.speedKmh)
  })

  test('межосевая блокировка не запирает передний дифференциал', () => {
    const world = createWorld(
      { driveMode: 'manual', transfer: '4H', centerLock: 'locked', rearLock: 'open' },
      createSplitTerrain(),
    )
    setDriveMode(world, 'manual')
    setTransfer(world, '4H')
    setCenterLock(world, 'locked')
    setInput(world, { throttle: 0.8, brake: 0, steer: 0 })
    runFor(world, 0.4)
    expect(world.wheels.FL.driveTorque).toBeCloseTo(world.wheels.FR.driveTorque, 5)
  })
})

describe('руление', () => {
  test('отрицательный угол руля уводит машину влево', () => {
    const world = createWorld({ driveMode: 'manual', transfer: '4H' }, createFlatTerrain('rock', 0))
    setDriveMode(world, 'manual')
    setInput(world, { throttle: 0.7, brake: 0, steer: -1 })
    runFor(world, 1.6)
    expect(world.position.x).toBeLessThan(-0.4)
  })
})

describe('колея', () => {
  test('проход колеса опускает высоту поля вдоль следа', () => {
    const field = createFlatTerrain('mud', 0)
    const before = heightAt(field, 0, 0)
    carveRut(field, 0, 0, 0.28, 0.06, 0.7)
    expect(heightAt(field, 0, 0)).toBeLessThan(before)
    expect(heightAt(field, 1.4, 0)).toBeCloseTo(before, 5)
  })

  test('машина в грязи оставляет колею на высотном поле', () => {
    const world = createWorld({ driveMode: 'manual', course: 'mudGully' }, createFlatTerrain('mud', 0))
    setInput(world, { throttle: 0.8, brake: 0, steer: 0 })
    const start = heightAt(world.terrain, world.wheels.RL.contact.x, world.wheels.RL.contact.z)
    runFor(world, 1.6)
    const contact = snapshot(world).wheels[2].contact
    expect(heightAt(world.terrain, contact.x, contact.z)).toBeLessThan(start)
  })
})

describe('подвеска', () => {
  test('равновесие пружины совпадает с нагрузкой на колесо', () => {
    const x = equilibriumCompression(2180, 1)
    expect(x).toBeGreaterThan(0.06)
    expect(x).toBeLessThan(0.14)
    const force = springDamperForce(x, 0, 1)
    expect(force).toBeCloseTo((2180 * 9.81) / 4, 0)
  })

  test('ход подвески ограничен упором', () => {
    expect(clampTravel(0.9)).toBe(MAX_TRAVEL)
    expect(clampTravel(-0.2)).toBe(0)
    const bump = springDamperForce(MAX_TRAVEL + 0.04, 0, 1)
    const atStop = springDamperForce(MAX_TRAVEL, 0, 1)
    expect(bump).toBeGreaterThan(atStop)
  })

  test('неположительный шаг не двигает машину назад', () => {
    const world = createWorld({ driveMode: 'manual' }, createFlatTerrain('dry', 0))
    const y = world.position.y
    const time = world.time
    stepWorld(world, -0.04)
    stepWorld(world, 0)
    expect(world.time).toBe(time)
    expect(world.position.y).toBe(y)
  })

  test('машина на ровном грунте выходит к устойчивой высоте', () => {
    const world = createWorld({ driveMode: 'manual' }, createFlatTerrain('dry', 0))
    setInput(world, { throttle: 0, brake: 1, steer: 0 })
    runFor(world, 2.2)
    const snap = snapshot(world)
    expect(snap.position.y).toBeGreaterThan(0.45)
    expect(snap.position.y).toBeLessThan(1.3)
    for (const wheel of snap.wheels) {
      expect(wheel.travelMm).toBeGreaterThan(40)
      expect(wheel.travelMm).toBeLessThanOrEqual(MAX_TRAVEL * 1000 + 1)
    }
  })
})

describe('давление в живой модели', () => {
  test('снижение давления на грязи уменьшает среднюю осадку', () => {
    const high = createWorld({ driveMode: 'manual', tirePressureBar: 2.5 }, createFlatTerrain('mud', 0))
    const low = createWorld({ driveMode: 'manual', tirePressureBar: 0.9 }, createFlatTerrain('mud', 0))
    setTirePressure(high, 2.5)
    setTirePressure(low, 0.9)
    setInput(high, { throttle: 0.2, brake: 0, steer: 0 })
    setInput(low, { throttle: 0.2, brake: 0, steer: 0 })
    runFor(high, 1.2)
    runFor(low, 1.2)
    expect(snapshot(low).rutDepthCm).toBeLessThan(snapshot(high).rutDepthCm)
  })
})
