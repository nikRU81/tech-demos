export function summarizeFrames(ms: number[]) {
  const samples = ms.length
  const elapsedMs = ms.reduce((sum, frame) => sum + frame, 0)
  const durations = [...ms].sort((x, y) => x - y)
  const percentile = (p: number) => durations[Math.ceil(p * samples) - 1] ?? 0
  return {
    samples,
    elapsedMs,
    fps: elapsedMs ? Math.round((100000 * samples) / elapsedMs) / 100 : 0,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    worstMs: percentile(1),
    over50Ms: durations.filter((t) => t > 50).length,
  }
}
