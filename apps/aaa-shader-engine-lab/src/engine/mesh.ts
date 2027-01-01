import { add, cross, norm, sub } from './math'
import type { MeshData, Vec3 } from './types'

type Tri = {
  p: [Vec3, Vec3, Vec3]
  n?: [Vec3, Vec3, Vec3]
  uv?: [[number, number], [number, number], [number, number]]
}

export function emptyMesh(): MeshData {
  return {
    positions: new Float32Array(),
    normals: new Float32Array(),
    uvs: new Float32Array(),
    barycentrics: new Float32Array(),
    tangents: new Float32Array(),
    indices: new Uint32Array(),
  }
}

export function meshFromTriangles(tris: Tri[]): MeshData {
  const count = tris.length * 3
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const uvs = new Float32Array(count * 2)
  const barycentrics = new Float32Array(count * 3)
  const tangents = new Float32Array(count * 3)
  const indices = new Uint32Array(count)
  const bary: Array<[number, number, number]> = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]
  tris.forEach((tri, ti) => {
    const faceN = norm(cross(sub(tri.p[1], tri.p[0]), sub(tri.p[2], tri.p[0])))
    const tangent = tangentFrom(tri)
    for (let k = 0; k < 3; k++) {
      const i = ti * 3 + k
      const p = tri.p[k]
      const n = tri.n?.[k] ?? faceN
      const uv = tri.uv?.[k] ?? [0, 0]
      positions.set(p, i * 3)
      normals.set(n, i * 3)
      uvs.set(uv, i * 2)
      barycentrics.set(bary[k], i * 3)
      tangents.set(tangent, i * 3)
      indices[i] = i
    }
  })
  return { positions, normals, uvs, barycentrics, tangents, indices }
}

function tangentFrom(tri: Tri): Vec3 {
  const e1 = sub(tri.p[1], tri.p[0])
  const e2 = sub(tri.p[2], tri.p[0])
  const uv1 = tri.uv?.[1] ?? [1, 0]
  const uv0 = tri.uv?.[0] ?? [0, 0]
  const uv2 = tri.uv?.[2] ?? [0, 1]
  const du1 = uv1[0] - uv0[0]
  const dv1 = uv1[1] - uv0[1]
  const du2 = uv2[0] - uv0[0]
  const dv2 = uv2[1] - uv0[1]
  const det = du1 * dv2 - du2 * dv1
  if (Math.abs(det) < 1e-8) return norm(e1)
  const f = 1 / det
  return norm([
    f * (dv2 * e1[0] - dv1 * e2[0]),
    f * (dv2 * e1[1] - dv1 * e2[1]),
    f * (dv2 * e1[2] - dv1 * e2[2]),
  ])
}

export function mergeMeshes(meshes: MeshData[]): MeshData {
  const tris: Tri[] = []
  for (const mesh of meshes) {
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const ids = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]]
      tris.push({
        p: ids.map((id) => [
          mesh.positions[id * 3],
          mesh.positions[id * 3 + 1],
          mesh.positions[id * 3 + 2],
        ]) as [Vec3, Vec3, Vec3],
        n: ids.map((id) => [
          mesh.normals[id * 3],
          mesh.normals[id * 3 + 1],
          mesh.normals[id * 3 + 2],
        ]) as [Vec3, Vec3, Vec3],
        uv: ids.map((id) => [mesh.uvs[id * 2], mesh.uvs[id * 2 + 1]]) as [
          [number, number],
          [number, number],
          [number, number],
        ],
      })
    }
  }
  return meshFromTriangles(tris)
}

export function boxMesh(sx: number, sy: number, sz: number): MeshData {
  const hx = sx / 2
  const hy = sy / 2
  const hz = sz / 2
  const faces: Array<{ n: Vec3; v: Vec3[] }> = [
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
  ]
  const tris: Tri[] = []
  for (const face of faces) {
    tris.push({
      p: [face.v[0], face.v[1], face.v[2]],
      n: [face.n, face.n, face.n],
      uv: [[0, 0], [1, 0], [1, 1]],
    })
    tris.push({
      p: [face.v[0], face.v[2], face.v[3]],
      n: [face.n, face.n, face.n],
      uv: [[0, 0], [1, 1], [0, 1]],
    })
  }
  return meshFromTriangles(tris)
}

export function planeMesh(sx: number, sz: number): MeshData {
  const hx = sx / 2
  const hz = sz / 2
  return meshFromTriangles([
    {
      p: [[-hx, 0, hz], [hx, 0, hz], [hx, 0, -hz]],
      n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
      uv: [[0, 1], [1, 1], [1, 0]],
    },
    {
      p: [[-hx, 0, hz], [hx, 0, -hz], [-hx, 0, -hz]],
      n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
      uv: [[0, 1], [1, 0], [0, 0]],
    },
  ])
}

