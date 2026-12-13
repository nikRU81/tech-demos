import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { enterCockpit } from './enter-cockpit.mjs'

const browser = await chromium.launch({ channel: 'chromium' })
const offline = !process.env.GAME_URL
const url = process.env.GAME_URL ?? pathToFileURL('dist/Орбита.html').href
const errors = []
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, offline })
page.setDefaultTimeout(15000)
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
page.on('pageerror', (e) => errors.push(e.message))
page.on('requestfailed', (r) => errors.push('Загрузка ' + r.url().slice(0, 125)))
if (offline)
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('Сетевой запрос ' + r.url())
  })
const panel = page.locator('.primary')
const snap = async (file) => {
  await page.waitForTimeout(740)
  await page.screenshot({ path: 'proof/' + file + '.jpg', quality: 94 })
  console.log(file, await page.locator('.status').textContent())
  assert.deepEqual(errors, [])
}
const text = (t) => page.getByText(t, { exact: true }).filter({ visible: true }).first()
const press = async (keys) => {
  for (const key of keys.split(' ')) await page.keyboard.press(key)
}
const until = async (t) =>
  page.waitForFunction(
    (t) => {
      const match = document.querySelector('.status').textContent.match(/T\+(\d+):(\d+)/)
      return match && Number(match[1]) * 60 + Number(match[2]) >= t
    },
    t,
    { timeout: 100000 },
  )

try {
  await mkdir('proof', { recursive: true })
  await page.goto(url, { waitUntil: 'networkidle' })
  await enterCockpit(page)
  const start = page.locator('.primary button.launch').filter({ hasText: 'К старту' })
  await start.waitFor()
  await page.waitForTimeout(1150)
  assert.equal(await page.locator('.render-error').count(), 0)
  await snap('cockpit')
  await page.mouse.move(110, 260)
  await snap('port')
  await page.mouse.move(1362, 268)
  await snap('aft')
  assert.equal(await panel.isVisible(), false)
  await page.mouse.move(683, 766)
  await snap('kneeboard')
  await page.mouse.move(683, 261)
  await page.waitForTimeout(900)
  assert.ok(await panel.isVisible())
  await press('f')
  await page.mouse.move(114, 200)
  await page.waitForTimeout(850)
  const rect = await panel.boundingBox()
  assert.ok(rect && Math.abs(rect.x + rect.width / 2 - 683) < 5)
  await press('k')
  await page.waitForTimeout(2000)
  await snap('crew-dragon')
  await start.click()
  const check = page.locator('.check-list button.current')
  for (let i = 0; i < 4; i++) await check.click()
  await text('Начать отсчёт').click()
  await page.locator('.guidance').waitFor()
  await press('Escape')
  const paused = await page.locator('.status').textContent()
  await page.waitForTimeout(800)
  assert.equal(await page.locator('.status').textContent(), paused)
  await text('Продолжить').click()
  await press('k t t')
  await until(2)
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(430)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.down('ArrowDown')
  await page.waitForTimeout(280)
  await page.keyboard.up('ArrowDown')
  await snap('manual')
  await press('p v')
  await page.waitForFunction(
    () => document.querySelector('.mode-toggle button').getAttribute('aria-checked') === 'true',
  )
  for (let i = 0; i < 3; i++) {
    if ((await page.locator('.rate').textContent()) === '8×') break
    await press('t')
  }
  await until(45)
  await snap('ascent')
  await press('c')
  await until(72)
  await snap('stage')
  await until(84)
  await press('b')
  await snap('return')
  await press('m')
  await snap('two-vehicles')
  assert.equal(await page.locator('.map-key [data-selected=true]').textContent(), 'Ступень 1')
  await press('m c c c t t t')
  await until(149)
  await press('t t')
  await until(165)
  await snap('landing')
  await until(179)
  await snap('orbital')
  await press('m')
  await snap('map')
  await press('m t t')
  await page.getByText('Экипаж на орбите', { exact: true }).first().waitFor({ timeout: 80000 })
  await press('p')
  await snap('deployed')
  if ((await page.locator('main').getAttribute('data-view')) !== 'pilot')
    await page.getByTitle('В кабину').click()
  await press('f')
  await page.mouse.move(110, 260)
  await snap('orbital-window')
  await press('r')
  await page.waitForTimeout(1000)
  await snap('weightless')
  await press('Escape')
  await text('Продолжить').click()
  await text('Экипаж на орбите').waitFor()
  await press('Space')
  await press('p c t t t')
  await page.locator('main[data-phase=entry]').waitFor({ timeout: 40000 })
  await snap('reentry')
  await page.locator('main[data-phase=main]').waitFor({ timeout: 50000 })
  await snap('parachutes')
  await page.locator('main[data-phase=splashdown]').waitFor({ timeout: 50000 })
  await snap('splashdown')
  await text('Миссия выполнена').waitFor()
  await snap('report')
  assert.equal(
    await page
      .locator('.events')
      .getByText(/Приводнение/)
      .count(),
    1,
  )
  assert.equal(await page.locator('.events').getByText('Старт', { exact: true }).count(), 1)
  assert.equal(
    await page
      .locator('.events')
      .getByText(/Первая ступень на площадке/)
      .count(),
    1,
  )
  await text('Смотреть повтор').click()
  await page.locator('.replay').waitFor()
  await page.getByLabel('Время повтора').focus()
  await press('Home ArrowRight')
  await snap('replay')
  await text('К итогам').click()
  await text('К выбору').click()
  await page.getByLabel('Журнал полётов', { exact: true }).click()
  assert.equal(await page.locator('.history').count(), 1)
  assert.equal(await page.locator('.history').getByText('На воде').count(), 1)
  await press('Escape')
  await press('r')
  await page.locator('.chevron').last().click()
  assert.equal(await page.locator('h1').textContent(), 'Союз-2.1а')
  await snap('baikonur')
  await page.locator('.chevron').last().click()
  await snap('pslv')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('mobile')
  assert.equal(await panel.evaluate((n) => n.scrollHeight - n.clientHeight), 0)
  assert.deepEqual(errors, [])
  console.log('PASS', offline ? 'offline' : 'server')
} catch (err) {
  console.error(
    'Errors:',
    errors,
    await page
      .locator('body')
      .innerText()
      .then((s) => s.slice(-600)),
  )
  await page.screenshot({ path: 'proof/error.jpg' })
  throw err
} finally {
  await browser.close()
}
