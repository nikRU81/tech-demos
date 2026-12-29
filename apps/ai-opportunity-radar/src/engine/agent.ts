import { buildBattlecard, maybeRewriteBattlecard } from './battlecard'
import { enrichAccount, extractTriggers, type RetrievalEngine } from './signals'
import { rankOpportunities, scoreOpportunity } from './scoring'
import { findWhitespace } from './whitespace'
import { buildMarketMap } from './market'
import { routeOpportunities } from './routing'
import { disabledLlm, type LLMProvider } from './llm'
import type {
  AgentStep,
  Assignment,
  Battlecard,
  Company,
  Dataset,
  MarketCell,
  MarketFunnel,
  Opportunity,
  TriggerKind,
} from './schemas'
import type { TriggerHit } from './signals'

export interface AgentArtifacts {
  companies: Company[]
  hits: TriggerHit[]
  opportunities: Opportunity[]
  battlecards: Battlecard[]
  assignments: Assignment[]
  cells: MarketCell[]
  funnel: MarketFunnel
}

export interface AgentRunResult {
  steps: AgentStep[]
  artifacts: AgentArtifacts
  engine: RetrievalEngine
}

export interface AgentRunOptions {
  engine?: RetrievalEngine
  vectors?: Map<string, number[]>
  prototypes?: Record<Exclude<TriggerKind, 'none'>, number[][]>
  llm?: LLMProvider
  onStep?: (step: AgentStep, steps: AgentStep[]) => void
  topN?: number
}

function pushStep(
  steps: AgentStep[],
  phase: AgentStep['phase'],
  title: string,
  detail: string,
  tool: string | null,
  onStep?: AgentRunOptions['onStep'],
): void {
  const step: AgentStep = {
    id: `step-${steps.length + 1}`,
    index: steps.length,
    phase,
    title,
    detail,
    tool,
  }
  steps.push(step)
  onStep?.(step, steps)
}

export async function runRadarAgent(dataset: Dataset, options: AgentRunOptions = {}): Promise<AgentRunResult> {
  const engine = options.engine ?? 'bm25'
  const llm = options.llm ?? disabledLlm
  const topN = options.topN ?? 24
  const steps: AgentStep[] = []

  pushStep(
    steps,
    'plan',
    'План разбора ленты',
    `Обойти ${dataset.signals.length} сигналов по ${dataset.companies.length} аккаунтам, выделить триггеры, оценить whitespace и назначить продавцов.`,
    null,
    options.onStep,
  )

  pushStep(
    steps,
    'tool',
    'Индекс сигналов',
    engine === 'minilm'
      ? 'Семантический контур MiniLM сравнивает тексты сигналов с прототипами триггеров.'
      : 'Лексический контур BM25 и словарь триггеров разбирают ленту без модели эмбеддингов.',
    engine === 'minilm' ? 'embed+classify' : 'bm25+lexicon',
    options.onStep,
  )

  const hits = extractTriggers(dataset, engine, options.vectors, options.prototypes)
  const strong = hits.filter((hit) => hit.trigger !== 'none' && hit.confidence >= 0.5)
  pushStep(
    steps,
    'observation',
    'Триггеры покупки',
    `Выделено ${strong.length} уверенных триггеров из ${hits.length} сигналов. Ведущие типы: закупка, новая площадка, расширение мощности.`,
    'extractTriggers',
    options.onStep,
  )

  const companies = dataset.companies.map((company) =>
    enrichAccount(
      company,
      dataset.signals.filter((signal) => signal.companyId === company.id),
      hits,
    ),
  )
  pushStep(
    steps,
    'tool',
    'Обогащение аккаунтов',
    `Обновлены профили ${companies.length} компаний: отрасль, размер, регион, текущие продукты, вероятные нужды и роли ЛПР.`,
    'enrichAccount',
    options.onStep,
  )

  const opportunities: Opportunity[] = []
  for (const company of companies) {
    const whitespace = findWhitespace(company)
    const primary = whitespace[0]
    if (!primary) continue
    opportunities.push(
      scoreOpportunity({
        company,
        whitespace: primary,
        signals: dataset.signals,
        hits,
        asOf: dataset.asOf,
      }),
    )
  }
  const ranked = rankOpportunities(opportunities)
  const market = buildMarketMap(companies, ranked)
  pushStep(
    steps,
    'observation',
    'Карта рынка и whitespace',
    `TAM ${market.funnel.tamMln} млн руб., SAM ${market.funnel.samMln} млн руб., SOM ${market.funnel.somMln} млн руб. Собрано ${ranked.length} возможностей.`,
    'whitespace+market',
    options.onStep,
  )

  pushStep(
    steps,
    'decision',
    'Приоритизация',
    `В работу взяты ${Math.min(topN, ranked.length)} лидов с баллом от ${ranked[Math.min(topN, ranked.length) - 1]?.score ?? 0}. Каждый балл раскрыт по ценности, соответствию, сроку и конверсии.`,
    'scoreOpportunity',
    options.onStep,
  )

  const selected = ranked.slice(0, topN)
  const battlecards: Battlecard[] = []
  for (const opportunity of selected) {
    const company = companies.find((item) => item.id === opportunity.companyId)
    if (!company) continue
    const card = await maybeRewriteBattlecard(
      buildBattlecard(opportunity, company, dataset.signals),
      llm,
    )
    battlecards.push(card)
  }
  pushStep(
    steps,
    'tool',
    'Battlecard',
    `Собрано ${battlecards.length} карточек с цитатами исходных сигналов. Генерация идёт по шаблону фактов, языковая модель выключена.`,
    'buildBattlecard',
    options.onStep,
  )

  const assignments = routeOpportunities(selected, companies, dataset.sellers)
  const load = dataset.sellers.map((seller) => ({
    name: seller.name,
    n: assignments.filter((assignment) => assignment.sellerId === seller.id).length,
  }))
  pushStep(
    steps,
    'decision',
    'Маршрутизация',
    `Назначения разложены по 8 продавцам с учётом территории и ёмкости. Загрузка: ${load.map((row) => `${row.name.split(' ')[0]} ${row.n}`).join(', ')}.`,
    'routeOpportunities',
    options.onStep,
  )

  pushStep(
    steps,
    'plan',
    'Шлюз руководителя',
    'Рекомендации ждут утверждения, отклонения или переназначения. Автоматическая отправка продавцу не выполняется.',
    null,
    options.onStep,
  )

  return {
    steps,
    engine,
    artifacts: {
      companies,
      hits,
      opportunities: ranked,
      battlecards,
      assignments,
      cells: market.cells,
      funnel: market.funnel,
    },
  }
}
