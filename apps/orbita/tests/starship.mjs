import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { enterCockpit } from './enter-cockpit.mjs'

const safari = process.argv.includes('--webkit')
const browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  offline: !safari,
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 150))
})
page.on('requestfailed', (r) => errors.push(r.url().slice(0, 100)))
if (safari) await page.route(/^https?:/, (r) => r.abort())
async function shot(name) {
  await page.waitForTimeout(150)
  await page.screenshot({
    path: 'proof/starship-touch-' + (safari ? 'wk-' : '') + name + '.jpg',
    quality: 92,
  })
  assert.deepEqual(errors, [])
}
async function tap(locator) {
  const box = await locator.boundingBox()
  assert.ok(box && box.width >= 34 && box.height >= 32, 'Small or hidden control ' + locator)
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
}
async function tick(seconds) {
  while (seconds > 0.001) {
    const dt = Math.min(seconds, 0.2)
    await page.evaluate((dt) => window.stepFrame(dt), dt)
    seconds -= dt
  }
}
try {
  await mkdir('proof', { recursive: true })
  await page.addInitScript(() => {
    let time
    const source = performance.now.bind(performance)
    performance.now = () => time ?? source()
    const queue = new Map()
    let token = 0
    window.requestAnimationFrame = (fn) => {
      queue.set(++token, fn)
      return token
    }
    window.cancelAnimationFrame = (i) => queue.delete(i)
    window.stepFrame = (dt) => {
      time ??= source()
      time += dt * 1000
      const frames = [...queue.values()]
      queue.clear()
      for (const fn of frames) fn(time)
    }
  })
  await page.goto(pathToFileURL('dist/Орбита.html').href, { waitUntil: 'networkidle' })
  await enterCockpit(page, true)
  await tick(0.2)
  for (const key of ['ArrowLeft', 'p', 'Space', 't', 't', 't']) await page.keyboard.press(key)
  await tick(1.65)
  await shot('lift')
  await page.keyboard.press('t')
  await page.keyboard.press('p')
  await tick(0.2)
  await shot('manual')
  const buttons = page.locator('.ss-hud [data-hold]')
  assert.equal(await buttons.count(), 4)
  assert.ok(await page.locator('.status').isVisible())
  for (const button of await buttons.all()) {
    await tap(button)
    assert.ok(!(await button.evaluate((b) => b.classList.contains('pressed'))))
  }
  await tap(page.locator('.ss-auto'))
  assert.match(await page.locator('.ss-auto').innerText(), /Автопилот/)
  for (const key of ['t', 't', 't']) await page.keyboard.press(key)
  await tick(17.85)
  await shot('booster')
  await tick(10.1)
  await shot('train')
  await page.setViewportSize({ width: 844, height: 390 })
  await tick(0.3)
  await shot('wide')
  await tick(16.2)
  await shot('caught')
  assert.equal(await page.locator('main').getAttribute('data-phase'), 'caught')
  console.log('PASS touch flight, steering, autopilot, both catches and landscape rotation')
} finally {
  await browser.close()
}
