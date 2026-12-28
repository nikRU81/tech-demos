import { loadSculta, type ScultaEngine } from 'sculta-3d'

let enginePromise: Promise<ScultaEngine> | null = null

export async function getEngine(wasmUrl?: string): Promise<ScultaEngine> {
  if (!enginePromise) {
    enginePromise = wasmUrl ? loadSculta(wasmUrl) : loadSculta()
  }
  return enginePromise
}

export function resetEngineCache(): void {
  enginePromise = null
}
