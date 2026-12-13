import type { Session } from './game/session'

export function broadcast(game: Session): void
declare global {
  interface Window {
    tvReady(game: Session): void
    tvFrame(game: Session, delta: number): void
  }
}
