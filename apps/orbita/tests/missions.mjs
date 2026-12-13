import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { enterCockpit } from './enter-cockpit.mjs'

const browser = await chromium.launch({ channel: 'chromium' })
const url = process.env.GAME_URL ?? pathToFileURL('dist/Орбита.html').href
const errors = []
async function openGame(opts) {
  const page = await browser.newPage({ ...opts, offline: !process.env.GAME_URL })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (err) => errors.push(err.message.slice(0, 200)))
  page.on('requestfailed', (r) => errors.push(r.url().slice(0, 120)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 120))
  })
  await page.goto(url, { waitUntil: 'networkidle' })
  await enterCockpit(page, opts?.hasTouch)
  await page.locator('.primary .launch').waitFor()
  return page
}
async function shot(page, name) {
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'proof/' + name + '.jpg', quality: 94 })
  assert.deepEqual(errors, [])
  console.log(name)
}

async function touchCheck() {
  const page = await openGame({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const client = await page.context().newCDPSession(page)
  const touch = async (type, x = 0, y = 0) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    })
  await shot(page, 'touch-start')
  await touch('touchStart', 240, 227)
  for (let i = 1; i <= 12; i++) await touch('touchMove', 240 - i * 12, 227)
  await touch('touchEnd')
  await shot(page, 'touch-window')
  assert.equal(await page.locator('main').getAttribute('data-away'), 'true')
  await page.getByLabel('Сбросить обзор').tap()
  await page.waitForTimeout(700)
  await touch('touchStart', 220, 212)
  for (let i = 1; i <= 12; i++) await touch('touchMove', 220, 212 + i * 11)
  await touch('touchEnd')
  await shot(page, 'touch-overhead')
  const overheadLight = page.locator('.overhead button[aria-pressed]').first()
  await overheadLight.tap()
  assert.equal(await overheadLight.getAttribute('aria-pressed'), 'false')
  await overheadLight.tap()
  await page.getByLabel('Сбросить обзор').tap()
  await page.getByLabel('Пульт Crew Dragon').tap()
  await shot(page, 'touch-capsule')
  await page.locator('.quick-mission [role=switch]').tap()
  await page.locator('.primary .launch').tap()
  await page.locator('.guidance').waitFor()
  await shot(page, 'touch-flight')
  await page.getByLabel('Пауза', { exact: true }).tap()
  await page.getByText('Продолжить', { exact: true }).tap()
  await page.setViewportSize({ width: 844, height: 390 })
  await shot(page, 'touch-landscape')
  await page.getByLabel('Панорамный вид').tap()
  await shot(page, 'touch-landscape-window')
  assert.equal(await page.locator('.primary').evaluate((el) => el.scrollHeight - el.clientHeight), 0)
  await page.close()
}

async function satelliteFlights() {
  const page = await openGame({ viewport: { width: 1280, height: 800 } })
  const dialog = page.getByRole('dialog')
  await page.keyboard.press('f')
  await page.keyboard.press('p')
  for (const [name, vehicle, height, label] of [
    ['PACE', 'Falcon 9', 675, 'pace'],
    ['MetOp-A', 'Союз-2.1а', 817, 'metop'],
    ['AstroSat', 'PSLV-XL', 650, 'astrosat'],
  ]) {
    await page.locator('.mission .screen-cap').click()
    await dialog.locator('.mission-list button').filter({ hasText: name }).click()
    await dialog.getByText('В кабину').click()
    assert.equal(await page.locator('h1').textContent(), vehicle)
    assert.equal(await page.locator('.mission-name').first().textContent(), name)
    assert.equal(await page.getByLabel('Пульт Crew Dragon').count(), 0)
    await page.keyboard.press('Space')
    await page.locator('.guidance').waitFor()
    await page.keyboard.press('c')
    await shot(page, label + '-pad')
    for (let i = 0; i < 3; i++) await page.keyboard.press('t')
    await page.waitForFunction(
      () => document.querySelector('.status').textContent.startsWith('T+01:'),
      undefined,
      { timeout: 55000 },
    )
    await shot(page, label + '-climb')
    await page.getByText('Спутник на орбите', { exact: true }).waitFor({ timeout: 90000 })
    await page.waitForTimeout(1750)
    await shot(page, label + '-orbit')
    await dialog.getByText('Миссия выполнена', { exact: true }).waitFor()
    assert.equal(await dialog.locator('.report-stats b').first().textContent(), height + ' км')
    assert.ok((await dialog.locator('.events').textContent()).includes('Спутник отделён'))
    if (name === 'PACE') assert.ok((await dialog.textContent()).includes('мягкую посадку'))
    await dialog.getByText('К выбору', { exact: true }).click()
    console.log('PASS', name)
  }
  await page.reload({ waitUntil: 'networkidle' })
  await enterCockpit(page)
  await page.getByLabel('Журнал полётов', { exact: true }).click()
  assert.equal(await dialog.locator('.history').count(), 3)
  await shot(page, 'history')
  await page.close()
}

try {
  await mkdir('proof', { recursive: true })
  if (!process.argv.includes('--desktop')) await touchCheck()
  if (!process.argv.includes('--touch')) await satelliteFlights()
  assert.deepEqual(errors, [])
  console.log('PASS')
} catch (error) {
  console.error(errors)
  const page = browser.contexts().at(-1)?.pages().at(-1)
  await page?.screenshot({ path: 'proof/missions-error.jpg' })
  throw error
} finally {
  await browser.close()
}
