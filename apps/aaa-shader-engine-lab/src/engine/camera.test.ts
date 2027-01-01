import { describe, expect, test } from 'bun:test'
import { FreeCamera } from './camera'

const home = {
  position: [0, 2, 6] as [number, number, number],
  target: [0, 0, 0] as [number, number, number],
  fovY: 0.7,
}

describe('FreeCamera', () => {
  test('setFrom reconstructs the home pose', () => {
    const cam = new FreeCamera(home)
    const pose = cam.camera
    expect(pose.position[0]).toBeCloseTo(0, 5)
    expect(pose.position[1]).toBeCloseTo(2, 5)
    expect(pose.position[2]).toBeCloseTo(6, 5)
  })

  test('reset restores the home distance after dolly', () => {
    const cam = new FreeCamera(home)
    cam.dolly(0.8)
    expect(cam.dist).not.toBeCloseTo(cam.baseDist)
    cam.reset()
    expect(cam.camera.position[2]).toBeCloseTo(6, 5)
  })

  test('W moves the target along the flattened forward axis', () => {
    const cam = new FreeCamera(home)
    cam.keys.add('KeyW')
    cam.update(0.5)
    expect(cam.target[2]).toBeLessThan(0)
  })
})
