import { summarizeFrames } from '@/kit/performance'
import type { Session } from './session'

export const profiling =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('profile') === '1'

export class FrameBudget {
  private marks: number[] = []
  private elapsed = 0
  private mode = ''
  readonly width = 768

  sample(game: Session, ms: number) {
    const paused = game.menu || (typeof document !== 'undefined' && document.hidden)
    const mode = paused ? '' : game.id + '.' + game.view + (game.flight ? '.flight' : '.selection')
    if (this.mode !== mode) {
      this.mode = mode
      this.marks.length = 0
      this.elapsed = 0
    }
    if (paused || ms <= 0) return
    this.marks.push(ms)
    this.elapsed += ms
    if (this.elapsed < 2800 || this.marks.length < 2) return
    const stats = {
      mode,
      phase: game.flight?.phase,
      subject: game.flight?.focus,
      time: game.flight ? Math.round(game.flight.time * 10) / 10 : undefined,
      rate: game.speed,
      width: game.prefs.quality ? this.width : 672,
      ...summarizeFrames(this.marks),
    }
    this.marks.length = 0
    this.elapsed = 0
    return stats
  }
}
