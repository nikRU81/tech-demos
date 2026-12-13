import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { enterCockpit } from './enter-cockpit.mjs'

const browser = await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: !process.env.GAME_URL })
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 260))
})
try {
  await mkdir('proof', { recursive: true })
  // Advance the game's own animation clock, retaining the fixed simulation
  // step. A full lap should be testable even on a software-rendered browser.
  await page.addInitScript(() => {
    const raf = new Map()
    let last = 0,
      start
    window.requestAnimationFrame = (cb) => {
      raf.set(++last, cb)
      return last
    }
    window.cancelAnimationFrame = (id) => raf.delete(id)
    window.nextTick = () => {
      start ??= performance.now()
      const callbacks = Array.from(raf.values())
      raf.clear()
      start += 196
      for (const cb of callbacks) cb(start)
    }
  })
  const advance = async (count) => {
    for (let i = 0; i < count; i++) await page.evaluate(() => window.nextTick())
  }
  const keys = async (s) => {
    for (const k of s.split(' ')) await page.keyboard.press(k)
  }
  const shot = async (n) => {
    await page.waitForTimeout(140)
    await advance(1)
    const photo = await page.screenshot({ path: 'proof/' + n + '.jpg', quality: 94 })
    assert.deepEqual(errors, [])
    console.log(n, await page.locator('.status').textContent())
    return photo
  }
  // Sample only the Earth visible through the forward window.
  const brightness = async (photo) =>
    page.evaluate(async (src) => {
      const img = new Image()
      img.src = 'data:image/jpeg;base64,' + src
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 280
      canvas.height = 45
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, -500, -326)
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
      let sum = 0
      for (let i = 0; i < data.length; i += 4) sum += data[i] * 0.21 + data[i + 1] * 0.72 + data[i + 2] * 0.07
      return (sum * 4) / data.length
    }, photo.toString('base64'))
  await page.goto(process.env.GAME_URL ?? pathToFileURL('dist/Орбита.html').href, {
    waitUntil: 'networkidle',
  })
  await enterCockpit(page)
  await advance(3)
  await keys('ArrowRight p Space t t t')
  await advance(200)
  const result = page.getByText('Миссия выполнена', { exact: true })
  assert.ok(await result.isVisible())
  const box = await page.getByText('Остаться на орбите', { exact: true }).boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await keys('t t t')
  await advance(5)
  const day = await brightness(await shot('orbit-day'))
  await keys('m')
  await advance(3)
  await shot('orbit-map')
  await keys('m')
  await advance(80)
  await shot('orbit-twilight')
  await advance(58)
  const night = await brightness(await shot('orbit-night'))
  await keys('m')
  await advance(3)
  await shot('orbit-map-night')
  await keys('m n')
  await page.mouse.move(103, 273)
  await advance(3)
  await shot('port-night')
  await keys('n r')
  await advance(102)
  await shot('orbit-dawn')
  await advance(83)
  const noon = await brightness(await shot('orbit-noon'))
  console.log('Яркость', { day, night, noon })
  assert.ok(day > night * 1.6 && noon > night * 1.6)
  await keys('Space')
  await advance(3)
  assert.ok(await result.isVisible())
  assert.deepEqual(errors, [])
  console.log('PASS orbit')
} finally {
  await browser.close()
}
