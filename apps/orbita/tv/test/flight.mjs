import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const root = path.resolve(process.env.TV_PROOF || 'proof/tv')
await mkdir(root, { recursive: true })
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
const size = Number(process.env.SIZE || '1280')
const p = await b.newPage({ viewport: { width: size, height: Math.round((size * 9) / 16) } })
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message.slice(0, 330))
})
p.on('console', (e) => {
  if (
    e.type() === 'error' ||
    (/THREE|WebGL/i.test(e.text()) && e.type() === 'warning' && !/ReadPixels/.test(e.text()))
  ) {
    if (e.type() === 'error') errors.push(e.text())
    console.log(e.text().slice(0, 650))
  }
})
const page = 'https://appassets.androidplatform.net'
await p.route('**/*', (r) => {
  const u = new URL(r.request().url())
  return u.origin === page
    ? r.fulfill({ path: path.resolve(process.env.TV_DIST || '.local/tv-dist', '.' + u.pathname) })
    : r.abort()
})
await p.addInitScript(() => {
  let time
  const raw = performance.now.bind(performance)
  performance.now = () => time ?? raw()
  const queue = new Map()
  let token = 0
  window.requestAnimationFrame = (fn) => {
    queue.set(++token, fn)
    return token
  }
  window.cancelAnimationFrame = (id) => queue.delete(id)
  window.stepFrame = (delta) => {
    time ??= performance.now()
    time += delta * 1000
    const draw = [...queue.values()]
    queue.clear()
    for (const step of draw) step(time)
  }
  window.send = (k) => {
    window.tvKey(k, true)
    window.tvKey(k, false)
  }
})
async function snap(label) {
  await p.waitForTimeout(65)
  const info = await p.evaluate(() => {
    const g = window.tvGame
    return [g?.menu, g?.view, g?.flight?.phase, g?.flight?.time, g?.flight?.starship?.released].join(' ')
  })
  console.log(label, info)
  await p.screenshot({ path: path.join(root, label + '.jpg'), quality: 94, timeout: 15000 })
  assert.deepEqual(errors, [])
}
async function frame(dt = 0.02) {
  await p.evaluate((dt) => window.stepFrame(dt), dt)
}
async function readEvents(menu) {
  await p.waitForFunction((menu) => tvGame.menu === menu && document.querySelector('.events'), menu, {
    polling: 40,
  })
  const info = await p.evaluate((menu) => {
    const list = document.querySelector('.events')
    for (let i = 0; i < 10 && document.activeElement !== list; i++) send(menu === 'report' ? 'up' : 'down')
    const focus = document.activeElement
    const bottom = list.scrollHeight - list.clientHeight
    const start = list.scrollTop
    for (let n = 0; n < 40 && list.scrollTop < bottom - 1; n++) send('down')
    const last = list.scrollTop
    const stayed = focus === document.activeElement
    for (let n = 0; n < 40 && list.scrollTop > 1; n++) send('up')
    const back = list.scrollTop
    send('right')
    return {
      start,
      bottom,
      last,
      back,
      stayed,
      moved: focus !== document.activeElement,
      selected: focus === list,
    }
  }, menu)
  assert.ok(info.selected, 'Event list must be reachable by remote')
  assert.ok(info.bottom > 0)
  assert.ok(info.last >= info.bottom - 1, menu + ' hides the last flight event')
  assert.equal(info.start, 0)
  assert.ok(info.back <= 1)
  assert.ok(info.stayed && info.moved, 'vertical scroll and horizontal focus must be independent')
}
try {
  await p.goto(page + '/index.html')
  await p.evaluate(() => window.send('ok'))
  await p.waitForFunction(() => window.tvGame !== undefined, null, { polling: 100, timeout: 15000 })
  await frame()
  await p.evaluate(() => {
    if (tvGame.id !== 'starship') window.send('left')
    if (tvGame.radio) tvGame.toggleRadio()
  })
  await frame()
  await p.waitForTimeout(550)
  await frame()
  await snap('00-select')
  await p.evaluate(() => {
    if (!tvGame.automatic) send('auto')
    send('ok')
  })
  await frame()
  await snap('01-start')
  const frames = [
    ['02-lift', 3.5],
    ['03-rise', 10],
    ['04-climb', 19],
    ['05-maxq', 29],
    ['06-hot', 52.8],
    ['07-split', 55.6],
    ['08-boost', 61],
    ['09-arc', 87],
    ['10-decel', 126],
    ['11-lower', 140],
    ['12-grab', 147.8],
    ['13-latched', 150.45],
    ['14-vacuum', 165],
    ['15-coast', 193],
    ['16-slot', 211],
    ['17-train', 221],
    ['18-wide', 242],
    ['19-twenty-six', 247],
    ['20-warp', 258],
    ['21-burn', 269],
    ['22-entry', 303],
    ['23-belly', 329],
    ['24-flip', 345],
    ['25-landing', 354.7],
    ['26-locked', 358.8],
  ]
  for (const [label, time] of frames) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(label.slice(0, 2))) continue
    await p.evaluate((time) => {
      const g = tvGame
      while (!g.flight.done && g.flight.time < time - 0.22) g.tick(Math.min(0.2, time - 0.1 - g.flight.time))
      stepFrame(Math.max(0.02, Math.min(0.2, time - g.flight.time)))
      g.changed()
    }, time)
    await snap(label)
  }
  if (!process.env.ONLY) {
    assert.equal(await p.evaluate(() => tvGame.flight.phase), 'caught')
    await p.evaluate(() => send('ok'))
    await frame()
    await p.waitForTimeout(200)
    await snap('27-report')
    await writeFile(
      path.join(root, 'flight.json'),
      await p.evaluate(() => JSON.stringify(tvGame.history[0], null, 2)),
    )
    await readEvents('report')
    await p.evaluate(() => {
      send('back')
      tvGame.setMenu('history')
    })
    await p.locator('.history button').first().waitFor()
    await p.evaluate(() => {
      for (let i = 0; i < 4 && !document.activeElement.closest('.history'); i++) send('right')
      send('ok')
    })
    await readEvents('history')
    console.log('PASS scroll in report and history, horizontal button navigation')
  }
} finally {
  await b.close()
}
