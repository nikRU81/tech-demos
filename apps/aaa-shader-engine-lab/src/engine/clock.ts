export type ClockState = {
  t: number
  duration: number
  fps: number
  playing: boolean
  speed: number
}

export class DeterministicClock {
  t: number
  duration: number
  fps: number
  playing: boolean
  speed: number

  constructor(duration: number, fps = 60, t = 0) {
    this.duration = duration
    this.fps = fps
    this.t = wrapTime(t, duration)
    this.playing = true
    this.speed = 1
  }

  snapshot(): ClockState {
    return {
      t: this.t,
      duration: this.duration,
      fps: this.fps,
      playing: this.playing,
      speed: this.speed,
    }
  }

  seek(t: number): void {
    this.t = wrapTime(t, this.duration)
  }

  setDuration(duration: number): void {
    this.duration = duration
    this.t = wrapTime(this.t, duration)
  }

  play(): void {
    this.playing = true
  }

  pause(): void {
    this.playing = false
  }

  toggle(): void {
    this.playing = !this.playing
  }

  step(frames: number): void {
    this.playing = false
    this.t = wrapTime(this.t + frames / this.fps, this.duration)
  }

  advance(dt: number): void {
    if (!this.playing) return
    this.t = wrapTime(this.t + dt * this.speed, this.duration)
  }
}

export function wrapTime(t: number, duration: number): number {
  if (duration <= 0) return 0
  const wrapped = t % duration
  return wrapped < 0 ? wrapped + duration : wrapped
}

export function frameIndex(t: number, fps: number): number {
  return Math.round(t * fps)
}
