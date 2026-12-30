import {spawn} from "node:child_process"
import {mkdtemp, writeFile, rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import process from "node:process"
import {KantiError, wav} from "./core.js"

export async function play(render) {
  const audio = wav(await render())
  if (process.platform === "darwin") {
    const dir = await mkdtemp(join(tmpdir(), "kanti-"))
    try {
      const path = join(dir, "speech.wav")
      await writeFile(path, audio)
      return await player("afplay", [path])
    } finally { await rm(dir, {recursive: true}) }
  }
  const [program, ...args] =
    process.platform === "win32" ? ["powershell.exe", "-NoProfile", "-Command",
      "$s = New-Object IO.MemoryStream; [Console]::OpenStandardInput().CopyTo($s); $s.Position=0; (New-Object Media.SoundPlayer $s).PlaySync()"] :
    ["aplay", "-q"]
  return player(program, args, audio)
}

function player(program, args, audio) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {stdio: ["pipe", "ignore", "inherit"]})
    const fail = e => reject(new KantiError("AUDIO", program + ": " + e))
    child.on("error", fail)
    child.stdin.on("error", fail)
    child.on("close", code => code === 0 ? resolve() : fail("playback failed"))
    child.stdin.end(audio)
  })
}
