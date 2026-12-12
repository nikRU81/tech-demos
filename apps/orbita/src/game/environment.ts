import type { Flight } from './flight'

export function environment(s: Flight | null) {
  const cabin = s?.cabin
  return {
    battery: Math.max(0, cabin?.battery ?? 100),
    temp: cabin?.temp ?? 21,
    pressure: cabin?.pressure ?? 101.2,
    load: s?.loadG ?? 1,
  }
}

export function gameAsset(path: string) {
  const assets = (globalThis as { orbitaFiles?: Record<string, string> }).orbitaFiles
  return assets?.[path] ?? path
}
