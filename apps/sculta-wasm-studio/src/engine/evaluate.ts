import type { ScultaInvariants, ScultaObservation, ScultaSession } from 'sculta-3d'
import type { EvalResult, MeshReport } from '../domain/types.ts'
import {
  contractsFromFailure,
  contractsFromSuccess,
  parseAssertFailure,
  stripAsserts,
} from './contracts.ts'
import { getEngine } from './runtime.ts'

let chain: Promise<unknown> = Promise.resolve()

export function evaluateScript(code: string, wasmUrl?: string): Promise<EvalResult> {
  const run = chain.then(() => evaluateNow(code, wasmUrl))
  chain = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

async function evaluateNow(code: string, wasmUrl?: string): Promise<EvalResult> {
  const engine = await getEngine(wasmUrl)
  const session = engine.createSession()
  const t0 = performance.now()
  try {
    session.tx('reset')
    try {
      const observation = session.eval(code, { strict: true, unit: 'mm' })
      return successResult(session, observation, code, performance.now() - t0)
    } catch (error) {
      const diagnostic = error instanceof Error ? error.message : String(error)
      if (!parseAssertFailure(diagnostic)) {
        return { kind: 'error', diagnostic, elapsedMs: performance.now() - t0 }
      }
      session.tx('reset')
      const geometry = session.eval(stripAsserts(code), { strict: true, unit: 'mm' })
      const exported = exportMeshes(session, geometry)
      return {
        kind: 'contract',
        ...exported,
        elapsedMs: performance.now() - t0,
        mesh: meshReport(geometry),
        contracts: contractsFromFailure(code, diagnostic),
        observation: geometry.text,
        diagnostic,
      }
    }
  } catch (error) {
    return {
      kind: 'error',
      diagnostic: error instanceof Error ? error.message : String(error),
      elapsedMs: performance.now() - t0,
    }
  } finally {
    session.free()
  }
}

function successResult(
  session: ScultaSession,
  observation: ScultaObservation,
  code: string,
  elapsedMs: number,
): EvalResult {
  const exported = exportMeshes(session, observation)
  return {
    kind: 'ok',
    ...exported,
    elapsedMs,
    mesh: meshReport(observation),
    contracts: contractsFromSuccess(code, observation.text),
    observation: observation.text,
  }
}

function exportMeshes(session: ScultaSession, observation: ScultaObservation): { glb: Uint8Array; stl: Uint8Array } {
  const multi = Object.keys(observation.parts).length > 1
  return {
    glb: multi ? session.exportSceneBytes('glb') : session.exportBytes('glb'),
    stl: multi ? session.exportSceneBytes('stl') : session.exportBytes('stl'),
  }
}

function meshReport(observation: ScultaObservation): MeshReport {
  const parts = Object.values(observation.parts)
  const triangles = parts.reduce((sum, part) => sum + part.tris, 0)
  const vertices = parts.reduce((sum, part) => sum + part.verts, 0)
  return {
    watertight: parts.every((part) => part.watertight && part.non_manifold_edges === 0 && part.boundary_edges === 0),
    triangles,
    vertices,
    sizeMm: unionSize(parts),
    parts: parts.length,
  }
}

function unionSize(parts: ScultaInvariants[]): [number, number, number] {
  if (parts.length === 0) return [0, 0, 0]
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (const part of parts) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], part.bbox_min[axis])
      max[axis] = Math.max(max[axis], part.bbox_max[axis])
    }
  }
  return [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
}

export function glbMagic(bytes: Uint8Array): string {
  return String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0)
}

export function stlLooksValid(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 84) return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const triangles = view.getUint32(80, true)
  return bytes.byteLength === 84 + triangles * 50
}
