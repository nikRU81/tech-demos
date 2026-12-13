type Values = Record<string, number>
type Key = { frame: number; values: Values; curve: 'spline' }
export type Track = { base: Values; keys: Key[] }

function tangent(keys: Key[], index: number, channel: string) {
  const left = keys[index - 1],
    key = keys[index],
    right = keys[index + 1]
  if (!left || !right) return 0
  const before = (key.values[channel] - left.values[channel]) / (key.frame - left.frame)
  const after = (right.values[channel] - key.values[channel]) / (right.frame - key.frame)
  return before * after <= 0 ? 0 : 2 / (1 / before + 1 / after)
}

export function sample({ keys, base }: Track, frame: number): Values {
  if (!keys.length) return base
  const end = keys.findIndex((key) => key.frame >= frame)
  if (end < 0) return keys[keys.length - 1].values
  const next = keys[end]
  if (end === 0 || next.frame === frame) return next.values
  const prev = keys[end - 1]
  const duration = next.frame - prev.frame
  const u = (frame - prev.frame) / duration
  const result: Values = {}
  for (const name in next.values) {
    const a = prev.values[name]
    const d = next.values[name] - a
    const m = tangent(keys, end - 1, name) * duration
    const n = tangent(keys, end, name) * duration
    result[name] = a + u * (m + u * (3 * d - 2 * m - n + u * (m + n - 2 * d)))
  }
  return result
}
