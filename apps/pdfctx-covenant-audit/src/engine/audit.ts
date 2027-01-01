import type { AuditEntry } from './types'

export class AuditLog {
  private entries: AuditEntry[] = []
  private nextId = 1
  private cumulative = 0

  record(tool: string, args: Record<string, unknown>, latencyMs: number, pagesRead: number, nodesRead: number, tokens: number): AuditEntry {
    this.cumulative += tokens
    const entry: AuditEntry = {
      id: this.nextId++,
      ts: new Date().toISOString(),
      tool,
      args,
      latencyMs: Number(latencyMs.toFixed(2)),
      pagesRead,
      nodesRead,
      tokens,
      cumulativeTokens: this.cumulative,
    }
    this.entries.push(entry)
    return entry
  }

  list(): AuditEntry[] {
    return [...this.entries]
  }

  clear(): void {
    this.entries = []
    this.cumulative = 0
    this.nextId = 1
  }
}

export function timed<T>(fn: () => T): { value: T; latencyMs: number } {
  const start = performance.now()
  const value = fn()
  return { value, latencyMs: performance.now() - start }
}
