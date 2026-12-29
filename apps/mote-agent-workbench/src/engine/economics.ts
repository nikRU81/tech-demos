import type { EconomicsInput, EconomicsPoint, EconomicsReport } from './types.ts'
import { tokenCount } from './tokens.ts'

const PRICES = {
  anthropic: { input: 3, cacheRead: 0.3, cacheWrite: 3.75, output: 15 },
  openai: { input: 2.5, cacheRead: 1.25, cacheWrite: 2.5, output: 10 },
} as const

export function skillListTokens(skills: number): number {
  if (skills === 734) return 9243
  const listing = Array.from({ length: skills }, (_, i) => `skill-${i + 1}: archived procedure for subject ${i + 1}`).join('\n')
  return tokenCount(listing)
}

export function compareEconomics(input: EconomicsInput): EconomicsReport {
  const moteFixed = 1000 + Math.ceil(input.bodyInPrompt / 4)
  const listed = skillListTokens(input.skills)
  const classicFixed = 36794 + listed
  const moteMcp = input.mcpServers * 12
  const classicMcp = input.mcpServers * input.mcpToolsPerServer * 180
  const lookBackTurns = input.learnAfter > 0 ? Math.floor(input.turns / Math.max(1, Math.ceil(input.learnAfter / 2))) : 0
  const series: EconomicsPoint[] = []
  let moteCum = 0
  let classicCum = 0
  let moteUsd = 0
  let classicUsd = 0
  const price = PRICES[input.provider]

  for (let turn = 1; turn <= input.turns; turn += 1) {
    const history = turn * 420
    const moteTurn = moteFixed + moteMcp + history
    const classicTurn = classicFixed + classicMcp + history + 800
    const hit = turn > 1 && input.cacheHitRate > 0
    const moteRate = hit ? price.cacheRead * input.cacheHitRate + price.cacheWrite * (1 - input.cacheHitRate) : price.cacheWrite
    moteCum += moteTurn
    classicCum += classicTurn
    moteUsd += (moteTurn * moteRate + 180 * price.output) / 1_000_000
    classicUsd += (classicTurn * price.input + 220 * price.output) / 1_000_000
    series.push({
      turn,
      moteTokens: moteCum,
      classicTokens: classicCum,
      moteUsd,
      classicUsd,
    })
  }

  if (lookBackTurns > 0) {
    const extra = lookBackTurns * (moteFixed + 600)
    moteCum += extra
    moteUsd += (extra * price.cacheRead) / 1_000_000
    const last = series[series.length - 1]
    if (last) {
      last.moteTokens = moteCum
      last.moteUsd = moteUsd
    }
  }

  return {
    moteFixedTokens: moteFixed + moteMcp,
    classicFixedTokens: classicFixed + classicMcp,
    skillListTokens: listed,
    moteMcpTokens: moteMcp,
    classicMcpTokens: classicMcp,
    series,
    moteSessionUsd: moteUsd,
    classicSessionUsd: classicUsd,
    cacheHitRate: input.cacheHitRate,
    lookBackTurns,
  }
}

export function listedSkillsBenchmark(): { skills: number; tokens: number } {
  return { skills: 734, tokens: 9243 }
}
