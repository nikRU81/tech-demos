import { MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'

type Finish = {
  metalness: number
  roughness: number
  bumpScale: number
  hasBump: boolean
  channels: boolean
  flipY: boolean
}
declare global {
  interface Window {
    tvPaint?: Record<string, Finish>
  }
}

export function preparedMap(name: string, data = false) {
  if (typeof window === 'undefined' || !window.tvPaint) return
  const map = new TextureLoader().load('/paint/' + name + '.png')
  if (!data) map.colorSpace = SRGBColorSpace
  if (name === 'clouds') {
    map.flipY = false
    map.wrapS = map.wrapT = RepeatWrapping
  } else map.anisotropy = 2
  return map
}

export function preparedFinish(name: string) {
  if (typeof window === 'undefined') return
  const options = window.tvPaint?.[name]
  if (!options) return
  const { metalness, roughness, bumpScale, hasBump, channels } = options
  const map = preparedMap(name)
  const mask = channels ? preparedMap(name + '-material', true) : null
  if (map) map.flipY = options.flipY
  if (mask) mask.flipY = options.flipY
  return new MeshStandardMaterial({
    map,
    metalness,
    roughness,
    roughnessMap: mask,
    metalnessMap: mask,
    bumpScale,
    bumpMap: hasBump ? mask : null,
  })
}
