import { build } from 'vite'
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const output = resolve('.local/tv-paint')
const kit = process.env.ORBITA_KIT || 'src/kit'
const bundle = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  resolve: { alias: { '@/kit': resolve(kit), '@': resolve('src') } },
  build: { write: false, lib: { entry: 'tv/paint.ts', name: 'textures', formats: ['iife'] } },
})
const browser = await chromium.launch({ channel: process.env.ORBITA_CHROME || 'chrome' })
try {
  const page = await browser.newPage({ offline: true })
  await page.addScriptTag({ content: bundle[0].output[0].code })
  const { files, finishes } = await page.evaluate(() => window.textures.paint())
  await mkdir(output, { recursive: true })
  for (const [name, width] of [
    ['earth', 2048],
    ['lights', 1024],
    ['clouds', 1536],
  ]) {
    const source = await readFile(resolve('public/scenery', name + '.jpg'), 'base64')
    const jpg = await page.evaluate(
      async ({ source, width }) => {
        const image = new Image()
        image.src = 'data:image/jpeg;base64,' + source
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = width / 2
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL('image/jpeg', 0.94).split(',')[1]
      },
      { source, width },
    )
    await writeFile(resolve(output, name + '.jpg'), Buffer.from(jpg, 'base64'))
  }
  for (const [name, png] of Object.entries(files)) {
    await writeFile(resolve(output, name + '.png'), Buffer.from(png, 'base64'))
  }
  await writeFile(resolve(output, 'manifest.json'), JSON.stringify({ finishes, files: Object.keys(files) }))
  console.log('Prepared TV textures:', Object.keys(files).join(', '))
} finally {
  await browser.close()
}
