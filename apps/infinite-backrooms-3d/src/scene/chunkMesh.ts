import {
  BoxGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  type BufferGeometry,
  type Material,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { cellIndex, isWalkable } from '../world/cells'
import {
  CEILING_HEIGHT,
  CELL_SIZE,
  CHUNK_CELLS,
  CHUNK_WORLD,
} from '../world/constants'
import type { CellKind, ChunkPlan } from '../world/types'
import type { SceneMaterials } from './materials'

export type ChunkView = {
  key: string
  plan: ChunkPlan
  group: Group
  panels: Mesh[]
}

function transformedBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): BufferGeometry {
  const geometry = new BoxGeometry(w, h, d)
  geometry.translate(x, y, z)
  return geometry
}

function mergeOrEmpty(parts: BufferGeometry[]): BufferGeometry | null {
  if (parts.length === 0) {
    return null
  }
  const merged = mergeGeometries(parts, false)
  for (const part of parts) {
    part.dispose()
  }
  return merged
}

function addMerged(
  group: Group,
  parts: BufferGeometry[],
  material: Material,
): void {
  const geometry = mergeOrEmpty(parts)
  if (!geometry) {
    return
  }
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = false
  mesh.receiveShadow = false
  group.add(mesh)
}

function cellKind(plan: ChunkPlan, lx: number, lz: number): CellKind {
  return plan.cells[cellIndex(lx, lz)] ?? 'wall'
}

