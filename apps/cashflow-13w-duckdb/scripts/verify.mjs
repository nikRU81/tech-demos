import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const artifactDir = '/opt/cursor/artifacts'
const base = process.env.VERIFY_URL ?? 'http://127.0.0.1:4173'

function hostOf(url) {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

async function main() {
  await mkdir(artifactDir, { recursive: true })
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    acceptDownloads: true,
    recordVideo: { dir: artifactDir, size: { width: 1400, height: 900 } },
  })
  const page = await context.newPage()
  const errors = []
  const foreign = []
  const requests = []

  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
  })
  page.on('request', (req) => {
    const url = req.url()
    requests.push(url)
    const host = hostOf(url)
    if (host && host !== '127.0.0.1:4173' && host !== 'localhost:4173') {
      foreign.push(url)
    }
  })

  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.getByTestId('verdict').waitFor({ timeout: 120_000 })
  await page.getByText('Денег хватает').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(800)

  const bodyText = await page.locator('body').innerText()
  for (const banned of ['демо', 'учебные данные', 'черновик']) {
    if (bodyText.toLowerCase().includes(banned)) {
      errors.push(`banned phrase visible: ${banned}`)
    }
  }

  await page.screenshot({
    path: join(artifactDir, 'cashflow-13w-duckdb-baseline.png'),
    fullPage: true,
  })

  for (const id of ['late', 'purchases', 'all', 'baseline']) {
    await page.getByTestId(`preset-${id}`).click()
    await page.getByTestId('balance-chart').waitFor({ timeout: 30_000 })
    await page.waitForTimeout(1400)
    if (id === 'late') {
      const verdict = await page.getByTestId('verdict').innerText()
      if (!verdict.includes('не хватает 18,4') || !verdict.includes('19,7')) {
        errors.push(`late verdict mismatch: ${verdict}`)
      }
    }
    if (id === 'all') {
      const verdict = await page.getByTestId('verdict').innerText()
      if (!verdict.includes('не хватает 5,5') || !verdict.includes('27,2')) {
        errors.push(`all verdict mismatch: ${verdict}`)
      }
    }
  }

  await page.getByTestId('preset-late').click()
  await page.getByText('не хватает').waitFor({ timeout: 30_000 })
  const lateCurves = await page.locator('.recharts-line-curve').evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('d') ?? ''),
  )
  if (lateCurves.length < 2 || lateCurves.some((path) => path.length < 20)) {
    errors.push('late scenario chart lines are missing')
  }
  await page.screenshot({
    path: join(artifactDir, 'cashflow-13w-duckdb-late.png'),
    fullPage: true,
  })

  await page.getByTestId('preset-baseline').click()
  await page.getByText('Денег хватает').waitFor({ timeout: 30_000 })

  const delay = page.getByTestId('slider-delay')
  await delay.focus()
  for (let i = 0; i < 10; i += 1) await delay.press('ArrowRight')
  await page.getByTestId('delay-value').waitFor()
  await page.waitForTimeout(500)

  const purchases = page.getByTestId('slider-purchase')
  await purchases.focus()
  for (let i = 0; i < 5; i += 1) await purchases.press('ArrowRight')
  await page.waitForTimeout(400)

  const shift = page.getByTestId('slider-shift')
  await shift.focus()
  for (let i = 0; i < 3; i += 1) await shift.press('ArrowRight')
  await page.getByTestId('balance-chart').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(500)

  await page.getByTestId('week-row-5').click()
  await page.getByTestId('week-sheet').waitFor({ timeout: 15_000 })
  await page.screenshot({
    path: join(artifactDir, 'cashflow-13w-duckdb-week.png'),
    fullPage: true,
  })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  const downloadPromise = page.waitForEvent('download', { timeout: 15_000 })
  await page.getByTestId('download-csv').click()
  const download = await downloadPromise
  const csvPath = join(artifactDir, 'cashflow-13w-duckdb.csv')
  await download.saveAs(csvPath)
  await page.getByText('CSV сохранён').waitFor({ timeout: 10_000 })
  await page.waitForTimeout(1200)

  await page.getByTestId('preset-baseline').click()
  await page.getByText('Денег хватает').waitFor({ timeout: 30_000 })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400)
  await page.screenshot({
    path: join(artifactDir, 'cashflow-13w-duckdb-phone.png'),
    fullPage: true,
  })

  const video = page.video()
  await context.close()
  await browser.close()
  const videoPath = video ? await video.path() : null

  const report = {
    errors,
    foreign,
    requestCount: requests.length,
    csvPath,
    videoPath,
  }
  await writeFile(join(artifactDir, 'cashflow-13w-duckdb-verify.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  if (errors.length || foreign.length) {
    process.exit(1)
  }
}

await main()
