import { chromium } from 'playwright'
import path from 'node:path'
import assert from 'node:assert/strict'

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
try {
  await p.goto(page + '/index.html?profile=1&benchmark=1')
  await p.waitForFunction(() => !!window.tvGame, null, { polling: 50, timeout: 5000 })
  const results = await p.evaluate(() => {
    const g = window.tvGame
    const rates = {}
    function draw() {
      stepFrame(0.2)
      const f = g.flight
      if (!f) return
      if (f.time > 0 && f.time < 6) rates.start = g.speed
      if (f.time > 143 && f.time < 148) rates.booster = g.speed
      if (f.time > 220 && f.time < 228) rates.train = g.speed
      if (f.time > 350 && f.time < 355) rates.ship = g.speed
    }
    for (let i = 0; i < 80 && !g.flight; i++) draw()
    if (!g.flight) throw Error('no test launch')
    for (let i = 0; i < 800 && !g.flight.done; i++) {
      draw()
      for (let k = 0; k < 3 && !g.flight.done; k++) {
        tvFrame(g, 0.2)
        g.tick(0.2)
      }
    }
    return {
      rates,
      phase: g.flight.phase,
      released: g.flight.starship.released,
      entries: localStorage.length,
    }
  })
  assert.equal(results.phase, 'caught')
  assert.equal(results.released, 26)
  assert.deepEqual(results.rates, { start: 1, booster: 1, train: 8, ship: 1 })
  assert.equal(results.entries, 0)
  assert.deepEqual(errors, [])
  console.log('PASS TV benchmark', results)
} finally {
  await b.close()
}
