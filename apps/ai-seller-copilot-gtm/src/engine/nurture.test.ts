import { describe, expect, test } from 'bun:test'
import { classifyIntentLexical } from './intent'
import {
  advanceClock,
  approveSend,
  createClock,
  openConversation,
  receiveReply,
  tickConversations,
} from './nurture'
import { seedAccounts } from './seed'

describe('nurture engine', () => {
  const account = seedAccounts()[0]!
  const clock = createClock()

  test('send stays blocked until approval', () => {
    const opened = openConversation(account, clock)
    expect(opened.status).toBe('awaiting_approval')
    expect(opened.messages).toHaveLength(0)
    const sent = approveSend(opened, clock)
    expect(sent.status).toBe('awaiting_reply')
    expect(sent.messages).toHaveLength(1)
    expect(sent.messages[0]?.direction).toBe('outbound')
  })

  test('interested reply extracts needs and hands off', () => {
    const sent = approveSend(openConversation(account, clock), clock)
    const replied = receiveReply(
      sent,
      account,
      advanceClock(clock, 2),
      'Нам интересно, давайте созвонимся на следующей неделе.',
      classifyIntentLexical,
    )
    expect(replied.lastIntent?.label).toBe('interested')
    expect(replied.status).toBe('handoff')
    expect(replied.needs?.productNeed.length).toBeGreaterThan(5)
    expect(replied.proposedSlots.length).toBe(3)
  })

  test('clock advance delivers a synthetic reply after send', () => {
    const sent = approveSend(openConversation(account, clock), clock)
    const later = advanceClock(clock, 2)
    const ticked = tickConversations([sent], new Map([[account.id, account]]), later, classifyIntentLexical)
    expect(ticked[0]?.messages.some((message) => message.direction === 'inbound')).toBe(true)
    expect(ticked[0]?.lastIntent).toBeDefined()
  })
})
