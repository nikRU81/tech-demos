import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright'

const safari = process.argv.includes('--webkit')
const browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chromium' })
const url = process.env.GAME_URL ?? pathToFileURL('dist/Орбита.html').href
const sizes = [
  ['desktop', 1440, 900, 'mouse'],
  ['phone', 390, 844, 'touch'],
  ['narrow', 320, 568, 'Enter'],
  ['landscape', 844, 390, 'Space'],
  ['panel', 665, 725, 'keyboard'],
]

try {
  await mkdir('proof', { recursive: true })
  for (const [name, width, height, input] of sizes) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: input === 'touch',
      isMobile: input === 'touch',
      offline: !safari && !process.env.GAME_URL,
    })
    if (!process.env.GAME_URL && safari) await page.route(/^https?:/, (route) => route.abort())
    page.setDefaultTimeout(7500)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('requestfailed', (r) => errors.push(r.url().slice(0, 100)))
    await page.goto(url)
    const play = page.getByRole('button', { name: 'Играть', exact: true })
    const heading = page.getByRole('heading', { name: /^орбита$/i })
    await play.waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.locator('main img').evaluate((image) => image.decode())
    assert.equal(await page.getByRole('button').count(), 1)
    assert.equal(await page.locator('canvas').count(), 0)
    const title = await heading.boundingBox()
    const button = await play.boundingBox()
    assert.ok(title && button && title.y + title.height < button.y)
    for (const box of [title, button]) {
      assert.ok(box.x > 0 && box.y > 0 && box.x + box.width < width && box.y + box.height < height)
      assert.ok(Math.abs(box.x + box.width / 2 - width / 2) < 2)
    }
    await page.screenshot({ path: 'proof/title-' + (safari ? 'wk-' : '') + name + '.png' })
    if (input === 'touch') await play.tap()
    else if (input === 'mouse') await play.click()
    else if (input === 'keyboard') {
      await play.focus()
      await page.keyboard.press('Enter')
    } else await page.keyboard.press(input)
    await page.locator('main.game[data-stage=ready] canvas').waitFor()
    await page.getByRole('button', { name: 'С орбиты', exact: true }).waitFor()
    assert.equal(await play.count(), 0)
    assert.equal(await page.locator('.render-error, [role=dialog]').count(), 0)
    assert.deepEqual(errors, [])
    console.log('PASS', name, input)
    await page.close()
  }
} finally {
  await browser.close()
}
