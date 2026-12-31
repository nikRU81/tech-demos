// Bun and Deno provide Web Workers and Node-compatible system players.
import {say} from "./index.js"
import {play} from "./play.js"
export {say, stream, sampleRate, KantiError, wav} from "./index.js"
export function speak(text, seed) {
  return play(() => say(text, seed))
}