export function cylinderMesh(
  radius: number,
  height: number,
  segments: number,
  cap = true,
): MeshData {
  const tris: Tri[] = []
  const hy = height / 2
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2
    const a1 = ((i + 1) / segments) * Math.PI * 2
    const c0 = Math.cos(a0)
    const s0 = Math.sin(a0)
    const c1 = Math.cos(a1)
    const s1 = Math.sin(a1)
    const p00: Vec3 = [c0 * radius, -hy, s0 * radius]
    const p10: Vec3 = [c1 * radius, -hy, s1 * radius]
    const p01: Vec3 = [c0 * radius, hy, s0 * radius]
    const p11: Vec3 = [c1 * radius, hy, s1 * radius]
    const n0: Vec3 = [c0, 0, s0]
    const n1: Vec3 = [c1, 0, s1]
    tris.push({ p: [p00, p10, p11], n: [n0, n1, n1], uv: [[i / segments, 0], [(i + 1) / segments, 0], [(i + 1) / segments, 1]] })
    tris.push({ p: [p00, p11, p01], n: [n0, n1, n0], uv: [[i / segments, 0], [(i + 1) / segments, 1], [i / segments, 1]] })
    if (cap) {
      tris.push({
        p: [[0, hy, 0], p01, p11],
        n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
      })
      tris.push({
        p: [[0, -hy, 0], p10, p00],
        n: [[0, -1, 0], [0, -1, 0], [0, -1, 0]],
      })
    }
  }
  return meshFromTriangles(tris)
}

export function coneMesh(radius: number, height: number, segments: number): MeshData {
  const tris: Tri[] = []
  const hy = height / 2
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2
    const a1 = ((i + 1) / segments) * Math.PI * 2
    const p0: Vec3 = [Math.cos(a0) * radius, -hy, Math.sin(a0) * radius]
    const p1: Vec3 = [Math.cos(a1) * radius, -hy, Math.sin(a1) * radius]
    const tip: Vec3 = [0, hy, 0]
    const n = norm(cross(sub(p1, p0), sub(tip, p0)))
    tris.push({ p: [p0, p1, tip], n: [n, n, n] })
    tris.push({
      p: [[0, -hy, 0], p1, p0],
      n: [[0, -1, 0], [0, -1, 0], [0, -1, 0]],
    })
  }
  return meshFromTriangles(tris)
}

export function sphereMesh(radius: number, slices: number, stacks: number): MeshData {
  const tris: Tri[] = []
  for (let y = 0; y < stacks; y++) {
    const v0 = y / stacks
    const v1 = (y + 1) / stacks
    const t0 = v0 * Math.PI
    const t1 = v1 * Math.PI
    for (let x = 0; x < slices; x++) {
      const u0 = x / slices
      const u1 = (x + 1) / slices
      const p00 = spherePoint(radius, u0, t0)
      const p10 = spherePoint(radius, u1, t0)
      const p01 = spherePoint(radius, u0, t1)
      const p11 = spherePoint(radius, u1, t1)
      tris.push({
        p: [p00, p10, p11],
        n: [norm(p00), norm(p10), norm(p11)],
        uv: [[u0, v0], [u1, v0], [u1, v1]],
      })
      tris.push({
        p: [p00, p11, p01],
        n: [norm(p00), norm(p11), norm(p01)],
        uv: [[u0, v0], [u1, v1], [u0, v1]],
      })
    }
  }
  return meshFromTriangles(tris)
}

function spherePoint(radius: number, u: number, theta: number): Vec3 {
  const phi = u * Math.PI * 2
  return [
    radius * Math.sin(theta) * Math.cos(phi),
    radius * Math.cos(theta),
    radius * Math.sin(theta) * Math.sin(phi),
  ]
}

export function torusMesh(radius: number, tube: number, radial: number, tubular: number): MeshData {
  const tris: Tri[] = []
  for (let i = 0; i < radial; i++) {
    for (let j = 0; j < tubular; j++) {
      const pts = [
        torusPoint(radius, tube, i / radial, j / tubular),
        torusPoint(radius, tube, (i + 1) / radial, j / tubular),
        torusPoint(radius, tube, (i + 1) / radial, (j + 1) / tubular),
        torusPoint(radius, tube, i / radial, (j + 1) / tubular),
      ]
      tris.push({ p: [pts[0].p, pts[1].p, pts[2].p], n: [pts[0].n, pts[1].n, pts[2].n] })
      tris.push({ p: [pts[0].p, pts[2].p, pts[3].p], n: [pts[0].n, pts[2].n, pts[3].n] })
    }
  }
  return meshFromTriangles(tris)
}

