import { addDays, formatISO, parseISO } from 'date-fns'
import { classifyIntent, type IntentResult } from './intent'
import { mulberry32 } from './rng'
import type { Account, IntentLabel } from './schema'

export type ConversationStatus =
  | 'queued'
  | 'awaiting_approval'
  | 'sent'
  | 'awaiting_reply'
  | 'classified'
  | 'nurturing'
  | 'handoff'
  | 'closed'

export type MessageDirection = 'outbound' | 'inbound'

export type ConversationMessage = {
  id: string
  conversationId: string
  dayIndex: number
  direction: MessageDirection
  text: string
  intent?: IntentLabel
}

export type StructuredNeeds = {
  productNeed: string
  timing: string
  constraint: string
  nextStep: string
}

export type MeetingSlot = {
  id: string
  isoDate: string
  label: string
}

export type Conversation = {
  id: string
  accountId: string
  status: ConversationStatus
  touchIndex: number
  nextTouchDay: number
  messages: ConversationMessage[]
  lastIntent?: IntentResult
  needs?: StructuredNeeds
  proposedSlots: MeetingSlot[]
  pendingDraft?: string
}

export type SimClock = {
  dayIndex: number
  isoDate: string
}

export const CLOCK_START = '2026-03-02'

export function createClock(isoDate = CLOCK_START): SimClock {
  return { dayIndex: 0, isoDate }
}

export function advanceClock(clock: SimClock, days = 1): SimClock {
  const next = addDays(parseISO(clock.isoDate), days)
  return {
    dayIndex: clock.dayIndex + days,
    isoDate: formatISO(next, { representation: 'date' }),
  }
}

const TOUCH_OFFSETS = [0, 3, 8, 14]

export function draftTouch(account: Account, touchIndex: number): string {
  const need = account.facts.find((fact) => fact.kind === 'need')?.text ?? 'текущая потребность в снабжении'
  switch (touchIndex) {
    case 0:
      return `${account.contactName}, добрый день. По карточке ${account.name}: ${need}. Могу прислать короткий расчёт поставки под ваш график.`
    case 1:
      return `${account.contactName}, возвращаюсь к запросу по ${account.region}. Если удобно, предложу два слота на 20 минут с инженером.`
    case 2:
      return `${account.contactName}, собрал типовой комплект под отрасль и ограничение «${account.facts.find((fact) => fact.kind === 'constraint')?.text ?? 'график приёмки'}». Нужна ли спецификация?`
    default:
      return `${account.contactName}, закрываю цикл касаний. Если задача живая, передам менеджеру и зафиксирую слот встречи.`
  }
}

export function synthesizeReply(account: Account, conversationId: string, dayIndex: number): string {
  const rng = mulberry32(hash(`${account.id}:${conversationId}:${dayIndex}`))
  const roll = rng()
  if (account.conversionLikelihood > 0.55 && roll > 0.35) {
    return `Добрый день. Нам интересно, давайте созвонимся на следующей неделе. Нужна поставка под график, склад принимает машины только в будни.`
  }
  if (roll > 0.72) {
    return `Цена выглядит выше текущего поставщика, без скидки тендер не пройдём.`
  }
  if (roll > 0.48) {
    return `Сейчас бюджет закрыт, вернёмся в следующем квартале.`
  }
  if (roll > 0.18) {
    return `Пока не актуально, напишите позже.`
  }
  return `Не пишите нам больше и удалите из рассылки.`
}

