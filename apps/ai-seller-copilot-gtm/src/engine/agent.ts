import {
  buildCoverageMatrix,
  defaultWhatIf,
  simulateWhatIf,
  tierCounts,
  type CoverageRow,
  type WhatIfInput,
} from './coverage'
import { runCopilot, type CopilotBrief } from './copilot'
import { classifyIntent, type IntentResult } from './intent'
import {
  approveSend,
  draftTouch,
  openConversation,
  receiveReply,
  rejectSend,
  type Conversation,
  type SimClock,
} from './nurture'
import type { Account, Opportunity } from './schema'

export type AgentStepKind = 'plan' | 'tool' | 'observation' | 'decision' | 'hitl'

export type AgentStep = {
  id: string
  kind: AgentStepKind
  title: string
  detail: string
}

export type HitlStatus = 'pending' | 'approved' | 'rejected'

export type HitlGate = {
  id: string
  status: HitlStatus
  action: string
  payload: string
}

export type AgentKind = 'coverage' | 'copilot' | 'nurture'

export type AgentRun = {
  id: string
  kind: AgentKind
  accountId?: string
  conversationId?: string
  steps: AgentStep[]
  gate?: HitlGate
  brief?: CopilotBrief
  intent?: IntentResult
}

function step(kind: AgentStepKind, title: string, detail: string, index: number): AgentStep {
  return { id: `STEP-${index + 1}`, kind, title, detail }
}

export function runCoverageAgent(accounts: Account[], whatIf?: WhatIfInput): {
  run: AgentRun
  rows: CoverageRow[]
} {
  const steps: AgentStep[] = []
  steps.push(step('plan', 'План покрытия', 'Оценить счета, назначить ярус, сравнить текущие часы с рекомендацией.', 0))
  const rows = buildCoverageMatrix(accounts)
  const counts = tierCounts(rows)
  steps.push(
    step(
      'tool',
      'scoreAccount + assignTier',
      `Обработано счетов: ${rows.length}. Стратегических ${counts.strategic}, рост ${counts.growth}, транзакционных ${counts.transactional}.`,
      1,
    ),
  )
  const input = whatIf ?? defaultWhatIf(rows)
  const roi = simulateWhatIf(rows, input)
  steps.push(
    step(
      'observation',
      'Экономика покрытия',
      `До: выручка ${roi.before.expectedRevenueRub}, стоимость ${roi.before.costToServeRub}, ROI ${roi.before.salesRoi}. После: выручка ${roi.after.expectedRevenueRub}, стоимость ${roi.after.costToServeRub}, ROI ${roi.after.salesRoi}.`,
      2,
    ),
  )
  steps.push(
    step(
      'decision',
      'Перераспределить часы',
      `Рекомендуемые часы: стратегические ${input.hoursByTier.strategic}, рост ${input.hoursByTier.growth}, транзакционные ${input.hoursByTier.transactional}. Цифровых мест: ${input.digitalSeats}.`,
      3,
    ),
  )
  steps.push(
    step(
      'hitl',
      'Шлюз руководителя продаж',
      'Новая сетка часов вступает в силу после утверждения.',
      4,
    ),
  )
  return {
    rows,
    run: {
      id: 'RUN-COVERAGE',
      kind: 'coverage',
      steps,
      gate: {
        id: 'GATE-COVERAGE',
        status: 'pending',
        action: 'apply_coverage',
        payload: JSON.stringify(input),
      },
    },
  }
}