function torusPoint(radius: number, tube: number, u: number, v: number): { p: Vec3; n: Vec3 } {
  const a = u * Math.PI * 2
  const b = v * Math.PI * 2
  const cx = Math.cos(a) * radius
  const cz = Math.sin(a) * radius
  const n: Vec3 = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]
  return {
    p: [cx + n[0] * tube, n[1] * tube, cz + n[2] * tube],
    n,
  }
}

export function discMesh(radius: number, segments: number, inner = 0): MeshData {
  const tris: Tri[] = []
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2
    const a1 = ((i + 1) / segments) * Math.PI * 2
    const o0: Vec3 = [Math.cos(a0) * radius, 0, Math.sin(a0) * radius]
    const o1: Vec3 = [Math.cos(a1) * radius, 0, Math.sin(a1) * radius]
    if (inner <= 0) {
      tris.push({
        p: [[0, 0, 0], o0, o1],
        n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
      })
    } else {
      const i0: Vec3 = [Math.cos(a0) * inner, 0, Math.sin(a0) * inner]
      const i1: Vec3 = [Math.cos(a1) * inner, 0, Math.sin(a1) * inner]
      tris.push({ p: [i0, o0, o1], n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]] })
      tris.push({ p: [i0, o1, i1], n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]] })
    }
  }
  return meshFromTriangles(tris)
}

export type GearSpec = {
  teeth: number
  module: number
  thickness: number
  bore: number
}

export function gearPitchRadius(spec: GearSpec): number {
  return (spec.module * spec.teeth) / 2
}

export function spokedGearMesh(spec: GearSpec, spokes: number): MeshData {
  const pitch = gearPitchRadius(spec)
  const root = Math.max(spec.bore + spec.module * 0.35, pitch - spec.module * 1.25)
  const rimInner = Math.max(spec.bore * 2.4, root * 0.7)
  const ring = gearMesh({ ...spec, bore: rimInner })
  const hubR = Math.max(spec.bore * 1.7, spec.module * 1.5)
  const hub = cylinderMesh(hubR, spec.thickness, 18)
  const spokeLen = Math.max(0.05, rimInner - hubR * 0.65)
  const spokeW = Math.max(spec.module * 0.9, 0.034)
  const parts: MeshData[] = [ring, hub]
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2
    const spoke = rotateYMesh(boxMesh(spokeLen, spec.thickness * 0.68, spokeW), a)
    const mid = hubR * 0.5 + spokeLen * 0.5
    parts.push(translateMesh(spoke, [Math.cos(a) * mid, 0, Math.sin(a) * mid]))
  }
  return mergeMeshes(parts)
}

export function gearMesh(spec: GearSpec): MeshData {
  const pitch = gearPitchRadius(spec)
  const outer = pitch + spec.module
  const root = Math.max(spec.bore + spec.module * 0.35, pitch - spec.module * 1.25)
  const hy = spec.thickness / 2
  const profile: Array<[number, number]> = []
  for (let i = 0; i < spec.teeth; i++) {
    const a0 = (i / spec.teeth) * Math.PI * 2
    const step = (Math.PI * 2) / spec.teeth
    const tip0 = a0 + step * 0.18
    const tip1 = a0 + step * 0.38
    const root1 = a0 + step * 0.62
    const next = a0 + step
    profile.push([Math.cos(a0) * root, Math.sin(a0) * root])
    profile.push([Math.cos(tip0) * outer, Math.sin(tip0) * outer])
    profile.push([Math.cos(tip1) * outer, Math.sin(tip1) * outer])
    profile.push([Math.cos(root1) * root, Math.sin(root1) * root])
    profile.push([Math.cos(next) * root, Math.sin(next) * root])
  }
  return extrudeProfile(profile, spec.bore, hy)
}

