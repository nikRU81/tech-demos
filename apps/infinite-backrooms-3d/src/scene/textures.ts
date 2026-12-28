import {
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three'
import type { PresetId } from '../world/types'

export type TexturePack = {
  wall: Texture
  floor: Texture
  ceiling: Texture
  metal: Texture
  door: Texture
}

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D недоступен')
  }
  return { canvas, ctx }
}

function toTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number): CanvasTexture {
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function noise(ctx: CanvasRenderingContext2D, size: number, alpha: number): void {
  const image = ctx.getImageData(0, 0, size, size)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    const n = (Math.random() - 0.5) * 28
    data[i] = Math.max(0, Math.min(255, (data[i] ?? 0) + n))
    data[i + 1] = Math.max(0, Math.min(255, (data[i + 1] ?? 0) + n))
    data[i + 2] = Math.max(0, Math.min(255, (data[i + 2] ?? 0) + n * 0.7))
    data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  ctx.globalAlpha = alpha
  ctx.globalAlpha = 1
}

function stain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
): void {
  const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(x, y, r, r * 0.72, 0.4, 0, Math.PI * 2)
  ctx.fill()
}

function officeWall(): HTMLCanvasElement {
  const size = 512
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#cbb56a'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#d4c27a'
  for (let y = 0; y < size; y += 64) {
    ctx.fillRect(0, y, size, 32)
  }
  ctx.strokeStyle = 'rgba(120, 96, 40, 0.28)'
  ctx.lineWidth = 2
  for (let x = 0; x <= size; x += 32) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, size)
    ctx.stroke()
  }
  for (let y = 0; y <= size; y += 32) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(size, y)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(168, 132, 58, 0.18)'
  for (let y = 16; y < size; y += 64) {
    for (let x = 16; x < size; x += 64) {
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  stain(ctx, 90, 140, 70, 'rgba(92, 70, 28, 0.38)')
  stain(ctx, 340, 280, 90, 'rgba(78, 62, 24, 0.32)')
  stain(ctx, 210, 430, 60, 'rgba(110, 84, 30, 0.28)')
  stain(ctx, 460, 60, 50, 'rgba(70, 58, 22, 0.3)')
  noise(ctx, size, 1)
  return canvas
}

function poolWall(): HTMLCanvasElement {
  const size = 512
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#d5e4e0'
  ctx.fillRect(0, 0, size, size)
  const tile = 64
  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      const shade = 210 + ((x + y) % 17)
      ctx.fillStyle = `rgb(${shade - 18}, ${shade + 8}, ${shade + 4})`
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4)
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      ctx.fillRect(x + 6, y + 6, tile - 18, 8)
    }
  }
  ctx.strokeStyle = '#8fb0aa'
  ctx.lineWidth = 3
  for (let i = 0; i <= size; i += tile) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, size)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i)
    ctx.lineTo(size, i)
    ctx.stroke()
  }
  stain(ctx, 180, 360, 80, 'rgba(40, 90, 86, 0.28)')
  stain(ctx, 400, 120, 70, 'rgba(30, 70, 72, 0.22)')
  noise(ctx, size, 1)
  return canvas
}

function archiveWall(): HTMLCanvasElement {
  const size = 512
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#3a2a24'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#4a342c'
  for (let y = 0; y < size; y += 48) {
    ctx.fillRect(0, y, size, 40)
    ctx.fillStyle = '#2a1c18'
    ctx.fillRect(0, y + 40, size, 8)
    ctx.fillStyle = '#4a342c'
  }
  ctx.strokeStyle = 'rgba(180, 90, 50, 0.18)'
  ctx.lineWidth = 1
  for (let x = 24; x < size; x += 48) {
    ctx.strokeRect(x, 8, 28, 32)
  }
  stain(ctx, 120, 200, 90, 'rgba(20, 8, 6, 0.45)')
  stain(ctx, 380, 340, 100, 'rgba(80, 20, 12, 0.28)')
  noise(ctx, size, 1)
  return canvas
}

function officeFloor(): HTMLCanvasElement {
  const size = 512
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#8a7340'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 9000; i += 1) {
    const x = Math.random() * size
    const y = Math.random() * size
    const c = 90 + Math.random() * 50
    ctx.fillStyle = `rgba(${c + 20}, ${c}, ${c - 30}, 0.35)`
    ctx.fillRect(x, y, 2, 2)
  }
  ctx.strokeStyle = 'rgba(60, 48, 22, 0.25)'
  ctx.lineWidth = 2
  for (let i = 0; i <= size; i += 128) {
    ctx.strokeRect(i, 0, 128, size)
  }
  stain(ctx, 160, 200, 80, 'rgba(50, 40, 16, 0.3)')
  stain(ctx, 380, 400, 70, 'rgba(40, 32, 12, 0.28)')
  noise(ctx, size, 1)
  return canvas
}

