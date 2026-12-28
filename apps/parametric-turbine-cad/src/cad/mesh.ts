import type { MeshData } from './types'

export function mesh(positions: number[], indices: number[]): MeshData {
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
  }
}

export function triangleCount(data: MeshData): number {
  return data.indices.length / 3
}

export function meshVolumeM3(data: MeshData): number {
  const { positions, indices } = data
  let volume = 0
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]! * 3
    const ib = indices[i + 1]! * 3
    const ic = indices[i + 2]! * 3
    const ax = positions[ia]!
    const ay = positions[ia + 1]!
    const az = positions[ia + 2]!
    const bx = positions[ib]!
    const by = positions[ib + 1]!
    const bz = positions[ib + 2]!
    const cx = positions[ic]!
    const cy = positions[ic + 1]!
    const cz = positions[ic + 2]!
    volume +=
      ax * (by * cz - bz * cy) +
      ay * (bz * cx - bx * cz) +
      az * (bx * cy - by * cx)
  }
  return Math.abs(volume) / 6
}

export function translateMesh(data: MeshData, x: number, y: number, z: number): MeshData {
  const positions = new Float32Array(data.positions)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = positions[i]! + x
    positions[i + 1] = positions[i + 1]! + y
    positions[i + 2] = positions[i + 2]! + z
  }
  return { positions, indices: data.indices }
}

export function rotateMeshX(data: MeshData, angle: number): MeshData {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const positions = new Float32Array(data.positions)
  for (let i = 0; i < positions.length; i += 3) {
    const y = positions[i + 1]!
    const z = positions[i + 2]!
    positions[i + 1] = y * c - z * s
    positions[i + 2] = y * s + z * c
  }
  return { positions, indices: data.indices }
}

function pushVertex(positions: number[], x: number, y: number, z: number): number {
  const index = positions.length / 3
  positions.push(x, y, z)
  return index
}

export function cylinderX(
  radius: number,
  length: number,
  segments: number,
  innerRadius = 0,
): MeshData {
  const positions: number[] = []
  const indices: number[] = []
  const half = length / 2
  const rings = innerRadius > 0 ? 2 : 1

  for (let ring = 0; ring < rings; ring += 1) {
    const r = ring === 0 ? radius : innerRadius
    for (let i = 0; i <= segments; i += 1) {
      const a = (i / segments) * Math.PI * 2
      const y = Math.cos(a) * r
      const z = Math.sin(a) * r
      pushVertex(positions, -half, y, z)
      pushVertex(positions, half, y, z)
    }
  }

  const stride = (segments + 1) * 2
  for (let ring = 0; ring < rings; ring += 1) {
    const base = ring * stride
    for (let i = 0; i < segments; i += 1) {
      const a = base + i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      if (ring === 0) {
        indices.push(a, c, b, b, c, d)
      } else {
        indices.push(a, b, c, b, d, c)
      }
    }
  }

  if (innerRadius <= 0) {
    const left = pushVertex(positions, -half, 0, 0)
    const right = pushVertex(positions, half, 0, 0)
    for (let i = 0; i < segments; i += 1) {
      const a = i * 2
      const b = (i + 1) * 2
      indices.push(left, b, a)
      indices.push(right, a + 1, b + 1)
    }
  } else {
    for (let i = 0; i < segments; i += 1) {
      const o0 = i * 2
      const o1 = (i + 1) * 2
      const i0 = stride + i * 2
      const i1 = stride + (i + 1) * 2
      indices.push(o0, i0, o1, o1, i0, i1)
      indices.push(o0 + 1, o1 + 1, i0 + 1, o1 + 1, i1 + 1, i0 + 1)
    }
  }

  return mesh(positions, indices)
}

export function coneX(
  radiusNeg: number,
  radiusPos: number,
  length: number,
  segments: number,
): MeshData {
  const positions: number[] = []
  const indices: number[] = []
  const half = length / 2
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    pushVertex(positions, -half, c * radiusNeg, s * radiusNeg)
    pushVertex(positions, half, c * radiusPos, s * radiusPos)
  }
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  const left = pushVertex(positions, -half, 0, 0)
  const right = pushVertex(positions, half, 0, 0)
  for (let i = 0; i < segments; i += 1) {
    indices.push(left, (i + 1) * 2, i * 2)
    indices.push(right, i * 2 + 1, (i + 1) * 2 + 1)
  }
  return mesh(positions, indices)
}

