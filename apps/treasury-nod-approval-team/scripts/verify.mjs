import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifacts = '/opt/cursor/artifacts'
await mkdir(artifacts, { recursive: true })

const preview = spawn('bun', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4173'], {
  cwd: root,
  stdio: 'pipe',
})
await new Promise((r) => setTimeout(r, 2500))

const errors = []
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: artifacts, size: { width: 1920, height: 1080 } },
})
const page = await context.newPage()
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
page.on('pageerror', (err) => errors.push(String(err)))

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(800)

await page.screenshot({
  path: path.join(artifacts, 'treasury-nod-workstation-1920x1080.png'),
  fullPage: true,
})

await page.locator('tr[data-payment-id="pay-5"]').click()
await page.waitForTimeout(1200)
await page.keyboard.press('Escape')
await page.waitForTimeout(400)

await page.getByRole('button', { name: 'Отсрочка поставщику «СтальТрейд» 30 дней' }).click()
await page.waitForTimeout(1000)

const shiftRow = page.locator('tr[data-payment-id="pay-5"]')
await shiftRow.locator('button').filter({ hasText: 'Отложить' }).click()
await page.waitForTimeout(300)
await shiftRow.getByRole('combobox').click()
await page.getByRole('option', { name: 'Н8' }).click()
await page.waitForTimeout(800)
await shiftRow.locator('button[data-action="approve"]').click()
await page.waitForTimeout(1000)

await context.close()
const videoPath = await page.video()?.path()
await browser.close()
preview.kill('SIGTERM')

if (errors.length) {
  console.error('Console errors:', errors)
  process.exit(1)
}
if (videoPath) {
  const dest = path.join(artifacts, 'treasury-nod-walkthrough.webm')
  const { rename } = await import('node:fs/promises')
  await rename(videoPath, dest)
  console.log('Video:', dest)
}
console.log('Screenshot:', path.join(artifacts, 'treasury-nod-workstation-1920x1080.png'))