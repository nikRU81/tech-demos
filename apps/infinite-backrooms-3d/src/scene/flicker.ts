import { hashString } from '../world/rng'

export function fluorescentFlicker(lightId: string, timeSec: number, lightsOn: boolean): number {
  if (!lightsOn) {
    return 0.04
  }
  const h = hashString(lightId)
  const phase = (h % 1000) / 1000
  const slow = 0.9 + 0.1 * Math.sin(timeSec * (6.2 + phase * 2) + phase * 12)
  const buzz = ((h >>> 4) % 97) / 97
  const drop = Math.sin(timeSec * 37 + buzz * 20) > 0.985 ? 0.35 : 1
  return slow * drop
}
