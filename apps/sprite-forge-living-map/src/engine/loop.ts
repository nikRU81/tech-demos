export const STEP = 1 / 60

export type LoopStats = {
  fps: number
  steps: number
}

export function advanceClock(accum: number, frameDt: number, step: number = STEP): { accum: number; steps: number } {
  const capped = Math.min(frameDt, 0.1)
  let next = accum + capped
  let steps = 0
  while (next >= step && steps < 8) {
    next -= step
    steps += 1
  }
  return { accum: next, steps }
}

export function startLoop(tick: (dt: number) => void, draw: (stats: LoopStats) => void): () => void {
  let accum = 0
  let last = performance.now()
  let frames = 0
  let fps = 0
  let fpsAt = last
  let stepsTotal = 0
  let handle = 0
  let alive = true

  const frame = (now: number) => {
    if (!alive) return
    const dt = (now - last) / 1000
    last = now
    const advanced = advanceClock(accum, dt)
    accum = advanced.accum
    for (let i = 0; i < advanced.steps; i += 1) tick(STEP)
    stepsTotal += advanced.steps
    frames += 1
    if (now - fpsAt >= 500) {
      fps = Math.round((frames * 1000) / (now - fpsAt))
      frames = 0
      fpsAt = now
    }
    draw({ fps, steps: stepsTotal })
    handle = requestAnimationFrame(frame)
  }

  handle = requestAnimationFrame(frame)
  return () => {
    alive = false
    cancelAnimationFrame(handle)
  }
}
