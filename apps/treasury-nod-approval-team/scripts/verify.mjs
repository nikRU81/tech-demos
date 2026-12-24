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

async function assertQueueLayout(page, viewport, label) {
  await page.setViewportSize(viewport)
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)

  const metrics = await page.evaluate(() => {
    const wrap = document.querySelector('[data-testid="payment-queue-table-wrap"]')
    const approve = document.querySelector('button[data-action="approve"]')
    if (!wrap || !approve) return { ok: false, reason: 'missing elements' }
    const approveRect = approve.getBoundingClientRect()
    const wrapRect = wrap.getBoundingClientRect()
    return {
      ok: true,
      scrollWidth: wrap.scrollWidth,
      clientWidth: wrap.clientWidth,
      approveRight: approveRect.right,
      wrapRight: wrapRect.right,
      viewportWidth: window.innerWidth,
    }
  })

  if (!metrics.ok) {
    throw new Error(`${label}: ${metrics.reason}`)
  }
  if (metrics.scrollWidth > metrics.clientWidth) {
    throw new Error(
      `${label}: horizontal overflow scrollWidth=${metrics.scrollWidth} clientWidth=${metrics.clientWidth}`,
    )
  }
  if (metrics.approveRight > metrics.wrapRight + 1) {
    throw new Error(`${label}: Одобрить button clipped (right=${metrics.approveRight})`)
  }
  console.log(`${label}: queue fits (${metrics.clientWidth}px, no horizontal scroll)`)
}

const context1920 = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: artifacts, size: { width: 1920, height: 1080 } },
})
const page1920 = await context1920.newPage()
page1920.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
page1920.on('pageerror', (err) => errors.push(String(err)))

await assertQueueLayout(page1920, { width: 1920, height: 1080 }, '1920x1080')
await assertQueueLayout(page1920, { width: 1440, height: 900 }, '1440x900')

await page1920.setViewportSize({ width: 1920, height: 1080 })
await page1920.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
await page1920.waitForTimeout(500)
await page1920.screenshot({
  path: path.join(artifacts, 'treasury-nod-workstation-1920x1080.png'),
  fullPage: true,
})

await page1920.locator('tr[data-payment-id="pay-5"]').click()
await page1920.waitForTimeout(800)
await page1920.keyboard.press('Escape')
await page1920.getByRole('button', { name: 'Отсрочка поставщику «СтальТрейд» 30 дней' }).click()
await page1920.waitForTimeout(800)
const shiftRow = page1920.locator('tr[data-payment-id="pay-5"]')
await shiftRow.locator('button').filter({ hasText: 'Отложить' }).click()
await shiftRow.getByRole('combobox').click()
await page1920.getByRole('option', { name: 'Н8' }).click()
await shiftRow.locator('button[data-action="approve"]').click()
await page1920.waitForTimeout(800)

await context1920.close()
const videoPath = await page1920.video()?.path()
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