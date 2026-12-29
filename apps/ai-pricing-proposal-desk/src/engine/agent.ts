import { guideDeal, type Guidance } from './dealScore'
import { diffContract, type Discrepancy } from './contractDiff'
import type { IncomingPackage } from './corpus'
import type { Deal, OpenDeal } from './schemas'
import {
  draftAnswers,
  splitClauses,
  type AnswerDraft,
  type Clause,
} from './rfpAnswer'
import type { Embedder } from './retrieval'
import type { LlmProvider } from './llm'
import type { WinModel } from './winProbability'

export type AgentPhase =
  | 'idle'
  | 'planning'
  | 'tooling'
  | 'observing'
  | 'deciding'
  | 'awaiting_hitl'
  | 'approved'
  | 'rejected'

export type AgentKind = 'pricing' | 'proposal'

export interface AgentStep {
  id: string
  phase: Exclude<AgentPhase, 'idle' | 'approved' | 'rejected'>
  title: string
  detail: string
  tool?: string
}

export interface PricingResult {
  kind: 'pricing'
  guidance: Guidance
}

export interface ProposalResult {
  kind: 'proposal'
  packageId: string
  clauses: Clause[]
  answers: AnswerDraft[]
  discrepancies: Discrepancy[]
}

export interface AgentRun {
  id: string
  kind: AgentKind
  phase: AgentPhase
  subjectId: string
  steps: AgentStep[]
  result: PricingResult | ProposalResult | null
}

function step(
  index: number,
  phase: AgentStep['phase'],
  title: string,
  detail: string,
  tool?: string,
): AgentStep {
  return { id: `S-${index}`, phase, title, detail, tool }
}

export function runPricingAgent(
  deal: OpenDeal,
  history: readonly Deal[],
  model: WinModel,
): AgentRun {
  const guidance = guideDeal(deal, history, model)
  const steps: AgentStep[] = [
    step(
      1,
      'planning',
      'План ценового разбора',
      `Сделка ${deal.id}, ${deal.account}. Нужны водопад, коридор группы, кривая победы, оценка и матрица согласования.`,
    ),
    step(
      2,
      'tooling',
      'Водопад цены',
      `Прайс, скидка в счёте ${deal.invoiceDiscountBps / 100}%, внереализационные уступки ${deal.offInvoiceBps / 100}%.`,
      'priceWaterfall',
    ),
    step(
      3,
      'tooling',
      'Коридор группы сравнения',
      `Выборка ${guidance.band.sampleSize} сделок${guidance.band.widened ? ', группа расширена' : ''}. Положение: ${guidance.position}.`,
      'peerBand',
    ),
    step(
      4,
      'tooling',
      'Модель вероятности победы',
      `Логистическая регрессия на ${model.sampleSize} сделках. Точность ${(model.accuracy * 100).toFixed(1)}%.`,
      'winProbability',
    ),
    step(
      5,
      'tooling',
      'Оценка сделки',
      `Маржа ${(guidance.score.marginRate * 100).toFixed(1)}%, шанс победы ${(guidance.score.winProbability * 100).toFixed(1)}%, риск ${guidance.score.risk}.`,
      'dealScore',
    ),
    step(
      6,
      'tooling',
      'Матрица согласования',
      `Рекомендуемая скидка ${(guidance.recommendedDiscountBps / 100).toFixed(1)}% требует роль «${guidance.approver.role}».`,
      'approvalMatrix',
    ),
    step(
      7,
      'observing',
      'Наблюдения',
      guidance.rationale,
    ),
    step(
      8,
      'deciding',
      'Решение',
      `Целевая карманная цена и цена выхода рассчитаны. Обмен уступками: ${guidance.trades.length} варианта.`,
    ),
    step(
      9,
      'awaiting_hitl',
      'Шлюз согласования',
      'Рекомендация ждёт утверждения менеджера. Без утверждения цена не считается принятой.',
    ),
  ]

  return {
    id: `RUN-${deal.id}`,
    kind: 'pricing',
    phase: 'awaiting_hitl',
    subjectId: deal.id,
    steps,
    result: { kind: 'pricing', guidance },
  }
}

