import {
  BoxGeometry,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three'
import { randomStream } from './math'

type Surface = 'ship' | 'booster' | 'flap'
function skin(seed: number, surface: Surface) {
  const rand = randomStream(seed)
  const flap = surface === 'flap'
  const w = flap ? 256 : 512,
    h = flap ? 384 : 1024
  const pixels = new Uint8ClampedArray(w * h * 4)
  const pbr = new Uint8Array(w * h * 4)
  const pattern = Float32Array.from({ length: 16384 }, rand)
  const rings = surface === 'ship' ? 52.1 / 1.83 : surface === 'booster' ? 66 / 1.83 : 7
  for (let j = 0; j < h; j++) {
    const y = j / h
    const ring = Math.floor(rings * y)
    const seam = rings * y - ring
    const brush = pattern[ring] * 17 + rand() * 9
    const shield = 90
    for (let i = 0; i < w; i++) {
      const k = (w * j + i) * 4
      const steel = flap ? i < w / 2 : surface === 'booster' || Math.abs((360 * i) / w - 180) < shield
      if (steel) {
        const u = i / w
        const roll = Math.cos(u * Math.PI * 34 + pattern[ring] * 6)
        const edge = seam < 0.024 ? -60 : seam < 0.051 ? 12 : 0
        const rib = flap && (i % 15 < 2 || j % 46 < 2) ? -46 : 0
        const grey = 176 + brush + roll * 7 + edge + rib + rand() * 7
        pixels[k] = grey - 4
        pixels[k + 1] = grey
        pixels[k + 2] = grey + 5
        pbr[k + 1] = 94 + 25 * pattern[ring] + 10 * roll
        pbr[k + 2] = 185
      } else {
        const row = Math.floor(j / 6)
        const col = (i + 4 * (row % 2)) % 8
        const grout = col === 0 || Math.abs(col - 4) + 2 * Math.abs((j % 6) - 3) > 8
        const tone = grout
          ? 14
          : 30 + 20 * pattern[(row * 97 + Math.floor((i + 4 * (row % 2)) / 8)) % pattern.length]
        pixels[k] = tone
        pixels[k + 1] = tone + 2
        pixels[k + 2] = tone + 6
        pbr[k + 1] = 216
        pbr[k + 2] = 18
      }
      pbr[k] = pbr[k + 3] = pixels[k + 3] = 255
    }
  }
  const texture = (data: Uint8Array) => {
    const tex = new DataTexture(data, w, h)
    tex.minFilter = LinearMipmapLinearFilter
    tex.magFilter = LinearFilter
    tex.generateMipmaps = tex.needsUpdate = true
    return tex
  }
  const map = texture(new Uint8Array(pixels.buffer))
  map.colorSpace = SRGBColorSpace
  const finish = texture(pbr)
  return new MeshStandardMaterial({
    map,
    roughnessMap: finish,
    metalnessMap: finish,
    roughness: 1,
    metalness: 1,
  })
}

export const plating = (seed: number, upper: boolean) => skin(seed, upper ? 'ship' : 'booster')
export const wingCoating = (seed: number) => skin(seed, 'flap')

export function platform(seed: number) {
  const tone = randomStream(seed)() * 0.075 + 0.41
  const mesh = new Mesh(
    new BoxGeometry(58, 1.45, 70),
    new MeshStandardMaterial({ color: 0x979ba1, roughness: 0.89, metalness: tone * 0.2 }),
  )
  mesh.position.set(0, -0.38, -4)
  return mesh
}