export function revolveProfile(
  profile: Array<[number, number]>,
  segments: number,
  arc = Math.PI * 2,
  arcOffset = 0,
): MeshData {
  const positions: number[] = []
  const indices: number[] = []
  const closed = Math.abs(arc - Math.PI * 2) < 1e-6
  const steps = closed ? segments : segments
  const last = closed ? segments : segments

  for (let i = 0; i <= last; i += 1) {
    const a = arcOffset + (i / steps) * arc
    const c = Math.cos(a)
    const s = Math.sin(a)
    for (const [x, r] of profile) {
      pushVertex(positions, x, c * r, s * r)
    }
  }

  const cols = profile.length
  for (let i = 0; i < last; i += 1) {
    for (let j = 0; j < cols - 1; j += 1) {
      const a = i * cols + j
      const b = a + 1
      const c = (i + 1) * cols + j
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  if (!closed) {
    const start = 0
    const end = last * cols
    for (let j = 0; j < cols - 1; j += 1) {
      indices.push(start + j, start + j + 1, end + j)
      indices.push(start + j + 1, end + j + 1, end + j)
    }
  }

  return mesh(positions, indices)
}

export function makeBlade(
  span: number,
  chord: number,
  thickness: number,
  twistRad: number,
): MeshData {
  const stations = 7
  const samples = 10
  const positions: number[] = []
  const indices: number[] = []

  const section: Array<[number, number]> = []
  for (let i = 0; i < samples; i += 1) {
    const t = i / samples
    const x = (t - 0.5) * chord
    const camber = Math.sin(t * Math.PI) * thickness * 0.35
    const halfT = Math.sin(t * Math.PI) * thickness * 0.5 + thickness * 0.08
    section.push([x, camber + halfT])
  }
  for (let i = samples - 1; i >= 0; i -= 1) {
    const t = i / samples
    const x = (t - 0.5) * chord
    const camber = Math.sin(t * Math.PI) * thickness * 0.35
    const halfT = Math.sin(t * Math.PI) * thickness * 0.5 + thickness * 0.08
    section.push([x, camber - halfT])
  }

  const ring = section.length
  for (let s = 0; s <= stations; s += 1) {
    const u = s / stations
    const y = u * span
    const twist = twistRad * u
    const scale = 1 - u * 0.18
    const ct = Math.cos(twist)
    const st = Math.sin(twist)
    for (const [cx, cz] of section) {
      const x = cx * scale
      const z = cz * scale
      pushVertex(positions, x * ct - z * st, y, x * st + z * ct)
    }
  }

  for (let s = 0; s < stations; s += 1) {
    for (let i = 0; i < ring; i += 1) {
      const a = s * ring + i
      const b = s * ring + ((i + 1) % ring)
      const c = (s + 1) * ring + i
      const d = (s + 1) * ring + ((i + 1) % ring)
      indices.push(a, c, b, b, c, d)
    }
  }

  const rootCenter = pushVertex(positions, 0, 0, 0)
  const tipCenter = pushVertex(positions, 0, span, 0)
  for (let i = 0; i < ring; i += 1) {
    const next = (i + 1) % ring
    indices.push(rootCenter, next, i)
    const tip = stations * ring
    indices.push(tipCenter, tip + i, tip + next)
  }

  return mesh(positions, indices)
}

export function boltCylinder(radius: number, length: number): MeshData {
  return cylinderX(radius, length, 8)
}

export function halfTubeX(
  outerRadius: number,
  innerRadius: number,
  length: number,
  segments: number,
  arcOffset: number,
): MeshData {
  const positions: number[] = []
  const indices: number[] = []
  const half = length / 2
  const rings = [
    { r: outerRadius, inward: false },
    { r: innerRadius, inward: true },
  ]

  for (const ring of rings) {
    for (let i = 0; i <= segments; i += 1) {
      const a = arcOffset + (i / segments) * Math.PI
      const y = Math.cos(a) * ring.r
      const z = Math.sin(a) * ring.r
      pushVertex(positions, -half, y, z)
      pushVertex(positions, half, y, z)
    }
  }

  const stride = (segments + 1) * 2
  for (let ring = 0; ring < 2; ring += 1) {
    const base = ring * stride
    const inward = rings[ring]!.inward
    for (let i = 0; i < segments; i += 1) {
      const a = base + i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      if (!inward) indices.push(a, c, b, b, c, d)
      else indices.push(a, b, c, b, d, c)
    }
  }

  for (let i = 0; i < segments; i += 1) {
    const o0 = i * 2
    const o1 = (i + 1) * 2
    const i0 = stride + i * 2
    const i1 = stride + (i + 1) * 2
    indices.push(o0, i0, o1, o1, i0, i1)
    indices.push(o0 + 1, o1 + 1, i0 + 1, o1 + 1, i1 + 1, i0 + 1)
  }

  const startOuter0 = 0
  const startOuter1 = 1
  const startInner0 = stride
  const startInner1 = stride + 1
  indices.push(startOuter0, startOuter1, startInner0, startOuter1, startInner1, startInner0)
  const end = segments * 2
  indices.push(end, stride + end, end + 1, end + 1, stride + end, stride + end + 1)

  return mesh(positions, indices)
}

export function instanceMatrices(
  count: number,
  radius: number,
  x: number,
  twist = 0,
): Float32Array {
  const data = new Float32Array(count * 16)
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + twist
    const c = Math.cos(a)
    const s = Math.sin(a)
    const o = i * 16
    data[o] = 1
    data[o + 1] = 0
    data[o + 2] = 0
    data[o + 3] = 0
    data[o + 4] = 0
    data[o + 5] = c
    data[o + 6] = s
    data[o + 7] = 0
    data[o + 8] = 0
    data[o + 9] = -s
    data[o + 10] = c
    data[o + 11] = 0
    data[o + 12] = x
    data[o + 13] = c * radius
    data[o + 14] = s * radius
    data[o + 15] = 1
  }
  return data
}