export function buildChunkView(plan: ChunkPlan, materials: SceneMaterials): ChunkView {
  const group = new Group()
  const originX = plan.coord.cx * CHUNK_WORLD
  const originZ = plan.coord.cz * CHUNK_WORLD
  const midX = originX + CHUNK_WORLD / 2
  const midZ = originZ + CHUNK_WORLD / 2

  const floor = new PlaneGeometry(CHUNK_WORLD, CHUNK_WORLD)
  floor.rotateX(-Math.PI / 2)
  floor.translate(midX, 0, midZ)
  group.add(new Mesh(floor, materials.floor))

  const ceiling = new PlaneGeometry(CHUNK_WORLD, CHUNK_WORLD)
  ceiling.rotateX(Math.PI / 2)
  ceiling.translate(midX, CEILING_HEIGHT, midZ)
  group.add(new Mesh(ceiling, materials.ceiling))

  const wallParts: BufferGeometry[] = []
  const columnParts: BufferGeometry[] = []
  const doorParts: BufferGeometry[] = []
  const metalParts: BufferGeometry[] = []
  const exitParts: BufferGeometry[] = []
  const exitFrameParts: BufferGeometry[] = []
  const panels: Mesh[] = []

  for (let lz = 0; lz < CHUNK_CELLS; lz += 1) {
    for (let lx = 0; lx < CHUNK_CELLS; lx += 1) {
      const kind = cellKind(plan, lx, lz)
      const x = originX + (lx + 0.5) * CELL_SIZE
      const z = originZ + (lz + 0.5) * CELL_SIZE
      switch (kind) {
        case 'wall':
          wallParts.push(
            transformedBox(CELL_SIZE, CEILING_HEIGHT, CELL_SIZE, x, CEILING_HEIGHT / 2, z),
          )
          break
        case 'column':
          columnParts.push(
            transformedBox(
              CELL_SIZE * 0.42,
              CEILING_HEIGHT,
              CELL_SIZE * 0.42,
              x,
              CEILING_HEIGHT / 2,
              z,
            ),
          )
          break
        case 'door': {
          const north = lz > 0 && isWalkable(cellKind(plan, lx, lz - 1))
          const south = lz < CHUNK_CELLS - 1 && isWalkable(cellKind(plan, lx, lz + 1))
          const alongZ = north || south
          if (alongZ) {
            doorParts.push(
              transformedBox(0.14, 2.2, 0.18, x - CELL_SIZE * 0.38, 1.1, z),
            )
            doorParts.push(
              transformedBox(0.14, 2.2, 0.18, x + CELL_SIZE * 0.38, 1.1, z),
            )
            doorParts.push(
              transformedBox(CELL_SIZE * 0.82, 0.14, 0.18, x, 2.22, z),
            )
          } else {
            doorParts.push(
              transformedBox(0.18, 2.2, 0.14, x, 1.1, z - CELL_SIZE * 0.38),
            )
            doorParts.push(
              transformedBox(0.18, 2.2, 0.14, x, 1.1, z + CELL_SIZE * 0.38),
            )
            doorParts.push(
              transformedBox(0.18, 0.14, CELL_SIZE * 0.82, x, 2.22, z),
            )
          }
          break
        }
        case 'alcove':
          wallParts.push(
            transformedBox(CELL_SIZE, CEILING_HEIGHT, 0.18, x, CEILING_HEIGHT / 2, z - CELL_SIZE * 0.4),
          )
          break
        case 'exit': {
          const yaw =
            plan.interactables.find(
              (item) => item.kind === 'exit' && item.x === x && item.z === z,
            )?.yaw ?? 0
          const sideways = Math.abs(Math.cos(yaw)) < 0.5
          if (sideways) {
            exitParts.push(transformedBox(0.1, 2.16, 0.96, x, 1.08, z))
            exitFrameParts.push(transformedBox(0.16, 0.12, 1.22, x, 2.24, z))
            exitFrameParts.push(transformedBox(0.16, 2.22, 0.1, x, 1.11, z - 0.56))
            exitFrameParts.push(transformedBox(0.16, 2.22, 0.1, x, 1.11, z + 0.56))
            exitFrameParts.push(transformedBox(0.12, 0.08, 0.08, x + 0.1, 1.05, z + 0.32))
          } else {
            exitParts.push(transformedBox(0.96, 2.16, 0.1, x, 1.08, z))
            exitFrameParts.push(transformedBox(1.22, 0.12, 0.16, x, 2.24, z))
            exitFrameParts.push(transformedBox(0.1, 2.22, 0.16, x - 0.56, 1.11, z))
            exitFrameParts.push(transformedBox(0.1, 2.22, 0.16, x + 0.56, 1.11, z))
            exitFrameParts.push(transformedBox(0.08, 0.08, 0.12, x + 0.32, 1.05, z + 0.1))
          }
          break
        }
        case 'breaker':
          metalParts.push(transformedBox(0.55, 0.7, 0.16, x, 1.35, z))
          break
        case 'switch':
          metalParts.push(transformedBox(0.18, 0.28, 0.08, x, 1.4, z))
          break
        case 'floor':
          break
        default: {
          const exhaustive: never = kind
          throw new Error(String(exhaustive))
        }
      }
    }
  }

  addMerged(group, wallParts, materials.wall)
  addMerged(group, columnParts, materials.column)
  addMerged(group, doorParts, materials.door)
  addMerged(group, metalParts, materials.metal)
  addMerged(group, exitParts, materials.exit)
  addMerged(group, exitFrameParts, materials.metal)

  for (const light of plan.lights) {
    const panel = new Mesh(new BoxGeometry(1.35, 0.06, 0.42), materials.panel.clone())
    panel.position.set(light.x, CEILING_HEIGHT - 0.05, light.z)
    panel.userData.lightId = light.id
    group.add(panel)
    panels.push(panel)
  }

  return {
    key: `${plan.coord.cx}:${plan.coord.cz}`,
    plan,
    group,
    panels,
  }
}

export function disposeChunkView(view: ChunkView): void {
  view.group.traverse((obj) => {
    if (obj instanceof Mesh) {
      obj.geometry.dispose()
      if (view.panels.includes(obj) && !Array.isArray(obj.material)) {
        obj.material.dispose()
      }
    }
  })
  view.group.removeFromParent()
}
