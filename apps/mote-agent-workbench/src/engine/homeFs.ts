import type { HomeFile, HomePath, MoteConfig } from './types.ts'
import { BODY_IN_PROMPT, LEARN_AFTER, OUTPUT_CAP } from './tokens.ts'

export const DEFAULT_CONFIG: MoteConfig = {
  owner: 'Northline Ops (Harbor Relay)',
  learn_after: LEARN_AFTER,
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  body_in_prompt: BODY_IN_PROMPT,
  output_cap: OUTPUT_CAP,
  tools: ['bash', 'read', 'edit', 'mcp'],
}

export class HomeFs {
  private files = new Map<HomePath, string>()

  constructor(seed?: Iterable<HomeFile>) {
    if (seed) {
      for (const file of seed) this.files.set(normalize(file.path), file.content)
    }
  }

  clone(): HomeFs {
    return new HomeFs(this.list().map((path) => ({ path, content: this.read(path) })))
  }

  list(prefix = ''): HomePath[] {
    const root = prefix ? normalize(prefix).replace(/\/$/, '') : ''
    return [...this.files.keys()]
      .filter((path) => !root || path === root || path.startsWith(`${root}/`))
      .sort()
  }

  exists(path: HomePath): boolean {
    return this.files.has(normalize(path))
  }

  read(path: HomePath): string {
    const key = normalize(path)
    const value = this.files.get(key)
    if (value === undefined) throw new Error(`нет файла ${key}`)
    return value
  }

  tryRead(path: HomePath): string | null {
    return this.files.get(normalize(path)) ?? null
  }

  write(path: HomePath, content: string): void {
    this.files.set(normalize(path), content)
  }

  delete(path: HomePath): void {
    this.files.delete(normalize(path))
  }

  markdownFiles(): HomePath[] {
    return this.list().filter((path) => {
      if (!path.endsWith('.md')) return false
      if (path === 'SOUL.md') return false
      if (path.startsWith('calendar/')) return false
      if (path.startsWith('sessions/')) return false
      if (path.startsWith('.git/')) return false
      return true
    })
  }

  skillCount(): number {
    return this.list('skills').filter((path) => path.endsWith('/SKILL.md') || path === 'skills/SKILL.md').length
  }

  snapshot(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const path of this.list()) out[path] = this.read(path)
    return out
  }

  restore(files: Record<string, string>): void {
    this.files = new Map(Object.entries(files))
  }
}