function hash(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function extractNeeds(reply: string, account: Account): StructuredNeeds {
  const need = account.facts.find((fact) => fact.kind === 'need')?.text ?? 'потребность уточняется'
  const constraint = account.facts.find((fact) => fact.kind === 'constraint')?.text ?? 'ограничения не названы'
  const lower = reply.toLowerCase()
  return {
    productNeed: need,
    timing: lower.includes('квартал') || lower.includes('позже') ? 'следующий квартал' : 'ближайшие две недели',
    constraint,
    nextStep: lower.includes('созвон') || lower.includes('интерес') ? 'назначить встречу' : 'уточнить возражение',
  }
}

export function proposeSlots(clock: SimClock): MeetingSlot[] {
  return [2, 4, 7].map((offset, index) => {
    const date = addDays(parseISO(clock.isoDate), offset)
    const isoDate = formatISO(date, { representation: 'date' })
    return {
      id: `SLOT-${index + 1}`,
      isoDate,
      label: `${isoDate} · ${index === 1 ? '15:00' : '11:00'}`,
    }
  })
}

export function isSalesReady(conversation: Conversation): boolean {
  return conversation.lastIntent?.label === 'interested' && Boolean(conversation.needs)
}

export function openConversation(account: Account, clock: SimClock): Conversation {
  const id = `CNV-${account.id}`
  return {
    id,
    accountId: account.id,
    status: 'awaiting_approval',
    touchIndex: 0,
    nextTouchDay: clock.dayIndex,
    messages: [],
    proposedSlots: [],
    pendingDraft: draftTouch(account, 0),
  }
}

export function approveSend(conversation: Conversation, clock: SimClock): Conversation {
  if (conversation.status !== 'awaiting_approval' || !conversation.pendingDraft) {
    return conversation
  }
  const message: ConversationMessage = {
    id: `${conversation.id}-out-${conversation.touchIndex}`,
    conversationId: conversation.id,
    dayIndex: clock.dayIndex,
    direction: 'outbound',
    text: conversation.pendingDraft,
  }
  return {
    ...conversation,
    status: 'awaiting_reply',
    messages: [...conversation.messages, message],
    pendingDraft: undefined,
    nextTouchDay: clock.dayIndex + 2,
  }
}

export function rejectSend(conversation: Conversation): Conversation {
  if (conversation.status !== 'awaiting_approval') return conversation
  return {
    ...conversation,
    status: 'closed',
    pendingDraft: undefined,
  }
}

export function receiveReply(
  conversation: Conversation,
  account: Account,
  clock: SimClock,
  replyText?: string,
  classify: (text: string) => IntentResult = classifyIntent,
): Conversation {
  if (conversation.status !== 'awaiting_reply') return conversation
  const text = replyText ?? synthesizeReply(account, conversation.id, clock.dayIndex)
  const intent = classify(text)
  const inbound: ConversationMessage = {
    id: `${conversation.id}-in-${conversation.messages.length}`,
    conversationId: conversation.id,
    dayIndex: clock.dayIndex,
    direction: 'inbound',
    text,
    intent: intent.label,
  }
  const needs = extractNeeds(text, account)
  const next: Conversation = {
    ...conversation,
    messages: [...conversation.messages, inbound],
    lastIntent: intent,
    needs,
    status: 'classified',
  }
  return settleAfterIntent(next, clock)
}

function settleAfterIntent(conversation: Conversation, clock: SimClock): Conversation {
  const label = conversation.lastIntent?.label
  if (!label) return conversation
  switch (label) {
    case 'unsubscribe':
      return { ...conversation, status: 'closed', proposedSlots: [] }
    case 'interested':
      return {
        ...conversation,
        status: 'handoff',
        proposedSlots: proposeSlots(clock),
      }
    case 'objection':
    case 'not_now': {
      const nextIndex = conversation.touchIndex + 1
      if (nextIndex >= TOUCH_OFFSETS.length) {
        return { ...conversation, status: 'closed' }
      }
      return {
        ...conversation,
        status: 'nurturing',
        touchIndex: nextIndex,
        nextTouchDay: clock.dayIndex + (TOUCH_OFFSETS[nextIndex] ?? 3),
      }
    }
    default: {
      const exhaustive: never = label
      return exhaustive
    }
  }
}

export function queueNextTouch(conversation: Conversation, account: Account, clock: SimClock): Conversation {
  if (conversation.status !== 'nurturing' && conversation.status !== 'queued') return conversation
  if (clock.dayIndex < conversation.nextTouchDay) return conversation
  return {
    ...conversation,
    status: 'awaiting_approval',
    pendingDraft: draftTouch(account, conversation.touchIndex),
  }
}

export function tickConversations(
  conversations: Conversation[],
  accountsById: Map<string, Account>,
  clock: SimClock,
  classify?: (text: string) => IntentResult,
): Conversation[] {
  return conversations.map((conversation) => {
    const account = accountsById.get(conversation.accountId)
    if (!account) return conversation
    if (conversation.status === 'awaiting_reply' && clock.dayIndex >= conversation.nextTouchDay) {
      return receiveReply(conversation, account, clock, undefined, classify)
    }
    if (conversation.status === 'nurturing' || conversation.status === 'queued') {
      return queueNextTouch(conversation, account, clock)
    }
    return conversation
  })
}

export function seedConversations(accounts: Account[], clock: SimClock, limit = 10): Conversation[] {
  return accounts.slice(0, limit).map((account) => openConversation(account, clock))
}
