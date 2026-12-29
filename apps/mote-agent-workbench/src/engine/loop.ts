import { HomeFs, seedHome, DEFAULT_CONFIG } from './homeFs.ts'
import { GitHome } from './gitHome.ts'
import { assemblePrompt, personPreface } from './promptAssembler.ts'
import { runTool } from './tools.ts'
import type {
  LookBackRecord,
  MoteConfig,
  Scenario,
  ScenarioId,
  ScriptedStep,
  ToolCall,
  TurnRecord,
} from './types.ts'

export const SCENARIOS: Scenario[] = [
  {
    id: 'incident-recall',
    title: 'Инцидент checkout: поиск runbook через mote recall',
    userId: 'mira',
    prompt: 'Checkout отдаёт 5xx. Найди runbook и назови первые шаги.',
    steps: [
      { kind: 'tool', name: 'bash', input: { cmd: 'mote recall checkout 5xx incident' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/incident-runbook/SKILL.md' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/incident-runbook/severity.md' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/slo-error-budget/burn.md' } },
      {
        kind: 'answer',
        text: 'SEV2: checkout 5xx. Командир называет severity за пять минут, пишет timeline с request-id и SHA последнего деплоя. Burn rate смотри в slo-error-budget.',
      },
    ],
  },
  {
    id: 'user-switch-cache',
    title: 'Смена пользователя: префикс промпта остаётся в кэше',
    userId: 'oren',
    prompt: 'Нужен план отката последнего canary billing-webhooks.',
    steps: [
      { kind: 'tool', name: 'bash', input: { cmd: 'mote recall billing signature canary' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/billing-webhooks/signatures.md' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/deploy-pipeline/rollback.md' } },
      {
        kind: 'answer',
        text: 'Откат: make rollback SHA=<previous>. Canary billing-webhooks падал на X-Harbor-Signature, потому что verifier обрезал пробелы до HMAC.',
      },
    ],
  },
  {
    id: 'secret-mcp',
    title: 'Проверка status page: секрет маскируется в выводе mcp',
    userId: 'mira',
    prompt: 'Проверь статус checkout на status page и не печатай ключ.',
    steps: [
      { kind: 'tool', name: 'mcp', input: { server: 'statuspage' } },
      { kind: 'tool', name: 'mcp', input: { server: 'statuspage', tool: 'get_status', args: { component: 'checkout' } } },
      { kind: 'tool', name: 'bash', input: { cmd: 'echo $STATUS_API_KEY' } },
      {
        kind: 'answer',
        text: 'checkout degraded, error_rate 2.4%. Ключ в ответе заменён на $STATUS_API_KEY.',
      },
    ],
  },
  {
    id: 'lookback-learn',
    title: 'Длинный ход: look-back правит BODY.md и делит SKILL.md',
    userId: 'mira',
    prompt: 'Разбери падение canary billing-webhooks и сохрани урок.',
    steps: [
      { kind: 'tool', name: 'bash', input: { cmd: 'mote recall billing signature canary' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/billing-webhooks/SKILL.md' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/billing-webhooks/signatures.md' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/deploy-pipeline/canary.md' } },
      { kind: 'tool', name: 'bash', input: { cmd: 'grep -rn Signature skills/billing-webhooks' } },
      { kind: 'tool', name: 'read', input: { path: 'BODY.md', offset: 1, limit: 40 } },
      { kind: 'tool', name: 'mcp', input: { server: 'statuspage', tool: 'list_incidents' } },
      { kind: 'tool', name: 'read', input: { path: 'skills/incident-runbook/timeline.md' } },
      {
        kind: 'answer',
        text: 'Canary упал из-за trim перед HMAC. Инцидент записан, урок уйдёт в look-back.',
      },
    ],
  },
]

export class AgentSession {
  home: HomeFs
  git: GitHome
  cfg: MoteConfig
  cwd = ''
  turns: TurnRecord[] = []
  frozenHash: string | null = null
  frozenPrompt = ''

  constructor(home?: HomeFs, cfg?: Partial<MoteConfig>) {
    this.home = home ?? seedHome()
    this.cfg = { ...DEFAULT_CONFIG, ...cfg }
    this.git = new GitHome(this.home)
    this.git.init('init')
    const assembled = assemblePrompt(this.home, this.cfg, { git: true, date: '2026-12-29' })
    this.frozenHash = assembled.prefixHash
    this.frozenPrompt = assembled.text
  }

  assemble(previousHash: string | null = this.turns.at(-1)?.promptHash ?? null) {
    return assemblePrompt(this.home, this.cfg, {
      git: true,
      date: '2026-12-29',
      previousHash,
      provider: this.cfg.provider,
    })
  }

  runScenario(id: ScenarioId): TurnRecord {
    const scenario = SCENARIOS.find((item) => item.id === id)
    if (!scenario) throw new Error(`нет сценария ${id}`)
    return this.runTurn(scenario.userId, scenario.prompt, scenario.steps)
  }

  runCustom(userId: string, prompt: string): TurnRecord {
    const steps: ScriptedStep[] = [
      { kind: 'tool', name: 'bash', input: { cmd: `mote recall ${prompt}` } },
      { kind: 'answer', text: `Искал «${prompt}» через mote recall. Смотри окна совпадений и стоимость в токенах.` },
    ]
    return this.runTurn(userId, prompt, steps)
  }

  runTurn(userId: string, prompt: string, steps: ScriptedStep[]): TurnRecord {
    const assembled = this.assemble(this.frozenHash)
    const cacheHit = assembled.prefixHash === this.frozenHash && this.turns.length > 0
    const preface = personPreface(this.home, userId)
    const toolCalls: ToolCall[] = []
    let answer = ''
    let n = 0
    for (const step of steps) {
      switch (step.kind) {
        case 'tool': {
          n += 1
          const outcome = runTool({ home: this.home, git: this.git, cfg: this.cfg, cwd: this.cwd }, step.name, step.input)
          this.cwd = outcome.cwd
          toolCalls.push({
            id: `call-${this.turns.length + 1}-${n}`,
            name: step.name,
            input: step.input,
            output: outcome.output,
            masked: outcome.masked,
            chars: outcome.output.length,
            tokens: Math.ceil(outcome.output.length / 4),
          })
          break
        }
        case 'answer':
          answer = step.text
          break
        default: {
          const exhaustive: never = step
          throw new Error(`unknown step ${exhaustive}`)
        }
      }
    }

    let lookBack: LookBackRecord | null = null
    if (toolCalls.length >= this.cfg.learn_after && this.cfg.learn_after > 0) {
      lookBack = this.lookBack(toolCalls.length)
    }

    const commit = this.git.commit(prompt.slice(0, 72))
    const record: TurnRecord = {
      id: `turn-${this.turns.length + 1}`,
      userId,
      prompt: `${prompt}\n\n${preface}`,
      answer,
      phase: 'done',
      toolCalls,
      lookBack,
      promptHash: assembled.prefixHash,
      cacheHit,
      tokens: assembled.breakdown,
      commitId: commit.changed.length ? commit.id : this.git.head,
    }
    this.turns.push(record)
    return record
  }

  private lookBack(toolCalls: number): LookBackRecord {
    const soulBefore = this.home.read('SOUL.md')
    const body = this.home.read('BODY.md')
    const lesson =
      '\n## Learned 2026-12-29\nBilling webhook verifier must hash the raw body. Trimming whitespace before HMAC broke the last canary.\n'
    if (!body.includes('Billing webhook verifier must hash the raw body')) {
      this.home.write('BODY.md', `${body.trim()}\n${lesson}`)
    }
    const skillPath = 'skills/billing-webhooks/SKILL.md'
    const skill = this.home.read(skillPath)
    if (!skill.includes('raw-body.md')) {
      this.home.write(
        skillPath,
        `${skill.trim()}\n- [raw body](raw-body.md)\n`,
      )
      this.home.write(
        'skills/billing-webhooks/raw-body.md',
        '# Raw body\n\nHash the raw request body. Do not trim, parse or reserialize before HMAC.\nThe canary of 2026-12 failed because the verifier trimmed whitespace first.\n',
      )
    }
    const soulAfter = this.home.read('SOUL.md')
    return {
      triggered: true,
      toolCalls,
      threshold: this.cfg.learn_after,
      changed: ['BODY.md', skillPath, 'skills/billing-webhooks/raw-body.md'],
      soulUntouched: soulBefore === soulAfter,
      note: 'look-back записал урок в BODY.md и вынес правило raw body в отдельную часть навыка',
    }
  }
}
