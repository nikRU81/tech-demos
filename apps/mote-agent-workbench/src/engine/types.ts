export type HomePath = string

export type HomeFile = {
  path: HomePath
  content: string
}

export type MoteConfig = {
  owner: string
  learn_after: number
  provider: 'anthropic' | 'openai'
  model: string
  body_in_prompt: number
  output_cap: number
  tools: ToolName[]
}

export type ToolName = 'bash' | 'read' | 'edit' | 'mcp'

export type RecallWindow = {
  path: HomePath
  startLine: number
  endLine: number
  text: string
  terms: string[]
  scoreTerms: number
  scoreDensity: number
}

export type RecallHit = {
  path: HomePath
  head: string
  skillEntry?: { path: HomePath; head: string }
  windows: RecallWindow[]
}

export type RecallResult = {
  query: string
  terms: string[]
  hits: RecallHit[]
  rendered: string
  chars: number
  lines: number
  tokens: number
  capped: boolean
}

export type SecretPair = {
  name: string
  value: string
  source: HomePath
}

export type PromptBreakdown = {
  soul: number
  prompt: number
  bodyShown: number
  bodyOverflow: number
  skillsLine: number
  connectors: number
  environment: number
  tools: number
  totalChars: number
  totalTokens: number
}

export type AssembledPrompt = {
  text: string
  prefixHash: string
  bodyCutoff: number
  bodyTotal: number
  skillCount: number
  connectors: string[]
  tools: ToolName[]
  breakdown: PromptBreakdown
  cache: CacheQuote
}

export type CacheQuote = {
  provider: 'anthropic' | 'openai'
  hit: boolean
  inputTokens: number
  cachedTokens: number
  writeTokens: number
  usd: number
  missUsd: number
  hitUsd: number
}

export type GitCommit = {
  id: string
  parent: string | null
  message: string
  at: number
  files: Record<string, string>
  changed: string[]
  stat: string
}

export type UnifiedDiff = {
  path: string
  text: string
}

export type ToolCall = {
  id: string
  name: ToolName
  input: Record<string, unknown>
  output: string
  masked: boolean
  chars: number
  tokens: number
}

export type TurnPhase = 'idle' | 'running' | 'lookback' | 'done'

export type TurnRecord = {
  id: string
  userId: string
  prompt: string
  answer: string
  phase: TurnPhase
  toolCalls: ToolCall[]
  lookBack: LookBackRecord | null
  promptHash: string
  cacheHit: boolean
  tokens: PromptBreakdown
  commitId: string | null
}

export type LookBackRecord = {
  triggered: boolean
  toolCalls: number
  threshold: number
  changed: string[]
  soulUntouched: boolean
  note: string
}

export type ScenarioId =
  | 'incident-recall'
  | 'user-switch-cache'
  | 'secret-mcp'
  | 'lookback-learn'

export type Scenario = {
  id: ScenarioId
  title: string
  userId: string
  prompt: string
  steps: ScriptedStep[]
}

export type ScriptedStep =
  | { kind: 'tool'; name: ToolName; input: Record<string, unknown> }
  | { kind: 'answer'; text: string }

export type EconomicsInput = {
  skills: number
  mcpServers: number
  mcpToolsPerServer: number
  turns: number
  bodyInPrompt: number
  learnAfter: number
  cacheHitRate: number
  provider: 'anthropic' | 'openai'
}

export type EconomicsPoint = {
  turn: number
  moteTokens: number
  classicTokens: number
  moteUsd: number
  classicUsd: number
}

export type EconomicsReport = {
  moteFixedTokens: number
  classicFixedTokens: number
  skillListTokens: number
  moteMcpTokens: number
  classicMcpTokens: number
  series: EconomicsPoint[]
  moteSessionUsd: number
  classicSessionUsd: number
  cacheHitRate: number
  lookBackTurns: number
}
