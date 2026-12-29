import type { HomeFs } from './homeFs.ts'
import { normalize } from './homeFs.ts'
import type { SecretPair } from './types.ts'

const SENSITIVE = /KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL/i
const HARNESS = new Set(['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'OPENAI_API_KEY', 'MOTE_KEY'])

export function parseEnv(text: string): Record<string, string> {
  const found: Record<string, string> = {}
  for (const raw of text.split(/\r\n|\n|\r/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#') || !line.includes('=')) continue
    const eq = line.indexOf('=')
    let name = line.slice(0, eq).trim()
    if (name.startsWith('export ')) name = name.slice(7).trim()
    let value = line.slice(eq + 1).trim()
    if (value.length >= 2 && value[0] === value[value.length - 1] && (value[0] === '"' || value[0] === "'")) {
      value = value.slice(1, -1)
    }
    found[name] = value
  }
  return found
}

export function envFiles(home: HomeFs): string[] {
  return home.list().filter((path) => {
    if (path.startsWith('.git/')) return false
    if (path.startsWith('sessions/')) return false
    return path.endsWith('.env')
  })
}

export function heldSecrets(home: HomeFs): Record<string, string> {
  const found: Record<string, string> = {}
  const files = envFiles(home)
    .filter((path) => path.endsWith('/.env') || path === '.env')
    .sort((a, b) => a.split('/').length - b.split('/').length)
  for (const path of files) {
    Object.assign(found, parseEnv(home.read(path)))
  }
  return found
}

export function secretPairs(home: HomeFs): SecretPair[] {
  const pairs: SecretPair[] = []
  for (const path of envFiles(home)) {
    const parsed = parseEnv(home.read(path))
    for (const [name, value] of Object.entries(parsed)) {
      if (value.length >= 4) pairs.push({ name, value, source: path })
    }
  }
  return pairs
}

export function resolveSecret(home: HomeFs, name: string, cwd = ''): { value: string; source: string } | null {
  const dirs = ancestry(cwd)
  let hit: { value: string; source: string } | null = null
  for (const dir of dirs) {
    const path = dir ? `${dir}/.env` : '.env'
    if (!home.exists(path)) continue
    const parsed = parseEnv(home.read(path))
    if (name in parsed) hit = { value: parsed[name] ?? '', source: path }
  }
  return hit
}

export function scrub(home: HomeFs, text: string, extraEnv: Record<string, string> = {}): string {
  const pairs = secretPairs(home).map((pair) => [pair.value, pair.name] as const)
  for (const [name, value] of Object.entries(extraEnv)) {
    if (value.length >= 8 && (HARNESS.has(name) || SENSITIVE.test(name))) {
      pairs.push([value, name])
    }
  }
  pairs.sort((a, b) => b[0].length - a[0].length)
  let out = text
  for (const [value, name] of pairs) {
    out = out.split(value).join(`$${name}`)
  }
  return out
}

export function maskedEnvFile(home: HomeFs, path: string): string {
  const parsed = parseEnv(home.tryRead(path) ?? '')
  const names = Object.keys(parsed)
  if (names.length === 0) return '(no secrets here)'
  return names.map((name) => `${name}=(set; available to shell commands as $${name})`).join('\n')
}

export function isSecretPath(path: string): boolean {
  const key = normalize(path)
  return key.endsWith('.env')
}

export function expandEnv(home: HomeFs, command: string, cwd = ''): string {
  return command.replace(/\$([A-Z_][A-Z0-9_]*)/g, (whole, name: string) => {
    if (HARNESS.has(name)) return whole
    const resolved = resolveSecret(home, name, cwd) ?? (heldSecrets(home)[name] ? { value: heldSecrets(home)[name] ?? '', source: '' } : null)
    return resolved ? resolved.value : whole
  })
}

function ancestry(cwd: string): string[] {
  const clean = normalize(cwd)
  if (!clean) return ['']
  const bits = clean.split('/').filter(Boolean)
  const dirs = ['']
  for (let i = 1; i <= bits.length; i += 1) dirs.push(bits.slice(0, i).join('/'))
  return dirs
}
