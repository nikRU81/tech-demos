import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const artifactDir = '/opt/cursor/artifacts'
const base = process.env.VERIFY_URL ?? 'http://127.0.0.1:5173'

async function main() {
  await mkdir(artifactDir, { recursive: true })
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    recordVideo: { dir: artifactDir, size: { width: 1400, height: 900 } },
  })
  const page = await context.newPage()
  const errors = []

  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
  })

  await page.goto(base, { waitUntil: 'networkidle', timeout: 60_000 })
  await page.getByText('Закрытие периода').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(1200)

  await page.screenshot({
    path: join(artifactDir, 'datasette-edit-close-workspace.png'),
    fullPage: true,
  })

  await page.getByTestId('filter-duplicate').click()
  await page.waitForTimeout(500)
  const deleteBtn = page.locator('[data-testid^="delete-"]').first()
  if (await deleteBtn.count()) {
    await deleteBtn.click()
    await page.waitForTimeout(500)
  }

  await page.getByTestId('filter-imbalance').click()
  await page.waitForTimeout(400)
  const imbalanceRow = page.locator('tr.bg-destructive\\/5').first()
  const debitText = await imbalanceRow.locator('td').nth(6).innerText()
  await imbalanceRow.locator('td').nth(7).dblclick()
  await page.keyboard.type(debitText.replace(/\u00a0/g, '').replace(/\s/g, ''))
  await page.keyboard.press('Enter')
  await page.waitForTimeout(600)

  await page.getByRole('button', { name: 'Сдвинуть ноябрь в декабрь' }).click()
  await page.getByTestId('sql-run').click()
  await page.waitForTimeout(800)

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('export-db').click()
  await downloadPromise

  await page.waitForTimeout(500)
  await context.close()
  await browser.close()

  if (errors.length) {
    console.error(errors.join('\n'))
    process.exit(1)
  }
  console.log('verify ok')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})