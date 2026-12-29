import { addDays, differenceInCalendarDays, formatISO, parseISO } from "date-fns"
import { ACCOUNTS, ASOF, COMPANY_NAME, HISTORY_START, PRODUCTS, SELLERS, WORKSPACE_SEED } from "./catalog"
import { mulberry32, type Rng } from "./rng"
import {
  OPEN_STAGES,
  OpportunitySchema,
  WorkspaceSchema,
  type OpenStage,
  type Opportunity,
  type Stage,
  type StageEvent,
  type Workspace,
} from "./types"

const STAGE_DAYS: Record<OpenStage, [number, number]> = {
  lead: [4, 16],
  qualified: [6, 22],
  proposal: [8, 28],
  negotiation: [7, 32],
}

function iso(date: Date): string {
  return formatISO(date, { representation: "date" })
}

function addDaysIso(isoDate: string, days: number): string {
  return iso(addDays(parseISO(isoDate), days))
}

function clampDate(isoDate: string, maxIso: string): string {
  return isoDate > maxIso ? maxIso : isoDate
}

function seasonFactor(isoDate: string, segment: string): number {
  const month = parseISO(isoDate).getMonth()
  if (segment === "construction" && (month === 11 || month === 0 || month === 1)) return 0.72
  if (segment === "energy" && (month === 8 || month === 9)) return 1.18
  if (segment === "logistics" && month === 10) return 1.12
  return 1
}

function buildHistory(
  rng: Rng,
  createdAt: string,
  asOf: string,
  skipQualified: boolean,
  forceStall: boolean,
  closeBias: number,
): { history: StageEvent[]; stage: Stage; closedAt: string | null } {
  const path: OpenStage[] = skipQualified
    ? ["lead", "proposal", "negotiation"]
    : ["lead", "qualified", "proposal", "negotiation"]
  const history: StageEvent[] = []
  let cursor = createdAt

  for (let i = 0; i < path.length; i += 1) {
    const current = path[i]!
    const [minD, maxD] = STAGE_DAYS[current]
    const stall = forceStall && current === "negotiation"
    const duration = stall ? rng.int(52, 86) : rng.int(minD, maxD)
    const leave = addDaysIso(cursor, duration)
    const isLastOpen = i === path.length - 1
    if (stall && current === "negotiation") {
      const rawEntered = addDaysIso(asOf, -rng.int(46, 84))
      const enteredAt = rawEntered < createdAt ? createdAt : rawEntered
      history.push({ stage: current, enteredAt, leftAt: null })
      return { history, stage: current, closedAt: null }
    }
    if (leave > asOf) {
      history.push({ stage: current, enteredAt: cursor, leftAt: null })
      return { history, stage: current, closedAt: null }
    }
    history.push({ stage: current, enteredAt: cursor, leftAt: leave })
    cursor = leave
    if (!isLastOpen && rng.chance(0.08 + (1 - closeBias) * 0.06)) {
      history.push({ stage: "lost", enteredAt: cursor, leftAt: cursor })
      return { history, stage: "lost", closedAt: cursor }
    }
  }

  const won = rng.chance(closeBias)
  const closeStage: Stage = won ? "won" : "lost"
  history.push({ stage: closeStage, enteredAt: cursor, leftAt: cursor })
  return { history, stage: closeStage, closedAt: cursor }
}

function makeOpportunity(rng: Rng, index: number, asOf: string): Opportunity {
  const seller = rng.pick(SELLERS)
  const account = rng.pick(ACCOUNTS)
  const product = rng.pick(PRODUCTS)
  const span = differenceInCalendarDays(parseISO(asOf), parseISO(HISTORY_START))
  const createdAt = addDaysIso(HISTORY_START, rng.int(0, span - 3))
  const recent = createdAt >= addDaysIso(asOf, -28)
  const lastWeek = createdAt >= addDaysIso(asOf, -10)
  const skipQualified = rng.chance(0.028)
  const forceStall = seller.id === "s07" && rng.chance(0.34)
  let discount = Math.max(2, Math.min(16, rng.normal(8.2, 2.4)))
  if (account.segment === "energy" && recent) discount = Math.max(14, Math.min(24, rng.normal(18.4, 1.8)))
  const season = seasonFactor(createdAt, account.segment)
  let closeBias = 0.34 + seller.skill * 0.28
  closeBias *= season
  if (lastWeek) closeBias *= 0.62
  const qty = product.family === "Материалы" ? rng.int(4, 18) : rng.int(1, 3)
  const amountRub = Math.round(product.listPriceRub * qty * (1 - discount / 100))
  const built = buildHistory(rng, createdAt, asOf, skipQualified, forceStall, closeBias)
  const expectedCloseAt = clampDate(addDaysIso(createdAt, rng.int(35, 120)), addDaysIso(asOf, 80))
  const forecastRub =
    built.stage === "won"
      ? amountRub
      : built.stage === "lost"
        ? 0
        : Math.round(amountRub * (built.stage === "negotiation" ? 0.7 : built.stage === "proposal" ? 0.45 : 0.2))

  return OpportunitySchema.parse({
    id: `OPP-${String(index + 1).padStart(4, "0")}`,
    name: `${product.name} · ${account.name}`,
    accountId: account.id,
    sellerId: seller.id,
    productId: product.id,
    amountRub,
    discountPct: Math.round(discount * 10) / 10,
    stage: built.stage,
    createdAt,
    expectedCloseAt,
    closedAt: built.closedAt,
    forecastRub,
    history: built.history,
  })
}

export function generateWorkspace(seed = WORKSPACE_SEED, asOf = ASOF, count = 1500): Workspace {
  const rng = mulberry32(seed)
  const opportunities = Array.from({ length: count }, (_, index) => makeOpportunity(rng, index, asOf))
  return WorkspaceSchema.parse({
    companyName: COMPANY_NAME,
    asOf,
    seed,
    sellers: SELLERS,
    accounts: ACCOUNTS,
    products: PRODUCTS,
    opportunities,
  })
}

export function isOpenStage(stage: Stage): stage is OpenStage {
  return (OPEN_STAGES as readonly string[]).includes(stage)
}