export function runCopilotAgent(account: Account, opportunity: Opportunity): AgentRun {
  const steps: AgentStep[] = []
  steps.push(step('plan', 'План копилота', `Проверить ${opportunity.id} и собрать питч по ${account.name}.`, 0))
  const brief = runCopilot(account, opportunity)
  steps.push(
    step(
      'tool',
      'retrieveFacts',
      `Найдено фактов: ${brief.retrieved.length}. Цитаты: ${brief.citations.map((citation) => citation.factId).join(', ')}.`,
      1,
    ),
  )
  steps.push(
    step(
      'observation',
      'Вердикт возможности',
      `${brief.verdict.fit}: ${brief.verdict.reasons.join(' ')}`,
      2,
    ),
  )
  steps.push(step('decision', 'Следующее действие', brief.nextBestAction, 3))
  steps.push(
    step(
      'hitl',
      'Шлюз продавца',
      'Исходящее письмо уходит только после утверждения.',
      4,
    ),
  )
  return {
    id: `RUN-COPILOT-${account.id}`,
    kind: 'copilot',
    accountId: account.id,
    steps,
    brief,
    gate: {
      id: `GATE-COPILOT-${account.id}`,
      status: 'pending',
      action: 'approve_outreach',
      payload: brief.outreach,
    },
  }
}

export function runNurtureAgent(
  account: Account,
  clock: SimClock,
  existing?: Conversation,
  classify: (text: string) => IntentResult = classifyIntent,
): { run: AgentRun; conversation: Conversation } {
  const conversation = existing ?? openConversation(account, clock)
  const steps: AgentStep[] = []
  steps.push(step('plan', 'План касания', `Подготовить касание ${conversation.touchIndex + 1} для ${account.name}.`, 0))
  const draft = conversation.pendingDraft ?? draftTouch(account, conversation.touchIndex)
  steps.push(step('tool', 'draftTouch', draft, 1))

  let next = conversation
  if (conversation.status === 'awaiting_reply') {
    next = receiveReply(conversation, account, clock, undefined, classify)
    steps.push(
      step(
        'observation',
        'classifyIntent',
        next.lastIntent
          ? `${next.lastIntent.label} · ${next.lastIntent.engine} · уверенность ${next.lastIntent.confidence}`
          : 'ответ ещё не получен',
        2,
      ),
    )
    steps.push(
      step(
        'decision',
        next.status === 'handoff' ? 'Передать человеку' : 'Продолжить цепочку',
        next.status === 'handoff'
          ? `Лид готов. Слоты: ${next.proposedSlots.map((slot) => slot.label).join(', ')}.`
          : `Статус ${next.status}.`,
        3,
      ),
    )
  } else {
    steps.push(step('observation', 'Карточка счёта', account.facts.map((fact) => fact.text).join(' | '), 2))
    steps.push(step('decision', 'Черновик готов', 'Отправка ждёт утверждения менеджера.', 3))
  }

  const needsGate = next.status === 'awaiting_approval' || conversation.status === 'awaiting_approval'
  if (needsGate) {
    steps.push(step('hitl', 'Шлюз отправки', 'Письмо не уходит без кнопки «Утвердить».', 4))
  }

  return {
    conversation: next.status === 'queued' ? { ...next, pendingDraft: draft, status: 'awaiting_approval' } : next,
    run: {
      id: `RUN-NURTURE-${account.id}`,
      kind: 'nurture',
      accountId: account.id,
      conversationId: next.id,
      steps,
      intent: next.lastIntent,
      gate: needsGate
        ? {
            id: `GATE-NURTURE-${account.id}`,
            status: 'pending',
            action: 'approve_send',
            payload: draft,
          }
        : undefined,
    },
  }
}

export function applyHitl(run: AgentRun, decision: Exclude<HitlStatus, 'pending'>): AgentRun {
  if (!run.gate || run.gate.status !== 'pending') return run
  return {
    ...run,
    gate: { ...run.gate, status: decision },
    steps: [
      ...run.steps,
      step(
        'hitl',
        decision === 'approved' ? 'Утверждено' : 'Отклонено',
        decision === 'approved' ? 'Человек подтвердил действие агента.' : 'Человек остановил действие агента.',
        run.steps.length,
      ),
    ],
  }
}

export function applyNurtureHitl(
  conversation: Conversation,
  clock: SimClock,
  decision: Exclude<HitlStatus, 'pending'>,
): Conversation {
  if (decision === 'approved') return approveSend(conversation, clock)
  return rejectSend(conversation)
}
