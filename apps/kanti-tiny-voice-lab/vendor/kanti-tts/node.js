import {Worker} from "node:worker_threads"
import {play} from "./play.js"
import source from "./voice.js"
import {create} from "./core.js"
export {KantiError, sampleRate, wav} from "./core.js"

function start() {
  return new Worker(source + `
    const port = require("node:worker_threads").parentPort
    run(fn => port.on("message", fn), (v, t) => port.postMessage(v, t))
      .catch(e => port.postMessage(String(e.message)))`, {eval: true, execArgv: []})
}

export const {say, stream, speak} = create(start, play)
