import { useEffect, useRef } from 'react'
import { cellIndex, isWalkable } from '../world/cells'
import { CHUNK_CELLS, CHUNK_WORLD } from '../world/constants'
import type { ChunkPlan } from '../world/types'
import type { HudSnapshot } from '../game/types'

type MinimapProps = {
  snapshot: HudSnapshot
  plans: Map<string, ChunkPlan>
}

export function Minimap({ snapshot, plans }: MinimapProps) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) {
      return
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }
    const size = canvas.width
    ctx.fillStyle = 'rgba(12, 10, 6, 0.72)'
    ctx.fillRect(0, 0, size, size)

    const cells = 5 * CHUNK_CELLS
    const cellPx = size / cells
    const originCx = snapshot.chunkX - 2
    const originCz = snapshot.chunkZ - 2

    for (const plan of plans.values()) {
      const ox = (plan.coord.cx - originCx) * CHUNK_CELLS
      const oz = (plan.coord.cz - originCz) * CHUNK_CELLS
      for (let lz = 0; lz < CHUNK_CELLS; lz += 1) {
        for (let lx = 0; lx < CHUNK_CELLS; lx += 1) {
          const kind = plan.cells[cellIndex(lx, lz)] ?? 'wall'
          ctx.fillStyle = isWalkable(kind) ? '#d8c57a' : '#3a3220'
          if (kind === 'exit') {
            ctx.fillStyle = '#f0e08a'
          }
          ctx.fillRect(ox * cellPx + lx * cellPx, oz * cellPx + lz * cellPx, cellPx - 0.4, cellPx - 0.4)
        }
      }
    }

    const localX = snapshot.x - originCx * CHUNK_WORLD
    const localZ = snapshot.z - originCz * CHUNK_WORLD
    const px = (localX / CHUNK_WORLD) * CHUNK_CELLS * cellPx
    const pz = (localZ / CHUNK_WORLD) * CHUNK_CELLS * cellPx
    ctx.save()
    ctx.translate(px, pz)
    ctx.rotate(-snapshot.yaw)
    ctx.fillStyle = '#fff4c8'
    ctx.beginPath()
    ctx.moveTo(0, -5)
    ctx.lineTo(3.5, 4)
    ctx.lineTo(-3.5, 4)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }, [snapshot, plans])

  return (
    <canvas
      ref={ref}
      width={148}
      height={148}
      className="h-[92px] w-[92px] rounded-md border border-white/15 shadow-lg sm:h-[132px] sm:w-[132px]"
      aria-label="Карта коридоров"
    />
  )
}