export async function runProposalAgent(
  pack: IncomingPackage,
  text: string,
  options: {
    embedder?: Embedder | null
    chunkVectors?: Map<string, number[]> | null
    llm?: LlmProvider | null
  } = {},
): Promise<AgentRun> {
  const clauses = splitClauses(text)
  const answers = await draftAnswers(clauses, options)
  const discrepancies = diffContract(text)
  const engine = answers[0]?.engine ?? 'bm25'

  const steps: AgentStep[] = [
    step(
      1,
      'planning',
      'План ответа на запрос',
      `${pack.title}. Разбор пунктов, поиск по базе предложений, сверка условий договора.`,
    ),
    step(
      2,
      'tooling',
      'Нарезка пунктов',
      `Выделено пунктов: ${clauses.length}.`,
      'splitClauses',
    ),
    step(
      3,
      'tooling',
      'Поиск по базе предложений',
      `Движок поиска: ${engine === 'bm25+embeddings' ? 'BM25 и эмбеддинги' : 'BM25'}. Ответов: ${answers.length}.`,
      'retrieval',
    ),
    step(
      4,
      'tooling',
      'Сверка условий договора',
      `Найдено расхождений: ${discrepancies.length}.`,
      'contractDiff',
    ),
    step(
      5,
      'observing',
      'Наблюдения',
      discrepancies.length === 0
        ? 'Условия совпадают со стандартом компании.'
        : discrepancies.map((row) => `${row.label}: ${row.severity}`).join('; '),
    ),
    step(
      6,
      'deciding',
      'Решение',
      'Проекты ответов собраны с цитатами. Каждый ответ ждёт отдельного решения человека.',
    ),
    step(
      7,
      'awaiting_hitl',
      'Шлюз согласования',
      'Утвердите или отклоните каждый ответ до выгрузки.',
    ),
  ]

  return {
    id: `RUN-${pack.id}`,
    kind: 'proposal',
    phase: 'awaiting_hitl',
    subjectId: pack.id,
    steps,
    result: {
      kind: 'proposal',
      packageId: pack.id,
      clauses,
      answers,
      discrepancies,
    },
  }
}

export function applyHitl(run: AgentRun, decision: 'approved' | 'rejected'): AgentRun {
  if (run.phase !== 'awaiting_hitl') {
    throw new Error('решение принимается только на шлюзе согласования')
  }
  const gateClosed =
    decision === 'approved'
      ? 'Менеджер утвердил рекомендацию. Цена принята.'
      : 'Менеджер отклонил рекомендацию. Цена не принята.'
  return {
    ...run,
    phase: decision,
    steps: [
      ...run.steps.map((item) =>
        item.phase === 'awaiting_hitl' ? { ...item, detail: gateClosed } : item,
      ),
      step(
        run.steps.length + 1,
        'deciding',
        decision === 'approved' ? 'Рекомендация утверждена' : 'Рекомендация отклонена',
        decision === 'approved'
          ? 'Менеджер принял рекомендацию.'
          : 'Менеджер отклонил рекомендацию.',
      ),
    ],
  }
}

export function phaseLabel(phase: AgentPhase): string {
  switch (phase) {
    case 'idle':
      return 'ожидание'
    case 'planning':
      return 'план'
    case 'tooling':
      return 'инструменты'
    case 'observing':
      return 'наблюдения'
    case 'deciding':
      return 'решение'
    case 'awaiting_hitl':
      return 'согласование'
    case 'approved':
      return 'утверждено'
    case 'rejected':
      return 'отклонено'
    default: {
      const exhaustive: never = phase
      return exhaustive
    }
  }
}
