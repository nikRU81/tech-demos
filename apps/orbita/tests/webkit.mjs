import { webkit } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { enterCockpit } from './enter-cockpit.mjs'
await mkdir('proof', { recursive: true })
const browser = await webkit.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: false })
const errors = []
// Playwright WebKit can reject even file:// navigation when offline is true.
// Refuse every HTTP(S) request and fail if the portable file attempts one.
if (!process.env.GAME_URL)
  await page.route(/^https?:/, (r) => {
    errors.push('external ' + r.request().url().slice(0, 200))
    return r.abort()
  })
page.on('pageerror', (err) => {
  errors.push(err.message.slice(0, 200))
  console.log('error', errors.at(-1))
})
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 300))
})
page.setDefaultTimeout(15000)
const shot = async (n) => {
  await page.waitForTimeout(900)
  await page.screenshot({ path: 'proof/webkit-' + n + '.jpg', quality: 94 })
  console.log(
    n,
    await page.locator('main').getAttribute('data-away'),
    await page.locator('.status').textContent(),
    errors,
  )
  assert.deepEqual(errors, [])
}
const press = async (keys) => {
  for (const key of keys.split(' ')) await page.keyboard.press(key)
}
try {
  await page.goto(process.env.GAME_URL ?? pathToFileURL('dist/Орбита.html').href, {
    waitUntil: 'networkidle',
  })
  await enterCockpit(page)
  assert.ok(await page.evaluate(() => Boolean(document.querySelector('canvas')?.getContext('webgl2'))))
  await shot('front')
  assert.equal(await page.locator('.render-error').count(), 0)
  await page.mouse.move(120, 288)
  await shot('window')
  assert.equal(await page.locator('main').getAttribute('data-away'), 'true')
  await page.mouse.move(722, 3)
  await shot('roof')
  const light = page.locator('.overhead button[aria-pressed]').first()
  await light.click()
  assert.equal(await light.getAttribute('aria-pressed'), 'false')
  await light.click()
  await press('r k')
  await shot('crew')
  await page.mouse.move(720, 440)
  await press('l')
  await page.waitForTimeout(750)
  console.log('captured', await page.locator('main').getAttribute('data-captured'))
  if ((await page.locator('main').getAttribute('data-captured')) === 'true') {
    await page.mouse.move(1208, 440, { steps: 10 })
    await shot('captured')
    await press('l')
  } else {
    assert.equal(await page.locator('main').getAttribute('data-edge'), 'true')
    await page.mouse.move(1438, 372)
    await shot('edge')
    assert.equal(await page.locator('main').getAttribute('data-away'), 'true')
    await page.mouse.move(720, 440)
    await shot('stopped')
    assert.equal(await page.locator('main').getAttribute('data-away'), 'true')
    await press('Escape')
    assert.equal(await page.locator('main').getAttribute('data-edge'), 'false')
  }
  await press('r')
  await page.waitForTimeout(850)
  await page.locator('.primary button.launch').click()
  const check = page.locator('.check-list button.current')
  for (let i = 0; i < 4; i++) await check.click()
  await page.locator('.dialog .mode-toggle button').click()
  await page.locator('.dialog button.launch').click()
  await press('t t t')
  await page.waitForTimeout(1900)
  await shot('flight')
  await press('k')
  await page.waitForTimeout(4600)
  await shot('ascent')
  await page.locator('main[data-phase=coast]').waitFor({ timeout: 110000 })
  await press('p')
  await shot('orbit')
  await page.mouse.move(120, 286)
  await shot('port')
  await press('r Space p t t t')
  await page.locator('main[data-phase=entry]').waitFor({ timeout: 80000 })
  await shot('entry')
  await press('c')
  await page.locator('main[data-phase=main]').waitFor({ timeout: 80000 })
  await shot('mains')
  await page.locator('main[data-phase=splashdown]').waitFor({ timeout: 80000 })
  await shot('water')
  await page.getByText('Миссия выполнена', { exact: true }).waitFor()
  assert.ok(await page.getByText('Осмотреться на воде', { exact: true }).isVisible())
  console.log('PASS WebKit')
} finally {
  await browser.close()
}
