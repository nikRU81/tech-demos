import { join } from "node:path"
import type { CompiledGroups, CompiledIndex, CompiledNotes } from "../src/data/types"
import type { GispSource } from "../src/engine/gisp"

const dataDir = join(import.meta.dir, "../public/data")

export async function loadCompiled() {
  const index = (await Bun.file(join(dataDir, "index.json")).json()) as CompiledIndex
  const groups = (await Bun.file(join(dataDir, "groups.json")).json()) as CompiledGroups
  const notes = (await Bun.file(join(dataDir, "notes.json")).json()) as CompiledNotes
  const rules = (await Bun.file(join(dataDir, "rules.json")).json()) as {
    gisp: GispSource
    memo: string
  }
  return { index, groups, notes, rules }
}
