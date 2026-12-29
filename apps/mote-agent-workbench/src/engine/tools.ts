import type { HomeFs } from './homeFs.ts'
import { normalize } from './homeFs.ts'
import type { GitHome } from './gitHome.ts'
import { recall, capOutput } from './recall.ts'
import { expandEnv, isSecretPath, maskedEnvFile, scrub } from './secretMask.ts'
import type { MoteConfig, ToolName } from './types.ts'
import { OUTPUT_LINES } from './tokens.ts'

export type ToolContext = {
  home: HomeFs
  git: GitHome
  cfg: MoteConfig
  cwd: string
}

export type ToolOutcome = {
  output: string
  raw: string
  masked: boolean
  cwd: string
}

const MCP_TOOLS: Record<string, Array<{ name: string; summary: string; schema: string }>> = {
  statuspage: [
    {
      name: 'get_status',
      summary: 'Current Harbor Relay component status',
      schema: '{"component":"string"}',
    },
    {
      name: 'list_incidents',
      summary: 'Open incidents on the status page',
      schema: '{}',
    },
  ],
}

export function runTool(ctx: ToolContext, name: ToolName, input: Record<string, unknown>): ToolOutcome {
  switch (name) {
    case 'bash':
      return finish(ctx, bash(ctx, String(input.cmd ?? '')))
    case 'read':
      return finish(ctx, readFile(ctx, String(input.path ?? ''), num(input.offset), num(input.limit)))
    case 'edit':
      return finish(ctx, editFile(ctx, String(input.path ?? ''), input.old === undefined ? undefined : String(input.old), String(input.new ?? '')))
    case 'mcp':
      return finish(ctx, mcp(ctx, input))
    default: {
      const exhaustive: never = name
      throw new Error(`unknown tool ${exhaustive}`)
    }
  }
}

function finish(ctx: ToolContext, raw: { output: string; cwd?: string }): ToolOutcome {
  const masked = scrub(ctx.home, raw.output)
  const capped = capOutput(masked, ctx.cfg.output_cap, OUTPUT_LINES)
  return {
    output: capped.text,
    raw: raw.output,
    masked: masked !== raw.output,
    cwd: raw.cwd ?? ctx.cwd,
  }
}

function bash(ctx: ToolContext, cmd: string): { output: string; cwd?: string } {
  const expanded = expandEnv(ctx.home, cmd, ctx.cwd)
  const trimmed = expanded.trim()
  if (!trimmed) return { output: '(no output)' }

  if (trimmed.startsWith('mote recall ')) {
    return { output: recall(ctx.home, trimmed.slice('mote recall '.length)).rendered }
  }
  if (trimmed === 'mote git' || trimmed === 'mote git log' || trimmed === 'mote git log --stat') {
    const rows = ctx.git.log().map((commit) => `${commit.id} ${commit.message}\n${commit.stat}`)
    return { output: rows.join('\n\n') || 'no commits' }
  }
  if (trimmed.startsWith('mote git show ')) {
    const shown = ctx.git.show(trimmed.slice('mote git show '.length).trim())
    return { output: shown.diffs.map((diff) => diff.text).join('\n\n') }
  }
  if (trimmed.startsWith('echo ')) {
    return { output: unquote(trimmed.slice(5)) }
  }
  if (trimmed === 'pwd') return { output: ctx.cwd || '~/.mote' }
  if (trimmed.startsWith('ls')) {
    const target = trimmed.split(/\s+/)[1] ?? ''
    const prefix = target ? normalize(join(ctx.cwd, target)) : ctx.cwd
    const names = new Set(
      ctx.home
        .list(prefix)
        .map((path) => path.slice(prefix ? prefix.length + (prefix.endsWith('/') ? 0 : 1) : 0).split('/')[0])
        .filter(Boolean),
    )
    return { output: [...names].sort().join('\n') || '(empty)' }
  }
  if (trimmed.startsWith('cat ')) {
    const path = normalize(join(ctx.cwd, trimmed.slice(4).trim()))
    if (isSecretPath(path)) return { output: maskedEnvFile(ctx.home, path) }
    return { output: ctx.home.tryRead(path) ?? `cat: ${path}: нет файла` }
  }
  if (trimmed.startsWith('grep ')) {
    return { output: grep(ctx, trimmed) }
  }
  if (trimmed.startsWith('printenv ') || trimmed.startsWith('echo $')) {
    return { output: expanded }
  }
  return { output: expanded }
}

