import { spawn } from 'node:child_process'
import { copyFile, mkdir } from 'node:fs/promises'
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

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const response = await fetch('http://127.0.0.1:4173/')
      if (response.ok) return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
  throw new Error('preview server did not start')
}

await waitForServer()

const errors = []
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: artifacts, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
page.on('pageerror', (error) => {
  errors.push(error.message)
})

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
await page.getByTestId('run-agent').click()
await page.getByTestId('agent-trace').getByText('Шлюз руководителя').waitFor({ timeout: 20000 })
await page.getByTestId('opportunity-table').locator('tbody tr').first().waitFor()
await page.screenshot({
  path: path.join(artifacts, 'ai-opportunity-radar-main.png'),
  fullPage: false,
})
await page.waitForTimeout(1800)
await page.getByTestId('opportunity-table').locator('tbody tr').nth(1).click()
await page.waitForTimeout(1200)
await page.getByTestId('approve-assignment').click()
await page.getByTestId('routing-board').getByText('утверждено').first().waitFor()
await page.waitForTimeout(2200)

const video = page.video()
await page.close()
await context.close()
await browser.close()
preview.kill('SIGTERM')

if (video) {
  const raw = await video.path()
  for (let i = 0; i < 20; i += 1) {
    try {
      await copyFile(raw, path.join(artifacts, 'ai-opportunity-radar-flow.webm'))
      break
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150))
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exit(1)
}

console.log('verify ok')
