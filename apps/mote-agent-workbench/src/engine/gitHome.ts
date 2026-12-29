import type { HomeFs } from './homeFs.ts'
import { isSecretPath } from './secretMask.ts'
import type { GitCommit, UnifiedDiff } from './types.ts'

const IGNORE_PREFIX = ['sessions/', '.git/']

export class GitHome {
  commits: GitCommit[] = []
  head: string | null = null
  home: HomeFs

  constructor(home: HomeFs) {
    this.home = home
  }

  tracked(): boolean {
    return this.commits.length > 0
  }

  init(message = 'init'): GitCommit {
    if (this.tracked()) return this.commits[0]!
    return this.commit(message)
  }

  commit(message: string): GitCommit {
    const files = trackedSnapshot(this.home)
    const parent = this.head
    const previous = parent ? this.commits.find((item) => item.id === parent)?.files ?? {} : {}
    const changed = changedPaths(previous, files)
    const id = shortId(`${parent ?? 'root'}:${message}:${changed.join(',')}:${this.commits.length}`)
    const commit: GitCommit = {
      id,
      parent,
      message,
      at: Date.now() + this.commits.length,
      files,
      changed,
      stat: formatStat(previous, files, changed),
    }
    this.commits.push(commit)
    this.head = id
    return commit
  }

  log(): GitCommit[] {
    return [...this.commits].reverse()
  }

  show(id: string): { commit: GitCommit; diffs: UnifiedDiff[] } {
    const commit = this.must(id)
    const parent = commit.parent ? this.must(commit.parent).files : {}
    const diffs = commit.changed.map((path) => ({
      path,
      text: unifiedDiff(path, parent[path] ?? '', commit.files[path] ?? ''),
    }))
    return { commit, diffs }
  }

  revert(id: string): GitCommit {
    const commit = this.must(id)
    const parentFiles = commit.parent ? this.must(commit.parent).files : {}
    for (const path of commit.changed) {
      if (path in parentFiles) this.home.write(path, parentFiles[path] ?? '')
      else this.home.delete(path)
    }
    return this.commit(`Revert "${commit.message}"`)
  }

  private must(id: string): GitCommit {
    const commit = this.commits.find((item) => item.id === id || item.id.startsWith(id))
    if (!commit) throw new Error(`нет коммита ${id}`)
    return commit
  }
}

export function trackedSnapshot(home: HomeFs): Record<string, string> {
  const files: Record<string, string> = {}
  for (const path of home.list()) {
    if (IGNORE_PREFIX.some((prefix) => path.startsWith(prefix))) continue
    if (isSecretPath(path)) continue
    files[path] = home.read(path)
  }
  return files
}

export function unifiedDiff(path: string, before: string, after: string): string {
  if (before === after) return `--- a/${path}\n+++ b/${path}\n`
  const a = before.split('\n')
  const b = after.split('\n')
  const rows = lcsDiff(a, b)
  const lines = [`--- a/${path}`, `+++ b/${path}`, `@@ -1,${a.length} +1,${b.length} @@`]
  for (const row of rows) lines.push(row)
  return lines.join('\n')
}

function lcsDiff(a: string[], b: string[]): string[] {
  const n = a.length
  const m = b.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i]![j] = a[i] === b[j] ? (dp[i + 1]![j + 1] ?? 0) + 1 : Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0)
    }
  }
  const out: string[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push(` ${a[i]}`)
      i += 1
      j += 1
    } else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      out.push(`-${a[i]}`)
      i += 1
    } else {
      out.push(`+${b[j]}`)
      j += 1
    }
  }
  while (i < n) {
    out.push(`-${a[i]}`)
    i += 1
  }
  while (j < m) {
    out.push(`+${b[j]}`)
    j += 1
  }
  return out
}

function changedPaths(before: Record<string, string>, after: Record<string, string>): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  return [...keys].filter((path) => before[path] !== after[path]).sort()
}

function formatStat(before: Record<string, string>, after: Record<string, string>, changed: string[]): string {
  if (changed.length === 0) return 'nothing to commit'
  const lines = changed.map((path) => {
    const prev = before[path]?.split('\n').length ?? 0
    const next = after[path]?.split('\n').length ?? 0
    const delta = next - prev
    const sign = delta > 0 ? `+${delta}` : `${delta}`
    return ` ${path} | ${sign}`
  })
  lines.push(` ${changed.length} file${changed.length === 1 ? '' : 's'} changed`)
  return lines.join('\n')
}

function shortId(seed: string): string {
  let hash = 2166136261
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}