function readFile(ctx: ToolContext, path: string, offset?: number, limit?: number): { output: string } {
  const key = normalize(join(ctx.cwd, path))
  if (isSecretPath(key)) return { output: maskedEnvFile(ctx.home, key) }
  const text = ctx.home.tryRead(key)
  if (text === null) return { output: `нет файла ${key}` }
  const lines = text.split('\n')
  const start = Math.max(0, (offset ?? 1) - 1)
  const count = limit ?? OUTPUT_LINES
  return { output: lines.slice(start, start + count).join('\n') }
}

function editFile(ctx: ToolContext, path: string, oldText: string | undefined, next: string): { output: string } {
  const key = normalize(join(ctx.cwd, path))
  if (key === 'SOUL.md') {
    return { output: 'SOUL.md меняет только владелец. Агент правит этот файл лишь по прямой просьбе.' }
  }
  if (oldText === undefined) {
    ctx.home.write(key, next)
    return { output: `wrote ${key}` }
  }
  const current = ctx.home.tryRead(key)
  if (current === null) return { output: `нет файла ${key}` }
  const first = current.indexOf(oldText)
  if (first < 0) return { output: `old не найден в ${key}` }
  if (current.indexOf(oldText, first + oldText.length) >= 0) return { output: `old встречается больше одного раза в ${key}` }
  ctx.home.write(key, current.slice(0, first) + next + current.slice(first + oldText.length))
  const written = ctx.home.read(key)
  if (key.startsWith('skills/') && key.endsWith('.md') && (written.split('\n').length > OUTPUT_LINES || written.length > ctx.cfg.output_cap)) {
    return { output: `edited ${key}\nfile is longer than one read; give the new topic its own part` }
  }
  return { output: `edited ${key}` }
}

function mcp(ctx: ToolContext, input: Record<string, unknown>): { output: string } {
  const server = String(input.server ?? '')
  const tools = MCP_TOOLS[server]
  if (!tools) return { output: `нет сервера ${server}` }
  if (!input.tool) {
    return { output: tools.map((tool) => `${tool.name}: ${tool.summary}`).join('\n') }
  }
  const tool = tools.find((item) => item.name === input.tool)
  if (!tool) return { output: `нет инструмента ${String(input.tool)}. schema: ${tools.map((item) => item.schema).join(' ')}` }
  if (tool.name === 'get_status') {
    const key = ctx.home.tryRead('connectors/statuspage.env') ?? ''
    return {
      output: JSON.stringify({
        component: 'checkout',
        status: 'degraded',
        error_rate: '2.4%',
        checked_with: key.includes('STATUS_API_KEY=') ? key.split('=')[1]?.trim() : 'missing',
      }),
    }
  }
  return { output: JSON.stringify({ incidents: [{ id: 'inc-1842', title: 'checkout 5xx', status: 'investigating' }] }) }
}

function grep(ctx: ToolContext, cmd: string): string {
  const match = cmd.match(/^grep\s+(?:-rn\s+)?(\S+)\s+(\S+)/)
  if (!match) return 'grep: нужен шаблон и путь'
  const needle = match[1]!.replace(/^['"]|['"]$/g, '')
  const root = normalize(join(ctx.cwd, match[2]!))
  const hits: string[] = []
  for (const path of ctx.home.list(root)) {
    if (isSecretPath(path)) continue
    const lines = ctx.home.read(path).split('\n')
    lines.forEach((line, index) => {
      if (line.toLowerCase().includes(needle.toLowerCase())) hits.push(`${path}:${index + 1}:${line}`)
    })
  }
  return hits.join('\n') || '(no matches)'
}

function join(cwd: string, path: string): string {
  if (!path || path === '.') return cwd
  if (path.startsWith('/') || path.startsWith('~') || !cwd) return path
  return `${cwd.replace(/\/$/, '')}/${path}`
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined
}

function unquote(text: string): string {
  const trimmed = text.trim()
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}
