import { DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { clamp, randomStream } from './math'

export function steamTexture() {
  const size = 128
  const width = 3 * size
  const rgba = new Uint8ClampedArray(width * width * 4)
  const random = randomStream(127)
  for (let k = 0; k < 9; k++) {
    const x0 = (k % 3) * size,
      y0 = Math.floor(k / 3) * size
    const field = new Float32Array(size * size)
    for (let puff = 0; puff < 95; puff++) {
      const a = random() * Math.PI * 2
      const radius = puff === 0 ? 0 : Math.sqrt(random()) * 44
      const x = size / 2 + radius * Math.cos(a),
        y = size / 2 + radius * Math.sin(a)
      const r = puff === 0 ? 43 : (10 + 19 * random()) * (1 - radius / 130)
      for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(size, y + r); j++) {
        for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(size, x + r); i++) {
          const t = Math.max(0, 1 - ((i - x) ** 2 + (j - y) ** 2) / (r * r))
          field[j * size + i] += t * t
        }
      }
    }
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const idx = ((j + y0) * width + x0 + i) * 4
        const v = j * size + i
        const fade = clamp((62 - Math.hypot(i - 64, j - 64)) / 10, 0, 1)
        const density = 1 - Math.exp(-field[v] * 1.4)
        const light = (field[v] - (field[v + size + 1] ?? 0)) * 0.47
        rgba[idx] = 179 + light * 255 + j * 0.49 - 32 * density + random() * 9
        rgba[idx + 1] = density * 225
        rgba[idx + 2] = density * 135 - light * 155
        rgba[idx + 3] = density * fade * 255
      }
  }
  const tex = new DataTexture(new Uint8Array(rgba.buffer), width, width)
  tex.magFilter = LinearFilter
  tex.minFilter = LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}