export function normalize(path: HomePath): HomePath {
  return path.replace(/^\.\//, '').replace(/^~\//, '').replace(/^\/+/, '').replace(/\\/g, '/')
}

export function seedHome(options?: { skillScale?: number }): HomeFs {
  const home = new HomeFs()
  home.write('SOUL.md', SOUL)
  home.write('BODY.md', buildBody())
  home.write('config.json', `${JSON.stringify({ ...DEFAULT_CONFIG, session_secrets: false }, null, 2)}\n`)
  home.write(
    'mcp.json',
    `${JSON.stringify(
      {
        mcpServers: {
          statuspage: {
            command: 'npx',
            args: ['-y', '@harbor/statuspage-mcp'],
            env: { STATUS_API_KEY: '$STATUS_API_KEY' },
          },
        },
      },
      null,
      2,
    )}\n`,
  )
  home.write('.env', ROOT_ENV)
  home.write('connectors/statuspage.env', 'STATUS_API_KEY=st_live_harbor_91aa22\n')
  home.write('users/mira.md', USER_MIRA)
  home.write('users/oren.md', USER_OREN)
  home.write('calendar/weekday-open.md', CAL_WEEKDAY)
  home.write('calendar/silent-slo.md', CAL_SILENT)
  home.write('calendar/disk-watch.md', CAL_DISK)
  home.write('.gitignore', 'sessions/\n__pycache__/\n.env\n*.env\n')
  home.write('sessions/20261229-090011-a1b2.jsonl', '{"role":"user","content":"prior transcript stays out of git"}\n')

  for (const skill of SKILLS) writeSkill(home, skill)

  const scale = options?.skillScale ?? 0
  if (scale > SKILLS.length) {
    for (let i = SKILLS.length; i < scale; i += 1) {
      const name = `archive/topic-${String(i + 1).padStart(3, '0')}`
      home.write(
        `skills/${name}/SKILL.md`,
        `# Topic ${i + 1}\n\nArchived procedure for Harbor Relay subject ${i + 1}. Search with mote recall.\n`,
      )
    }
  }
  return home
}

function writeSkill(home: HomeFs, skill: SkillSeed): void {
  home.write(`skills/${skill.name}/SKILL.md`, skill.entry)
  for (const [file, text] of Object.entries(skill.parts)) {
    home.write(`skills/${skill.name}/${file}`, text)
  }
  if (skill.env) home.write(`skills/${skill.name}/.env`, skill.env)
}

type SkillSeed = {
  name: string
  entry: string
  parts: Record<string, string>
  env?: string
}

const SOUL = `You are mote for Harbor Relay, the on-call agent of Northline Ops.
Be direct. Match the length of a reply to the weight of the ask.
Report what changed, what is verified and what is left.
When unsure, say so. No emoji. Answer in the language of the person who wrote.
`

function buildBody(): string {
  const head = `# Memory of Harbor Relay

Staging deploys with \`make ship-staging\`. Production deploys with \`make ship-prod\` after a green canary.
The pager is PagerDuty service \`harbor-edge\`. Status page is \`status.harbor-relay.example\`.
Primary region is \`eu-central-1\`. Failover region is \`eu-west-1\`.
Postgres primary is \`pg-harbor-a\`. Replica lag alarm fires at 8 seconds.
Redis cache cluster is \`cache-harbor\`. A flush needs two operators.
The error budget for checkout is 0.1 percent of monthly requests.
On-call rotates weekly on Monday 09:00 local. Handoff lives in skills/oncall-handoff.
Incident commander writes the timeline in the incident skill, not in this file.
`

  const facts = [
    'Canary holds for 12 minutes on 5 percent of traffic before a full prod roll.',
    'A 5xx spike above 2 percent for 3 minutes pages the primary.',
    'TLS certificates renew 21 days before expiry through the dns-tls skill.',
    'Queue workers drain with \`kubectl scale deploy/workers --replicas=0\` only after the lag is under 100.',
    'Feature flags live in the flags service; a kill switch is \`checkout.kill\`.',
    'Backups of pg-harbor-a run at 02:15 and are restored with the backup-restore skill.',
    'The API gateway rate-limits anonymous traffic at 40 rps per IP.',
    'Log forensic queries start from request-id, never from a user email.',
    'Change windows are Tuesday and Thursday 10:00-16:00 local.',
    'A rollback is \`make rollback SHA=<previous>\` and is owned by the incident commander.',
  ]

  let body = head
  let n = 0
  while (body.length < 6400) {
    const fact = facts[n % facts.length]
    body += `\n## Note ${n + 1}\n${fact} Recorded during week ${(n % 12) + 1} of the Harbor Relay runbook cycle. The durable rule stays here; the procedure stays in the matching skill.\n`
    n += 1
  }
  body += '\n## Tail memory\nThe last canary of billing-webhooks failed on header \`X-Harbor-Signature\`. The fix is in skills/billing-webhooks/signatures.md and is past the prompt cutoff.\n'
  return body
}

const ROOT_ENV = `PAGERDUTY_TOKEN=pd_live_n0rth_77c1aa
HARBOR_DEPLOY_KEY=dk_live_ship_44bb19
STATUS_API_KEY=st_root_should_lose_to_connector
`

const USER_MIRA = `# Mira Chen
Called: Mira
Role: primary on-call for Harbor Relay edge
Writes: English, short incident notes
Prefers: timelines with request-id, no speculation

${'Mira owns the weekday pager and wants the first reply to name the failing service, the current error rate, and the last deploy SHA. '.repeat(18)}
`

const USER_OREN = `# Oren Hale
Called: Oren
Role: platform engineer, change windows
Writes: English, numbered steps
Prefers: rollback commands before root-cause essays

${'Oren reviews production changes and wants the blast radius, the canary result, and the exact rollback command before any narrative. '.repeat(18)}
`

const CAL_WEEKDAY = `---
when: 0 9 * * 1-5
run: ./skills/oncall-handoff/open-orders.sh
to: https://ops.harbor-relay.example/v1/chat/completions
---
Say which overnight pages still need a person. Answer [SILENT] if none does.
`

const CAL_SILENT = `---
when: every 15m
run: ./skills/slo-error-budget/check.sh
---
If the checkout error budget is intact, answer [SILENT]. Otherwise name the burn rate.
`

const CAL_DISK = `---
when: 0 * * * *
run: df -h /var/lib/harbor
---
Report volumes above 85 percent. Answer [SILENT] if every volume is under the line.
`

const SKILLS: SkillSeed[] = [
  skill('incident-runbook', 'Incident command for Harbor Relay pages.', {
    'severity.md': '# Severity\n\nSEV1 is checkout down. SEV2 is elevated 5xx. SEV3 is a single replica.\nThe commander names severity in the first five minutes.\n',
    'timeline.md': '# Timeline\n\nWrite UTC timestamps, request-id samples, and the last deploy SHA.\nDo not paste raw tokens from the environment.\n',
  }),
  skill('deploy-pipeline', 'Ship staging and production for Harbor Relay.', {
    'canary.md': '# Canary\n\nHold 12 minutes at 5 percent. Abort if 5xx exceeds 1 percent.\n',
    'rollback.md': '# Rollback\n\n`make rollback SHA=<previous>` restores the last known good build.\n',
  }),
  skill('postgres-ops', 'Postgres primary pg-harbor-a and replica lag.', {
    'lag.md': '# Replica lag\n\nAlarm at 8 seconds. Fail reads to primary only with commander approval.\n',
    'locks.md': '# Locks\n\nA lock wait over 30 seconds is a SEV2 if checkout writes stall.\n',
  }),
  skill('kubernetes-triage', 'Cluster triage for Harbor Relay workloads.', {
    'crashloop.md': '# CrashLoop\n\nRead the last 80 lines of the pod log. Check the probe path `/healthz`.\n',
    'nodes.md': '# Nodes\n\nA NotReady node is drained only after a replacement is Ready.\n',
  }),
  skill(
    'observability',
    'Metrics, traces and the status page for Harbor Relay.',
    {
      'dashboards.md': '# Dashboards\n\nStart with `harbor-edge` RED metrics, then the checkout funnel.\n',
      'traces.md': '# Traces\n\nA slow checkout trace is sampled by request-id from the gateway.\n',
    },
    'STATUS_API_KEY=st_skill_observability_55cc\nPAGERDUTY_TOKEN=pd_skill_obs_override_12\n',
  ),
  skill('oncall-handoff', 'Weekly on-call handoff every Monday 09:00.', {
    'open-orders.sh': '#!/bin/sh\necho "open pages: 0"\n',
    'checklist.md': '# Handoff checklist\n\nOpen pages, error budget, pending deploys, certificate dates.\n',
  }),
  skill('api-gateway', 'Edge gateway limits and auth for Harbor Relay.', {
    'limits.md': '# Limits\n\nAnonymous traffic is 40 rps per IP. Authenticated traffic is 200 rps.\n',
    'auth.md': '# Auth\n\nA 401 spike after a deploy is a bad key rotation, not a traffic event.\n',
  }),
  skill('secrets-rotation', 'Rotate deploy and pager tokens without leaking values.', {
    'order.md': '# Rotation order\n\nWrite the new value with mote secret, bounce the process, then revoke the old value.\n',
  }),
  skill('cache-redis', 'Redis cluster cache-harbor.', {
    'flush.md': '# Flush\n\nA flush needs two operators. Prefer key-scoped deletes.\n',
    'memory.md': '# Memory\n\nEviction above 2 percent of keys in five minutes is a SEV3.\n',
  }),
  skill('queue-workers', 'Background workers and queue lag.', {
    'drain.md': '# Drain\n\nScale workers to zero only after lag is under 100.\n',
    'poison.md': '# Poison messages\n\nPark a poison message in `dead-letter` and page the owner of the skill.\n',
  }),
  skill('billing-webhooks', 'Inbound billing webhooks and signature checks.', {
    'signatures.md': '# Signatures\n\nHeader `X-Harbor-Signature` is HMAC-SHA256 of the raw body. A mismatch is dropped and counted.\nThe last canary failed because the verifier trimmed whitespace before hashing.\n',
    'retries.md': '# Retries\n\nThe provider retries for 24 hours. Idempotency key is the event id.\n',
  }),
  skill('feature-flags', 'Flag service and kill switches.', {
    'kill.md': '# Kill switch\n\n`checkout.kill` disables checkout writes. Announce on the status page.\n',
  }),
  skill('ci-failures', 'CI failures on the Harbor Relay monorepo.', {
    'flakes.md': '# Flakes\n\nA test that fails twice on main is quarantined the same day.\n',
  }),
  skill('dns-tls', 'DNS and TLS for harbor-relay.example.', {
    'renew.md': '# Renew\n\nCertificates renew 21 days before expiry. A failed renew pages platform.\n',
  }),
  skill('backup-restore', 'Backup and restore of pg-harbor-a.', {
    'restore.md': '# Restore\n\nRestore to a scratch instance first. Never restore over primary.\n',
  }),
  skill('slo-error-budget', 'Checkout SLO and error budget.', {
    'check.sh': '#!/bin/sh\necho "budget remaining: 64%"\n',
    'burn.md': '# Burn rate\n\nA 14.4x burn for one hour consumes 2 percent of the monthly budget.\n',
  }),
  skill('log-forensics', 'Log search for Harbor Relay incidents.', {
    'request-id.md': '# Request id\n\nStart from request-id. Do not search by email or token.\n',
  }),
  skill('change-management', 'Change windows and blast radius.', {
    'windows.md': '# Windows\n\nProduction changes land Tuesday and Thursday 10:00-16:00 local.\n',
  }),
]

function skill(name: string, summary: string, parts: Record<string, string>, env?: string): SkillSeed {
  const links = Object.keys(parts)
    .filter((file) => file.endsWith('.md'))
    .map((file) => `- [${file.replace(/\.md$/, '')}](${file})`)
    .join('\n')
  return {
    name,
    env,
    parts,
    entry: `# ${name}\n\n${summary}\n\nShared rules live here. Read a part only when the task needs it.\n\n${links}\n`,
  }
}
