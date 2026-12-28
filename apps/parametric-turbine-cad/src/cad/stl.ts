import { triangleCount } from './mesh'
import type { AssemblyModel, SolidInstance } from './types'

type Tri = {
  nx: number
  ny: number
  nz: number
  ax: number
  ay: number
  az: number
  bx: number
  by: number
  bz: number
  cx: number
  cy: number
  cz: number
}

function applyInstance(
  x: number,
  y: number,
  z: number,
  matrix: Float32Array | null,
  offset: number,
): [number, number, number] {
  if (!matrix) return [x, y, z]
  const m = offset
  return [
    matrix[m]! * x + matrix[m + 4]! * y + matrix[m + 8]! * z + matrix[m + 12]!,
    matrix[m + 1]! * x + matrix[m + 5]! * y + matrix[m + 9]! * z + matrix[m + 13]!,
    matrix[m + 2]! * x + matrix[m + 6]! * y + matrix[m + 10]! * z + matrix[m + 14]!,
  ]
}

function collectTriangles(solid: SolidInstance): Tri[] {
  const copies = solid.instances ? solid.instances.length / 16 : 1
  const tris: Tri[] = []
  const { positions, indices } = solid.mesh
  for (let copy = 0; copy < copies; copy += 1) {
    const offset = copy * 16
    for (let i = 0; i < indices.length; i += 3) {
      const ia = indices[i]! * 3
      const ib = indices[i + 1]! * 3
      const ic = indices[i + 2]! * 3
      const a = applyInstance(positions[ia]!, positions[ia + 1]!, positions[ia + 2]!, solid.instances, offset)
      const b = applyInstance(positions[ib]!, positions[ib + 1]!, positions[ib + 2]!, solid.instances, offset)
      const c = applyInstance(positions[ic]!, positions[ic + 1]!, positions[ic + 2]!, solid.instances, offset)
      const ux = b[0] - a[0]
      const uy = b[1] - a[1]
      const uz = b[2] - a[2]
      const vx = c[0] - a[0]
      const vy = c[1] - a[1]
      const vz = c[2] - a[2]
      let nx = uy * vz - uz * vy
      let ny = uz * vx - ux * vz
      let nz = ux * vy - uy * vx
      const len = Math.hypot(nx, ny, nz) || 1
      nx /= len
      ny /= len
      nz /= len
      tris.push({
        nx,
        ny,
        nz,
        ax: a[0],
        ay: a[1],
        az: a[2],
        bx: b[0],
        by: b[1],
        bz: b[2],
        cx: c[0],
        cy: c[1],
        cz: c[2],
      })
    }
  }
  return tris
}

export function assemblyTriangleCount(model: AssemblyModel): number {
  return model.solids.reduce((sum, solid) => {
    const copies = solid.instances ? solid.instances.length / 16 : 1
    return sum + triangleCount(solid.mesh) * copies
  }, 0)
}

export function exportAsciiStl(model: AssemblyModel, name = 'GTU42_Altair'): string {
  const lines = [`solid ${name}`]
  for (const solid of model.solids) {
    for (const tri of collectTriangles(solid)) {
      lines.push(`  facet normal ${tri.nx} ${tri.ny} ${tri.nz}`)
      lines.push('    outer loop')
      lines.push(`      vertex ${tri.ax} ${tri.ay} ${tri.az}`)
      lines.push(`      vertex ${tri.bx} ${tri.by} ${tri.bz}`)
      lines.push(`      vertex ${tri.cx} ${tri.cy} ${tri.cz}`)
      lines.push('    endloop')
      lines.push('  endfacet')
    }
  }
  lines.push(`endsolid ${name}`)
  return lines.join('\n')
}

export function exportBinaryStl(model: AssemblyModel): ArrayBuffer {
  const triangles = model.solids.flatMap(collectTriangles)
  const buffer = new ArrayBuffer(84 + triangles.length * 50)
  const view = new DataView(buffer)
  const header = 'GTU-42 Altair parametric assembly'
  for (let i = 0; i < 80; i += 1) {
    view.setUint8(i, i < header.length ? header.charCodeAt(i) : 0)
  }
  view.setUint32(80, triangles.length, true)
  let offset = 84
  for (const tri of triangles) {
    const values = [
      tri.nx, tri.ny, tri.nz,
      tri.ax, tri.ay, tri.az,
      tri.bx, tri.by, tri.bz,
      tri.cx, tri.cy, tri.cz,
    ]
    for (const value of values) {
      view.setFloat32(offset, value, true)
      offset += 4
    }
    view.setUint16(offset, 0, true)
    offset += 2
  }
  return buffer
}
