import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { enterCockpit } from './enter-cockpit.mjs'

// The headless shell on macOS cannot grant pointer lock. Use full Chromium.
const browser = await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: !process.env.GAME_URL })
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
page.setDefaultTimeout(12000)
const panel = page.locator('.primary')
const key = (title) => page.locator('.cabin-keys').getByTitle(title)
const capture = async (name) => {
  await page.waitForTimeout(900)
  await page.screenshot({ path: 'proof/' + name + '.jpg', quality: 94 })
  assert.deepEqual(errors, [])
  console.log(name)
}
const lock = async (enabled) => {
  await page.waitForFunction(
    (value) =>
      Boolean(document.pointerLockElement) === value &&
      document.querySelector('main').dataset.captured === String(value),
    enabled,
  )
  await page.waitForTimeout(300)
}
try {
  await mkdir('proof', { recursive: true })
  await page.goto(process.env.GAME_URL ?? pathToFileURL('dist/Орбита.html').href, {
    waitUntil: 'networkidle',
  })
  await enterCockpit(page)
  await page.getByLabel('Настройки', { exact: true }).click()
  const speed = page.getByRole('slider', { name: 'Чувствительность обзора' })
  await speed.press('ArrowRight')
  assert.equal(await speed.inputValue(), '105')
  await capture('settings')
  await page.reload({ waitUntil: 'networkidle' })
  await enterCockpit(page)
  await page.getByLabel('Настройки', { exact: true }).click()
  assert.equal(await speed.inputValue(), '105')
  await speed.press('ArrowLeft')
  assert.equal(await speed.inputValue(), '100')
  await page.keyboard.press('Escape')
  await page.locator('[role="dialog"]').waitFor({ state: 'hidden' })
  await page.mouse.move(640, 280)
  await capture('forward')
  const captureButton = page.getByLabel('Включить круговой обзор', { exact: true })
  const bounds = await captureButton.boundingBox()
  assert.ok(bounds)
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, { steps: 32 })
  await page.mouse.down()
  await page.mouse.up()
  await lock(true)
  await page.keyboard.press('l')
  await lock(false)
  await page.mouse.move(640, 280)
  await page.waitForTimeout(650)
  const baseline = await panel.boundingBox()
  await page.mouse.wheel(0, -340)
  await capture('lean')
  const close = await panel.boundingBox()
  assert.ok(close.width > baseline.width * 1.25)
  await key('Освещение').click()
  assert.equal(await key('Освещение').getAttribute('aria-pressed'), 'false')
  await capture('dim')
  await key('Освещение').click()
  await key('Бортовые системы').click()
  await page.getByRole('heading', { name: 'Бортовые системы' }).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('[role="dialog"]').waitFor({ state: 'hidden' })
  await key('Автопилот').click()
  assert.equal(await key('Автопилот').getAttribute('aria-pressed'), 'true')
  await key('Автопилот').click()
  await page.keyboard.press('r')
  await page.mouse.move(640, 280)
  await page.keyboard.press('l')
  await lock(true)
  await page.mouse.move(1140, 280, { steps: 10 })
  await capture('starboard')
  assert.equal(await panel.isVisible(), false)
  await page.mouse.move(1592, 280)
  await capture('rear')
  assert.equal(await panel.isVisible(), false)
  await page.mouse.move(2070, 280)
  await capture('left')
  await page.mouse.move(2544, 280)
  await capture('circle')
  assert.ok(Math.abs((await panel.boundingBox()).x - baseline.x) < 7)
  await page.keyboard.press('l')
  await lock(false)
  await page.mouse.move(640, 280)
  await page.keyboard.press('r')
  await page.keyboard.press('k')
  await page.keyboard.press('l')
  await lock(true)
  await page.waitForTimeout(600)
  await page.mouse.move(640, 297)
  await capture('aim')
  assert.ok(
    await page.evaluate(() =>
      Boolean(document.elementFromPoint(640, 400)?.closest('button.launch.targeted')),
    ),
  )
  await page.mouse.down()
  await page.mouse.up()
  await lock(false)
  await page.getByRole('heading', { name: 'Перед стартом' }).waitFor()
  await capture('checklist')
  await page.keyboard.press('Escape')
  await page.locator('[role="dialog"]').waitFor({ state: 'hidden' })
  await page.mouse.move(88, 340)
  await capture('capsule-side')
  assert.equal(await page.locator('main').getAttribute('data-away'), 'true')
  await page.keyboard.press('r')
  await capture('recenter')
  assert.ok(await panel.isVisible())
  const roof = page.getByRole('region', { name: 'Верхний пульт' })
  const switches = roof.locator('button[aria-pressed]')
  await page.mouse.move(640, 2, { steps: 10 })
  await capture('overhead')
  assert.ok(await roof.isVisible())
  assert.equal(await panel.isVisible(), false)
  for (const button of await switches.all()) {
    const initial = await button.getAttribute('aria-pressed')
    await button.click()
    assert.notEqual(await button.getAttribute('aria-pressed'), initial)
  }
  await capture('switches')
  await roof.locator('button.dials').click()
  await page.getByRole('heading', { name: 'Бортовые системы' }).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('[role="dialog"]').waitFor({ state: 'hidden' })
  await page.mouse.move(640, 400)
  await page.keyboard.press('l')
  await lock(true)
  let x = 640,
    y = 400
  for (const button of await switches.all()) {
    const initial = await button.getAttribute('aria-pressed')
    for (let i = 0; i < 10; i++) {
      const box = await button.boundingBox()
      assert.ok(box)
      const dx = box.x + box.width * 0.5 - 640
      const dy = box.y + box.height * 0.52 - 400
      if (Math.hypot(dx, dy) < 20) break
      x += Math.round(Math.max(-120, Math.min(120, dx * 0.5)))
      y += Math.round(Math.max(-60, Math.min(60, dy * 0.29)))
      await page.mouse.move(x, y)
      await page.waitForTimeout(210)
    }
    await button.and(page.locator('.targeted')).waitFor({ state: 'visible', timeout: 1200 })
    await page.mouse.down()
    await page.mouse.up()
    assert.notEqual(await button.getAttribute('aria-pressed'), initial)
  }
  await capture('switch-aim')
  await page.keyboard.press('l')
  await lock(false)
  await page.keyboard.press('r')
  await page.waitForTimeout(780)
  assert.ok(await panel.isVisible())
  assert.deepEqual(errors, [])
  console.log('PASS cockpit')
} catch (error) {
  console.error(errors)
  await page.screenshot({ path: 'proof/cockpit-error.jpg' })
  throw error
} finally {
  await browser.close()
}