function poolFloor(): HTMLCanvasElement {
  const size = 512
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#b7ccc8'
  ctx.fillRect(0, 0, size, size)
  const tile = 64
  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      ctx.fillStyle = (x + y) % 128 === 0 ? '#cfe0dc' : '#c3d6d2'
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4)
    }
  }
  ctx.strokeStyle = '#7f9e99'
  ctx.lineWidth = 3
  for (let i = 0; i <= size; i += tile) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, size)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i)
    ctx.lineTo(size, i)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(180, 230, 224, 0.18)'
  ctx.fillRect(0, 180, size, 40)
  ctx.fillRect(40, 0, 30, size)
  stain(ctx, 260, 260, 110, 'rgba(50, 110, 108, 0.22)')
  noise(ctx, size, 1)
  return canvas
}

function archiveFloor(): HTMLCanvasElement {
  const size = 512
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#2a221c'
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(70, 50, 40, 0.5)'
  ctx.lineWidth = 2
  for (let i = 0; i <= size; i += 64) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, size)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i)
    ctx.lineTo(size, i)
    ctx.stroke()
  }
  stain(ctx, 200, 180, 90, 'rgba(10, 6, 4, 0.4)')
  noise(ctx, size, 1)
  return canvas
}

function ceilingGrid(tint: string, panel: string, grout: string): HTMLCanvasElement {
  const size = 512
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = grout
  ctx.fillRect(0, 0, size, size)
  const tile = 64
  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      const lit = (x / tile + y / tile) % 4 === 0
      ctx.fillStyle = lit ? panel : tint
      ctx.fillRect(x + 3, y + 3, tile - 6, tile - 6)
      ctx.fillStyle = 'rgba(255,255,255,0.08)'
      ctx.fillRect(x + 6, y + 6, tile - 12, 6)
      if (!lit) {
        ctx.fillStyle = 'rgba(0,0,0,0.08)'
        for (let i = 0; i < 18; i += 1) {
          ctx.fillRect(x + 8 + (i % 6) * 8, y + 16 + Math.floor(i / 6) * 12, 2, 2)
        }
      }
    }
  }
  noise(ctx, size, 1)
  return canvas
}

function metalSheet(): HTMLCanvasElement {
  const size = 256
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#8d9094'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 1) {
    const v = 130 + Math.sin(y * 0.35) * 12 + (y % 7)
    ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 4})`
    ctx.fillRect(0, y, size, 1)
  }
  ctx.strokeStyle = 'rgba(40,40,42,0.35)'
  ctx.strokeRect(8, 8, size - 16, size - 16)
  ctx.fillStyle = '#5c5f63'
  for (const [x, y] of [
    [16, 16],
    [size - 16, 16],
    [16, size - 16],
    [size - 16, size - 16],
  ] as const) {
    ctx.beginPath()
    ctx.arc(x, y, 4, 0, Math.PI * 2)
    ctx.fill()
  }
  noise(ctx, size, 1)
  return canvas
}

function doorSheet(glow: boolean): HTMLCanvasElement {
  const size = 256
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = glow ? '#c9b15a' : '#6e6248'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = glow ? '#efe08a' : '#8a7a58'
  ctx.fillRect(18, 18, size - 36, size - 36)
  ctx.fillStyle = '#3a3428'
  ctx.fillRect(size - 58, size / 2 - 8, 22, 16)
  if (glow) {
    stain(ctx, size / 2, size / 2, 90, 'rgba(255, 230, 120, 0.45)')
  }
  noise(ctx, size, 1)
  return canvas
}

export function buildTextures(preset: PresetId): TexturePack {
  switch (preset) {
    case 'office-1986':
      return {
        wall: toTexture(officeWall(), 1, 1),
        floor: toTexture(officeFloor(), 8, 8),
        ceiling: toTexture(ceilingGrid('#d8d0b4', '#fff6d0', '#9a9070'), 8, 8),
        metal: toTexture(metalSheet(), 1, 1),
        door: toTexture(doorSheet(false), 1, 1),
      }
    case 'abandoned-pool':
      return {
        wall: toTexture(poolWall(), 1, 1),
        floor: toTexture(poolFloor(), 8, 8),
        ceiling: toTexture(ceilingGrid('#c5d4d0', '#e8fff8', '#7f9a96'), 8, 8),
        metal: toTexture(metalSheet(), 1, 1),
        door: toTexture(doorSheet(false), 1, 1),
      }
    case 'night-archive':
      return {
        wall: toTexture(archiveWall(), 1, 1),
        floor: toTexture(archiveFloor(), 8, 8),
        ceiling: toTexture(ceilingGrid('#3a3028', '#6a3020', '#241c18'), 8, 8),
        metal: toTexture(metalSheet(), 1, 1),
        door: toTexture(doorSheet(true), 1, 1),
      }
    default: {
      const exhaustive: never = preset
      return exhaustive
    }
  }
}

export function disposeTextures(pack: TexturePack): void {
  pack.wall.dispose()
  pack.floor.dispose()
  pack.ceiling.dispose()
  pack.metal.dispose()
  pack.door.dispose()
}
