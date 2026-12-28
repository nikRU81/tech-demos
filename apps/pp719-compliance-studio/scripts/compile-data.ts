import { mkdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import type {
  AppendixRoute,
  CatalogMeta,
  CompiledGroup,
  CompiledGroups,
  CompiledIndex,
  CompiledNotes,
  GroupProduct,
  Note11Row,
  Note29Row,
  Note57Row,
  Note77Row,
  OutOfAppendixExample,
  PointSchedule,
  ScoredItem,
  ScoringModel,
  SearchRecord,
} from "../src/data/types.ts"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const sourceDir = join(root, "data/source")
const outDir = join(root, "public/data")

type RawProduct = {
  codeRaw: string
  codes: { iz: boolean; code: string }[]
  name: string
}

type RawGroup = {
  groupId: string
  section: string
  products: RawProduct[]
  scoringModel: ScoringModel
  route: AppendixRoute
  requirementText: string
  sourceUrl: string
  sourceEdition: string
  legalRef: string
  flagship?: boolean
  scoredItems?: { text: string; pointsMentioned?: string[] }[]
  flagshipTitle?: string
  thresholdSource?: string
}

type RawCatalog = {
  meta: CatalogMeta
  note11MachineToolThresholds: Note11Row[]
  note29InstrumentPercentages: Note29Row[]
  note57RobotThresholds: Note57Row[]
  note77HvacThresholds: Note77Row[]
  groups: RawGroup[]
  outOfAppendixExamples: OutOfAppendixExample[]
}

function digits(code: string): string {
  return code.replace(/\D/g, "")
}

function parseSchedule(text: string): PointSchedule | null {
  const match = text.match(
    /до\s+(\d{4})\s+года\s*[-–—]\s*(\d+)\s*балл[\s\S]*?с\s+\1\s+года\s*[-–—]\s*(\d+)\s*балл/i,
  )
  if (!match) return null
  return {
    untilYearExclusive: Number(match[1]),
    beforePoints: Number(match[2]),
    fromPoints: Number(match[3]),
  }
}

function parsePoints(text: string, mentioned: string[] | undefined): number | null {
  const schedule = parseSchedule(text)
  if (schedule) return schedule.beforePoints
  if (mentioned && mentioned.length === 1) {
    const value = Number(mentioned[0])
    return Number.isFinite(value) ? value : null
  }
  const found = text.match(/(\d+)\s*балл/)
  if (!found) return null
  return Number(found[1])
}

function compileScoredItems(groupId: string, items: RawGroup["scoredItems"]): ScoredItem[] {
  return (items ?? []).map((item, index) => {
    const schedule = parseSchedule(item.text)
    return {
      id: `${groupId}-${index}`,
      text: item.text,
      points: parsePoints(item.text, item.pointsMentioned),
      schedule,
    }
  })
}

function compileGroup(group: RawGroup): CompiledGroup {
  return {
    groupId: group.groupId,
    section: group.section,
    products: group.products as GroupProduct[],
    scoringModel: group.scoringModel,
    route: group.route,
    requirementText: group.requirementText,
    sourceUrl: group.sourceUrl,
    sourceEdition: group.sourceEdition,
    legalRef: group.legalRef,
    flagship: Boolean(group.flagship),
    flagshipTitle: group.flagshipTitle ?? null,
    thresholdSource: group.thresholdSource ?? null,
    scoredItems: compileScoredItems(group.groupId, group.scoredItems),
  }
}

function compileRecords(groups: RawGroup[]): SearchRecord[] {
  const records: SearchRecord[] = []
  for (const group of groups) {
    for (const [productIndex, product] of group.products.entries()) {
      for (const [codeIndex, code] of product.codes.entries()) {
        records.push({
          id: `${group.groupId}-${productIndex}-${codeIndex}`,
          groupId: group.groupId,
          section: group.section,
          code: code.code,
          codeRaw: product.codeRaw,
          codeDigits: digits(code.code),
          iz: code.iz,
          name: product.name,
          scoringModel: group.scoringModel,
          route: group.route,
          flagship: Boolean(group.flagship),
          flagshipTitle: group.flagshipTitle ?? null,
          thresholdSource: group.thresholdSource ?? null,
        })
      }
    }
  }
  return records
}

async function main() {
  const catalog = (await Bun.file(join(sourceDir, "okpd2_pp719_catalog.json")).json()) as RawCatalog
  const routes = await Bun.file(join(sourceDir, "routes_and_rules.json")).json()
  const gisp = await Bun.file(join(sourceDir, "gisp_card_checklist.json")).json()
  const memo = await Bun.file(join(sourceDir, "sources_and_memo.md")).text()

  const records = compileRecords(catalog.groups)
  const distinctCodes = [...new Set(records.map((record) => record.code))].sort()
  if (catalog.groups.length !== 1146) {
    throw new Error(`expected 1146 groups, got ${catalog.groups.length}`)
  }
  if (distinctCodes.length !== 983) {
    throw new Error(`expected 983 distinct codes, got ${distinctCodes.length}`)
  }
  if (catalog.note11MachineToolThresholds.length !== 94) {
    throw new Error("note 11 row count mismatch")
  }
  if (catalog.note29InstrumentPercentages.length !== 15) {
    throw new Error("note 29 row count mismatch")
  }
  if (catalog.note57RobotThresholds.length !== 3) {
    throw new Error("note 57 row count mismatch")
  }
  if (catalog.note77HvacThresholds.length !== 11) {
    throw new Error("note 77 row count mismatch")
  }

  const groups: Record<string, CompiledGroup> = {}
  for (const group of catalog.groups) {
    groups[group.groupId] = compileGroup(group)
  }

  const index: CompiledIndex = {
    meta: catalog.meta,
    records,
    distinctCodes,
  }
  const compiledGroups: CompiledGroups = { groups }
  const notes: CompiledNotes = {
    note11: catalog.note11MachineToolThresholds,
    note29: catalog.note29InstrumentPercentages,
    note57: catalog.note57RobotThresholds,
    note77: catalog.note77HvacThresholds,
    outOfAppendix: catalog.outOfAppendixExamples,
  }

  await mkdir(outDir, { recursive: true })
  await Bun.write(join(outDir, "index.json"), JSON.stringify(index))
  await Bun.write(join(outDir, "groups.json"), JSON.stringify(compiledGroups))
  await Bun.write(join(outDir, "notes.json"), JSON.stringify(notes))
  await Bun.write(
    join(outDir, "rules.json"),
    JSON.stringify({ routes, gisp, memo }),
  )

  const flagshipScored = catalog.groups.filter(
    (group) => group.flagship && (group.scoredItems?.length ?? 0) > 0,
  ).length
  console.log(
    JSON.stringify(
      {
        groups: catalog.groups.length,
        records: records.length,
        distinctCodes: distinctCodes.length,
        flagshipScored,
      },
      null,
      2,
    ),
  )
}

await main()
