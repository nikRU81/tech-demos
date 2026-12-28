import type { Callout, LaidOutCallout, Point } from '../domain/types.ts'
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../domain/types.ts'

export const LEFT_MARGIN = { x0: 16, x1: 200 }
export const RIGHT_MARGIN = { x0: 760, x1: 944 }
export const LABEL_WIDTH = 168
export const LABEL_HEIGHT = 36
export const LABEL_GAP = 10
export const SUBJECT_BOUNDS = { x0: 220, x1: 740, y0: 72, y1: 568 }

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function layoutCallouts(callouts: Callout[]): LaidOutCallout[] {
  const left = callouts.filter((item) => item.side === 'left')
  const right = callouts.filter((item) => item.side === 'right')
  return [...placeSide(left, 'left'), ...placeSide(right, 'right')]
}

function placeSide(callouts: Callout[], side: 'left' | 'right'): LaidOutCallout[] {
  const sorted = [...callouts].sort((a, b) => a.target.y - b.target.y)
  const placed: LaidOutCallout[] = []
  let cursor = 88
  for (const callout of sorted) {
    const desired = clamp(callout.target.y - LABEL_HEIGHT / 2, 80, CANVAS_HEIGHT - 56)
    const labelY = Math.max(desired, cursor)
    const labelX = side === 'left' ? LEFT_MARGIN.x0 : RIGHT_MARGIN.x0
    const elbowX = side === 'left' ? LEFT_MARGIN.x1 : RIGHT_MARGIN.x0
    placed.push({
      ...callout,
      labelX,
      labelY,
      elbowX,
      box: { x: labelX, y: labelY, w: LABEL_WIDTH, h: LABEL_HEIGHT },
    })
    cursor = labelY + LABEL_HEIGHT + LABEL_GAP
  }
  return placed
}

export function boxesOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export function labelsOverlap(laid: LaidOutCallout[]): boolean {
  for (let i = 0; i < laid.length; i += 1) {
    for (let j = i + 1; j < laid.length; j += 1) {
      if (boxesOverlap(laid[i].box, laid[j].box)) {
        return true
      }
    }
  }
  return false
}

export function labelsStayInMargins(laid: LaidOutCallout[]): boolean {
  return laid.every((item) => {
    const margin = item.side === 'left' ? LEFT_MARGIN : RIGHT_MARGIN
    const insideX = item.box.x >= margin.x0 && item.box.x + item.box.w <= margin.x1 + 8
    const insideY = item.box.y >= 64 && item.box.y + item.box.h <= CANVAS_HEIGHT - 24
    return insideX && insideY
  })
}

export function targetsStayOnSubject(callouts: Callout[]): boolean {
  return callouts.every((item) => pointInSubject(item.target))
}

export function pointInSubject(point: Point): boolean {
  return (
    point.x >= SUBJECT_BOUNDS.x0 &&
    point.x <= SUBJECT_BOUNDS.x1 &&
    point.y >= SUBJECT_BOUNDS.y0 &&
    point.y <= SUBJECT_BOUNDS.y1
  )
}

export function leaderPath(item: LaidOutCallout): string {
  const joinX = item.side === 'left' ? item.box.x + item.box.w : item.box.x
  const joinY = item.labelY + 12
  return `M ${item.target.x} ${item.target.y} L ${item.elbowX} ${item.target.y} L ${item.elbowX} ${joinY} L ${joinX} ${joinY}`
}

export function canvasSize(): { width: number; height: number } {
  return { width: CANVAS_WIDTH, height: CANVAS_HEIGHT }
}
