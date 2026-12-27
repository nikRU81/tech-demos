import {
  MeshStandardMaterial,
  type Material,
} from 'three'
import type { TexturePack } from './textures'

export type SceneMaterials = {
  wall: MeshStandardMaterial
  floor: MeshStandardMaterial
  ceiling: MeshStandardMaterial
  column: MeshStandardMaterial
  metal: MeshStandardMaterial
  door: MeshStandardMaterial
  exit: MeshStandardMaterial
  panel: MeshStandardMaterial
}

export function buildMaterials(pack: TexturePack, night: boolean): SceneMaterials {
  const wall = new MeshStandardMaterial({
    map: pack.wall,
    roughness: 0.86,
    metalness: 0.04,
  })
  const floor = new MeshStandardMaterial({
    map: pack.floor,
    roughness: night ? 0.7 : 0.92,
    metalness: night ? 0.08 : 0.02,
  })
  const ceiling = new MeshStandardMaterial({
    map: pack.ceiling,
    roughness: 0.9,
    metalness: 0.02,
  })
  const column = new MeshStandardMaterial({
    map: pack.wall,
    roughness: 0.8,
    metalness: 0.06,
  })
  const metal = new MeshStandardMaterial({
    map: pack.metal,
    roughness: 0.38,
    metalness: 0.72,
  })
  const door = new MeshStandardMaterial({
    map: pack.door,
    roughness: 0.55,
    metalness: 0.28,
  })
  const exit = new MeshStandardMaterial({
    map: pack.door,
    roughness: 0.4,
    metalness: 0.2,
    emissive: 0xc9a227,
    emissiveIntensity: 0.85,
  })
  const panel = new MeshStandardMaterial({
    color: 0xfff4cc,
    emissive: 0xfff1c0,
    emissiveIntensity: 1.2,
    roughness: 0.35,
    metalness: 0.05,
  })
  return { wall, floor, ceiling, column, metal, door, exit, panel }
}

export function disposeMaterials(materials: SceneMaterials): void {
  const list: Material[] = [
    materials.wall,
    materials.floor,
    materials.ceiling,
    materials.column,
    materials.metal,
    materials.door,
    materials.exit,
    materials.panel,
  ]
  for (const material of list) {
    material.dispose()
  }
}
