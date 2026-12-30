#!/usr/bin/env node
import {writeFile, rename, unlink} from "node:fs/promises"
import {randomUUID} from "node:crypto"
import {say, wav} from "kanti-tts"

try {
  if (process.argv.length !== 4) throw new Error('Usage: kanti-tts "Your text" out.wav')
  const [, , text, target] = process.argv
  const data = wav(await say(text))
  const part = target + "." + randomUUID() + ".part"
  try {
    await writeFile(part, data, {flag: "wx"})
    await rename(part, target)
  } catch (err) {
    if (err.code !== "EEXIST") await unlink(part).catch(() => {})
    throw err
  }
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
}
