import { chromium, webkit } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { enterCockpit } from './enter-cockpit.mjs'

const safari = process.argv.includes('--webkit')
const phone = process.argv.includes('--touch')
const panel = process.argv.includes('--panel')
const browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({
  viewport: phone
    ? { width: 390, height: 844 }
    : panel
      ? { width: 665, height: 725 }
      : { width: 1366, height: 768 },
  offline: !safari && !process.env.GAME_URL,
  isMobile: phone,
  hasTouch: phone,
})
const errors = []
if (!process.env.GAME_URL && safari) await page.route(/^https?:/, (route) => route.abort())
page.on('pageerror', (e) => errors.push(e.message.slice(0, 400)))
page.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text().slice(-800))
})
page.on('requestfailed', (r) => errors.push(r.url().slice(0, 110)))
const prefix = 'proof/dragon-' + (phone ? 'mobile-' : panel ? 'panel-' : '') + (safari ? 'wk-' : '')
async function tick(seconds) {
  while (seconds > 0.001) {
    const dt = Math.min(0.2, seconds)
    await page.evaluate((dt) => window.stepFrame(dt), dt)
    seconds -= dt
  }
}
async function shot(name, phase) {
  await page.waitForTimeout(72)
  await tick(0.02)
  const result = await page.locator('main').getAttribute('data-phase')
  console.log(name, result, await page.locator('.status').textContent())
  await page.screenshot({ path: prefix + name + '.jpg', quality: 94 })
  assert.deepEqual(errors, [])
  if (phase) assert.equal(result, phase)
}
async function keys(sequence) {
  for (const key of sequence.split(' ')) await page.keyboard.press(key)
}
async function push(locator) {
  const box = await locator.boundingBox()
  assert.ok(box, 'кнопка видна')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  if (phone) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}
async function manualReturn() {
  await keys('c c c f')
  await tick(0.5)
  await push(page.locator('.action'))
  await keys('t t t')
  await tick(3.35)
  await keys('t')
  await shot('manual-bank', 'entry')
  const control = page.locator('.primary .control-title').first()
  const trimmed = new Set()
  for (let i = 0; i < 145 && !(await page.locator('.action').count()); i++) {
    const bank = await control.textContent({ timeout: 1000 })
    const [current, goal] = bank.match(/-?\d+/g).map(Number)
    if (Math.abs(goal - current) > 2) {
      const direction = goal > current ? 'right' : 'left'
      const box = await page.locator('[data-hold=' + direction + ']').boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await tick(0.19)
      await page.mouse.up()
      await tick(0.21)
      trimmed.add(direction)
    } else await tick(0.4)
  }
  assert.equal(trimmed.size, 2)
  await shot('confirm-drogues', 'entry')
  assert.match(await page.locator('.action').textContent(), /Раскрыть тормозные/)
  await push(page.locator('.action'))
  await tick(0.2)
  await keys('t t t')
  await tick(2.42)
  await shot('confirm-mains', 'drogue')
  assert.match(await page.locator('.action').textContent(), /Раскрыть основные/)
  await keys('Space t t t')
  await tick(5.8)
  await shot('manual-water', 'splashdown')
  assert.equal(await page.locator('.flight-options [role=switch]').count(), 0)
}
try {
  await mkdir('proof', { recursive: true })
  await page.addInitScript(() => {
    let time
    let id = 0
    // Keep instrument refreshes in sync with the simulated frames.
    const now = performance.now.bind(performance)
    performance.now = () => time ?? now()
    const frames = new Map()
    window.requestAnimationFrame = (cb) => {
      frames.set(++id, cb)
      return id
    }
    window.cancelAnimationFrame = (n) => frames.delete(n)
    window.stepFrame = (dt) => {
      time ??= performance.now()
      time += dt * 1000
      const callbacks = [...frames.values()]
      frames.clear()
      for (const cb of callbacks) cb(time)
    }
  })
  await page.goto(process.env.GAME_URL ?? pathToFileURL('dist/Орбита.html').href, {
    waitUntil: 'networkidle',
  })
  await enterCockpit(page, phone)
  await tick(0.4)
  await shot('ready')
  await push(page.getByRole('button', { name: 'С орбиты', exact: true }))
  await shot('coast', 'coast')
  assert.ok(await page.locator('.action').isVisible())
  await push(page.locator('.action'))
  await tick(1.75)
  await shot('separate', 'deorbit')
  await keys('p t t t')
  await tick(0.59)
  await shot('burn', 'deorbit')
  await tick(3.57)
  await shot('entry', 'entry')
  await tick(1.95)
  await shot('plasma', 'entry')
  await keys('m')
  await shot('route', 'entry')
  await keys('m c c c')
  await tick(0.18)
  await shot('cabin', 'entry')
  await keys('k')
  await tick(0.17)
  await shot('module', 'entry')
  await keys('k c')
  await tick(3.9)
  await shot('drogues', 'drogue')
  await tick(2.6)
  await shot('mains', 'main')
  await tick(2.68)
  await shot('ocean', 'main')
  await tick(0.92)
  await shot('approach', 'main')
  for (let i = 0; i < 34; i++) {
    await page.waitForTimeout(66)
    await tick(0.09)
    if ((await page.locator('main').getAttribute('data-phase')) === 'splashdown') break
  }
  await shot('contact', 'splashdown')
  await tick(0.32)
  await shot('splash', 'splashdown')
  await tick(2.8)
  await shot('afloat', 'splashdown')
  await keys('c c c')
  await tick(0.5)
  await shot('waterline', 'splashdown')
  await tick(4)
  await shot('result')
  const dialog = page.getByRole('dialog')
  assert.ok(await dialog.getByText('Миссия выполнена', { exact: true }).isVisible())
  assert.ok((await dialog.textContent()).includes('приводнился'))
  assert.equal(await dialog.getByText('Остаться на орбите').count(), 0)
  assert.equal(await dialog.getByText(/Первая ступень/).count(), 0)
  await push(dialog.getByText('Осмотреться на воде', { exact: true }))
  await tick(1)
  await shot('sea-view', 'splashdown')
  await keys('Space')
  await push(dialog.getByText('Смотреть повтор', { exact: true }))
  await tick(0.17)
  assert.equal(await page.getByLabel('Время повтора').getAttribute('min'), '0')
  await push(page.getByTitle('Завершить повтор'))
  await push(dialog.getByText('Ещё раз', { exact: true }))
  await tick(0.15)
  assert.equal(await page.locator('main').getAttribute('data-phase'), 'coast')
  if (process.argv.includes('--manual')) await manualReturn()
  assert.deepEqual(errors, [])
  console.log('PASS Dragon')
} catch (error) {
  console.error(error, errors, (await page.locator('body').innerText()).slice(0, 500))
  await page.screenshot({ path: prefix + 'error.jpg' })
  throw error
} finally {
  await browser.close()
}
