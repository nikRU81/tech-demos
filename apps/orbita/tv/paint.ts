import { DataTexture, type MeshStandardMaterial, type Texture } from 'three'
import { plating, wingCoating } from '@/kit/finish'
import { terrain } from '../src/scene/starship/texascoast'
import { deckMap } from '../src/scene/surface'
import { noiseTexture } from '../src/scene/planet'

export function paint() {
  const files: Record<string, string> = {}
  const finishes: Record<string, object> = {}
  function png(name: string, map: Texture) {
    let source: HTMLCanvasElement
    if (map instanceof DataTexture) {
      const { width, height, data } = map.image
      if (!data) throw new Error('Empty data texture ' + name)
      source = document.createElement('canvas')
      source.width = width
      source.height = height
      const ctx = source.getContext('2d')!
      ctx.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0)
    } else if (map.image instanceof HTMLCanvasElement) source = map.image
    else throw new Error('Expected canvas texture ' + name)
    files[name] = source.toDataURL('image/png').split(',')[1]
  }
  function finish(name: string, mat: MeshStandardMaterial) {
    png(name, mat.map!)
    if (mat.roughnessMap) png(name + '-material', mat.roughnessMap)
    finishes[name] = {
      metalness: mat.metalness,
      roughness: mat.roughness,
      bumpScale: mat.bumpScale,
      hasBump: !!mat.bumpMap,
      channels: !!mat.roughnessMap,
      flipY: mat.map!.flipY,
    }
  }
  const seed = 1841
  finish('upper', plating(seed + 849, true))
  finish('lower', plating(seed, false))
  finish('wing', wingCoating(seed))
  png('coast', terrain(seed).material.map!)
  png('deck', deckMap())
  png('clouds', noiseTexture())
  return { files, finishes }
}
