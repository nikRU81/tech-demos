import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { applyHitl, applyNurtureHitl, runCopilotAgent, runCoverageAgent, runNurtureAgent, type AgentRun } from '@/engine/agent'
import { defaultWhatIf, type CoverageRow, type WhatIfInput } from '@/engine/coverage'
import { COMPANY_NAME, JOURNEY_LABEL, PRODUCT_NAME } from '@/engine/labels'
import { classifyIntentLexical } from '@/engine/intent'
import { advanceClock, createClock, seedConversations, tickConversations, type Conversation, type SimClock } from '@/engine/nurture'
import { seedAccounts, seedOpportunities } from '@/engine/seed'
import type { Account, Opportunity } from '@/engine/schema'
import { classifyReply, getIntentEngineStatus, warmupIntentEngine, type IntentEngineStatus } from '@/lib/embeddings'
import { CopilotScreen } from '@/screens/CopilotScreen'
import { CoverageScreen } from '@/screens/CoverageScreen'
import { NurtureScreen } from '@/screens/NurtureScreen'
import { TracePanel } from '@/screens/TracePanel'

const INITIAL_ACCOUNTS = seedAccounts()
const INITIAL_OPPORTUNITIES = seedOpportunities(INITIAL_ACCOUNTS)
const INITIAL_COVERAGE = runCoverageAgent(INITIAL_ACCOUNTS)
const INITIAL_CLOCK = createClock()

export default function App() {
  const accounts = INITIAL_ACCOUNTS
  const opportunities = INITIAL_OPPORTUNITIES
  const [rows] = useState<CoverageRow[]>(INITIAL_COVERAGE.rows)
  const [whatIf, setWhatIf] = useState<WhatIfInput>(defaultWhatIf(rows))
  const [clock, setClock] = useState<SimClock>(INITIAL_CLOCK)
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    seedConversations(
      rows.filter((row) => row.tier === 'transactional').map((row) => row.account),
      INITIAL_CLOCK,
      10,
    ),
  )
  const [selectedConversationId, setSelectedConversationId] = useState(conversations[0]?.id ?? '')
  const strategic = rows.find((row) => row.tier === 'strategic') ?? rows[0]!
  const [selectedAccountId, setSelectedAccountId] = useState(strategic.accountId)
  const [tab, setTab] = useState('coverage')
  const [run, setRun] = useState<AgentRun>(INITIAL_COVERAGE.run)
  const [engine, setEngine] = useState<IntentEngineStatus>(getIntentEngineStatus())
  const [modelStarted, setModelStarted] = useState(false)

  const accountsById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts])
  const selectedAccount = accountsById.get(selectedAccountId) ?? strategic.account
  const selectedRow = rows.find((row) => row.accountId === selectedAccount.id) ?? strategic
  const opportunity =
    opportunities.find((item) => item.accountId === selectedAccount.id) ??
    makeOpportunity(selectedAccount)

  async function ensureEngine() {
    if (modelStarted) return engine
    setModelStarted(true)
    const next = await warmupIntentEngine()
    setEngine(next)
    return next
  }

  function runCoverage() {
    const result = runCoverageAgent(accounts, whatIf)
    setRun(result.run)
  }

  function runCopilot() {
    setRun(runCopilotAgent(selectedAccount, opportunity))
    setTab('copilot')
  }

  async function runNurture() {
    const conversation = conversations.find((item) => item.id === selectedConversationId)
    const account = conversation ? accountsById.get(conversation.accountId) : undefined
    if (!conversation || !account) return
    await ensureEngine()
    const result = runNurtureAgent(account, clock, conversation, (text) => classifyIntentLexical(text))
    if (conversation.status === 'awaiting_reply') {
      const intent = await classifyReply(conversation.messages.at(-1)?.text ?? account.facts[0]?.text ?? '')
      const classified = runNurtureAgent(account, clock, conversation, () => intent)
      setConversations((current) => current.map((item) => (item.id === classified.conversation.id ? classified.conversation : item)))
      setRun(classified.run)
      return
    }
    setConversations((current) => current.map((item) => (item.id === result.conversation.id ? result.conversation : item)))
    setRun(result.run)
  }

  function decide(decision: 'approved' | 'rejected') {
    if (!run.gate || run.gate.status !== 'pending') return
    const nextRun = applyHitl(run, decision)
    setRun(nextRun)
    if (nextRun.kind !== 'nurture' || !nextRun.conversationId) return
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === nextRun.conversationId ? applyNurtureHitl(conversation, clock, decision) : conversation,
      ),
    )
  }

  function advance() {
    const nextClock = advanceClock(clock, 1)
    setClock(nextClock)
    setConversations((current) => tickConversations(current, accountsById, nextClock, classifyIntentLexical))
  }

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1440px] items-end justify-between gap-4 px-6 py-4">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">{COMPANY_NAME}</p>
            <h1 className="text-2xl font-semibold">{PRODUCT_NAME}</h1>
            <p className="text-sm text-muted-foreground">{JOURNEY_LABEL}</p>
          </div>
          <div className="text-right text-sm">
            <p>Контур понимания текста</p>
            <p className="font-medium">{engine.name === 'embeddings' ? 'эмбеддинги' : 'BM25'}</p>
            <p className="max-w-xs text-xs text-muted-foreground">{engine.detail}</p>
            <Button
              className="mt-2"
              size="sm"
              variant="outline"
              onClick={() => {
                void ensureEngine()
              }}
            >
              Подключить эмбеддинги
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-4 px-6 py-4 xl:grid-cols-[1fr_340px]">
        <Tabs value={tab} onValueChange={setTab} className="min-w-0 flex-col">
          <TabsList className="h-8">
            <TabsTrigger value="coverage">Покрытие</TabsTrigger>
            <TabsTrigger value="copilot">Копилот</TabsTrigger>
            <TabsTrigger value="nurture">Цифровой менеджер</TabsTrigger>
          </TabsList>
          <TabsContent value="coverage" className="mt-4">
            <CoverageScreen
              rows={rows}
              whatIf={whatIf}
              onWhatIf={setWhatIf}
              onRunAgent={runCoverage}
              onOpenAccount={(accountId) => {
                setSelectedAccountId(accountId)
                setTab('copilot')
              }}
            />
          </TabsContent>
          <TabsContent value="copilot" className="mt-4">
            <CopilotScreen
              account={selectedAccount}
              opportunity={opportunity}
              brief={run.kind === 'copilot' ? (run.brief ?? null) : null}
              row={selectedRow}
              onRun={runCopilot}
            />
          </TabsContent>
          <TabsContent value="nurture" className="mt-4">
            <NurtureScreen
              clock={clock}
              conversations={conversations}
              accountsById={accountsById}
              selectedId={selectedConversationId}
              onSelect={setSelectedConversationId}
              onAdvance={advance}
              onRun={() => {
                void runNurture()
              }}
            />
          </TabsContent>
        </Tabs>
        <TracePanel
          run={run}
          onApprove={() => decide('approved')}
          onReject={() => decide('rejected')}
        />
      </main>
    </div>
  )
}

function makeOpportunity(account: Account): Opportunity {
  return {
    id: `OPP-${account.id}`,
    accountId: account.id,
    title: `Поставка для ${account.name}`,
    amountRub: Math.round(account.annualPotentialRub * 0.35),
    stage: 'qualify',
    competitor: 'РегионСнаб Комплект',
    requestedDiscountPct: 0.05,
  }
}
