import type { ContractCheck } from '../domain/types.ts'

const ASSERT_LINE = /^\s*assert\s+(.+?)(?:,\s*"([^"]*)")?\s*$/
const ASSERT_FAIL =
  /invariant violation on 'assert':\s*(.*?)\s*\(expected\s+(.+?)\s+\(delta=([+-]?\d+(?:\.\d+)?)\)\)/

export interface ParsedAssert {
  source: string
  expression: string
  message: string
}

export function parseAsserts(code: string): ParsedAssert[] {
  const found: ParsedAssert[] = []
  for (const line of code.split('\n')) {
    const match = line.match(ASSERT_LINE)
    if (!match) continue
    found.push({
      source: line.trim(),
      expression: match[1].trim(),
      message: match[2]?.trim() || match[1].trim(),
    })
  }
  return found
}

export function stripAsserts(code: string): string {
  return code
    .split('\n')
    .filter((line) => !ASSERT_LINE.test(line))
    .join('\n')
}

export function parseAssertFailure(diagnostic: string): {
  message: string
  expected: string
  deltaMm: number
} | null {
  const match = diagnostic.match(ASSERT_FAIL)
  if (!match) return null
  return {
    message: match[1].trim(),
    expected: match[2].trim(),
    deltaMm: Number(match[3]),
  }
}

export function contractsFromSuccess(code: string, observation: string): ContractCheck[] {
  return parseAsserts(code).map((item) => ({
    source: item.source,
    message: item.message,
    status: 'pass',
    detail: measuredDetail(item.expression, observation) ?? 'контракт выполнен',
    deltaMm: 0,
  }))
}

export function contractsFromFailure(code: string, diagnostic: string): ContractCheck[] {
  const parsed = parseAsserts(code)
  const failure = parseAssertFailure(diagnostic)
  if (!failure) {
    return parsed.map((item) => ({
      source: item.source,
      message: item.message,
      status: 'skipped',
      detail: diagnostic,
      deltaMm: null,
    }))
  }
  let failedSeen = false
  return parsed.map((item) => {
    if (!failedSeen && item.message === failure.message) {
      failedSeen = true
      return {
        source: item.source,
        message: item.message,
        status: 'fail',
        detail: `${failure.expected}, дельта ${failure.deltaMm.toFixed(3)} мм`,
        deltaMm: failure.deltaMm,
      }
    }
    if (!failedSeen) {
      return {
        source: item.source,
        message: item.message,
        status: 'pass',
        detail: 'контракт выполнен до точки отказа',
        deltaMm: 0,
      }
    }
    return {
      source: item.source,
      message: item.message,
      status: 'skipped',
      detail: 'проверка не выполнялась после отказа',
      deltaMm: null,
    }
  })
}

function measuredDetail(expression: string, observation: string): string | null {
  if (expression.startsWith('clearance(')) {
    const match = observation.match(/clearance\([^)]+\):\s+\w+\s+min_dist=([0-9.]+)/)
    if (match) return `измеренный зазор ${match[1]} мм`
  }
  if (expression.startsWith('swing_clear(')) {
    const match = observation.match(/swing_clear\([^)]+\):\s+\w+\s+min_dist=([0-9.]+)/)
    if (match) return `минимальный зазор поворота ${match[1]} мм`
  }
  if (expression.startsWith('size_x(') || expression.startsWith('size_y(') || expression.startsWith('size_z(')) {
    const size = observation.match(/size=\[([0-9.]+),([0-9.]+),([0-9.]+)\]/)
    if (size) {
      const axis = expression.startsWith('size_x(') ? 1 : expression.startsWith('size_y(') ? 2 : 3
      return `измеренный габарит ${size[axis]} мм`
    }
    return 'габарит совпал с контрактом'
  }
  if (expression.startsWith('section_loops(')) {
    const match = observation.match(/section\([^)]+\):\s+loops=([0-9.]+)/)
    if (match) return `контуров сечения ${match[1]}`
  }
  return null
}