function extrudeProfile(profile: Array<[number, number]>, bore: number, hy: number): MeshData {
  const tris: Tri[] = []
  const n = profile.length
  for (let i = 0; i < n; i++) {
    const [x0, z0] = profile[i]
    const [x1, z1] = profile[(i + 1) % n]
    const p00: Vec3 = [x0, -hy, z0]
    const p10: Vec3 = [x1, -hy, z1]
    const p01: Vec3 = [x0, hy, z0]
    const p11: Vec3 = [x1, hy, z1]
    const edge = norm([z1 - z0, 0, x0 - x1])
    tris.push({ p: [p00, p10, p11], n: [edge, edge, edge] })
    tris.push({ p: [p00, p11, p01], n: [edge, edge, edge] })
    const r0 = Math.hypot(x0, z0) || 1
    const r1 = Math.hypot(x1, z1) || 1
    const b0: Vec3 = [(x0 / r0) * bore, 0, (z0 / r0) * bore]
    const b1: Vec3 = [(x1 / r1) * bore, 0, (z1 / r1) * bore]
    tris.push({
      p: [[b0[0], hy, b0[2]], [x0, hy, z0], [x1, hy, z1]],
      n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
    })
    tris.push({
      p: [[b0[0], hy, b0[2]], [x1, hy, z1], [b1[0], hy, b1[2]]],
      n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
    })
    tris.push({
      p: [[b0[0], -hy, b0[2]], [x1, -hy, z1], [x0, -hy, z0]],
      n: [[0, -1, 0], [0, -1, 0], [0, -1, 0]],
    })
    tris.push({
      p: [[b0[0], -hy, b0[2]], [b1[0], -hy, b1[2]], [x1, -hy, z1]],
      n: [[0, -1, 0], [0, -1, 0], [0, -1, 0]],
    })
    const bn0: Vec3 = [-x0 / r0, 0, -z0 / r0]
    const bn1: Vec3 = [-x1 / r1, 0, -z1 / r1]
    tris.push({
      p: [[b0[0], -hy, b0[2]], [b0[0], hy, b0[2]], [b1[0], hy, b1[2]]],
      n: [bn0, bn0, bn1],
    })
    tris.push({
      p: [[b0[0], -hy, b0[2]], [b1[0], hy, b1[2]], [b1[0], -hy, b1[2]]],
      n: [bn0, bn1, bn1],
    })
  }
  return meshFromTriangles(tris)
}

export function screwMesh(radius: number, height: number): MeshData {
  const head = cylinderMesh(radius * 1.7, height * 0.28, 12)
  const shaft = cylinderMesh(radius, height, 10)
  return mergeMeshes([
    translateMesh(head, [0, height * 0.5, 0]),
    translateMesh(shaft, [0, 0, 0]),
  ])
}

export function hexPrismMesh(radius: number, height: number): MeshData {
  const profile: Array<[number, number]> = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6
    profile.push([Math.cos(a) * radius, Math.sin(a) * radius])
  }
  return extrudeProfile(profile, 0.001, height / 2)
}

export function hairspringMesh(turns: number, inner: number, outer: number, tube: number, angle: number): MeshData {
  const samples = Math.max(48, Math.round(turns * 28))
  const tris: Tri[] = []
  const pts: Vec3[] = []
  for (let i = 0; i <= samples; i++) {
    const u = i / samples
    const a = angle + u * turns * Math.PI * 2
    const r = inner + (outer - inner) * u
    pts.push([Math.cos(a) * r, 0, Math.sin(a) * r])
  }
  for (let i = 0; i < samples; i++) {
    const p0 = pts[i]
    const p1 = pts[i + 1]
    const dir = norm(sub(p1, p0))
    const side = norm(cross(dir, [0, 1, 0]))
    const ring = (p: Vec3, s: number, v: number): Vec3 =>
      add(p, add([side[0] * s * tube, 0, side[2] * s * tube], [0, v * tube, 0]))
    const a = ring(p0, 1, 0)
    const b = ring(p0, 0, 1)
    const c = ring(p0, -1, 0)
    const d = ring(p0, 0, -1)
    const e = ring(p1, 1, 0)
    const f = ring(p1, 0, 1)
    const g = ring(p1, -1, 0)
    const h = ring(p1, 0, -1)
    const faces: Array<[Vec3, Vec3, Vec3, Vec3]> = [
      [a, e, f, b],
      [b, f, g, c],
      [c, g, h, d],
      [d, h, e, a],
    ]
    for (const face of faces) {
      const n = norm(cross(sub(face[1], face[0]), sub(face[2], face[0])))
      tris.push({ p: [face[0], face[1], face[2]], n: [n, n, n] })
      tris.push({ p: [face[0], face[2], face[3]], n: [n, n, n] })
    }
  }
  return meshFromTriangles(tris)
}

function rotateYMesh(mesh: MeshData, angle: number): MeshData {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const positions = new Float32Array(mesh.positions)
  const normals = new Float32Array(mesh.normals)
  const tangents = new Float32Array(mesh.tangents)
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]
    const z = positions[i + 2]
    positions[i] = x * c - z * s
    positions[i + 2] = x * s + z * c
    const nx = normals[i]
    const nz = normals[i + 2]
    normals[i] = nx * c - nz * s
    normals[i + 2] = nx * s + nz * c
    const tx = tangents[i]
    const tz = tangents[i + 2]
    tangents[i] = tx * c - tz * s
    tangents[i + 2] = tx * s + tz * c
  }
  return { ...mesh, positions, normals, tangents }
}

export function translateMesh(mesh: MeshData, offset: Vec3): MeshData {
  const positions = new Float32Array(mesh.positions)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] += offset[0]
    positions[i + 1] += offset[1]
    positions[i + 2] += offset[2]
  }
  return { ...mesh, positions }
}

export function triangleCount(mesh: MeshData): number {
  return mesh.indices.length / 3
}
