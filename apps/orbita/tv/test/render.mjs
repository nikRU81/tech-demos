import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import path from 'node:path'
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
const url = 'https://appassets.androidplatform.net'
await p.route('**/*', (r) =>
  r.fulfill({
    path: path.resolve(process.env.TV_DIST || '.local/tv-dist', '.' + new URL(r.request().url()).pathname),
  }),
)
p.on('pageerror', (err) => console.error(err))
await p.addInitScript(() => {
  const f = []
  const descriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')
  window.sizes = []
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
    ...descriptor,
    set(value) {
      if (this.parentElement?.classList.contains('game')) window.sizes.push(value)
      descriptor.set.call(this, value)
    },
  })
  window.requestAnimationFrame = (fn) => f.push(fn)
  let now = 0
  window.step = (ms = 16.666) => {
    if (!now) now = performance.now()
    now += ms
    window.log = { calls: 0, triangles: 0, uploads: 0, buffer: 0 }
    const start = performance.now()
    f.splice(0).forEach((fn) => fn(now))
    const c = document.querySelector('canvas')
    return {
      view: tvGame.view,
      id: tvGame.id,
      dt: Math.round(performance.now() - start),
      w: c?.width,
      ...window.log,
    }
  }
  const brush = CanvasRenderingContext2D.prototype
  window.paints = 0
  for (const method of ['fillRect', 'fill', 'putImageData']) {
    const source = brush[method]
    brush[method] = function (...args) {
      window.paints++
      return source.apply(this, args)
    }
  }
  const proto = WebGL2RenderingContext.prototype
  const upload = proto.texSubImage2D
  window.earth = []
  proto.texSubImage2D = function (...args) {
    const image = args.at(-1)
    if (image instanceof HTMLImageElement && image.src.endsWith('.jpg')) {
      earth.push({
        name: image.src.split('/').pop(),
        w: image.naturalWidth,
        h: image.naturalHeight,
        t: window.tvGame?.flight?.time ?? -10,
      })
    }
    return upload.apply(this, args)
  }
  const link = proto.linkProgram
  window.programs = 0
  proto.linkProgram = function (...args) {
    window.programs++
    return link.apply(this, args)
  }
  for (const method of [
    'drawArrays',
    'drawElements',
    'drawElementsInstanced',
    'drawArraysInstanced',
    'bufferData',
    'texImage2D',
  ]) {
    const orig = proto[method]
    proto[method] = function (...args) {
      if (window.log) {
        if (method === 'bufferData') log.buffer += args[1].byteLength || 0
        else if (method === 'texImage2D') log.uploads++
        else {
          log.calls++
          const n =
            (method.includes('Arrays') ? args[2] : args[1]) * (method.includes('Instanced') ? args.at(-1) : 1)
          if (args[0] === this.TRIANGLES) log.triangles += n / 3
        }
      }
      return orig.apply(this, args)
    }
  }
  window.send = (k) => {
    tvKey(k, true)
    tvKey(k, false)
  }
})
try {
  await p.goto(url + '/index.html')
  await p.evaluate(() => send('ok'))
  await p.waitForFunction(() => window.tvGame !== undefined, null, { polling: 60, timeout: 14000 })
  await p.waitForFunction(
    () => {
      step()
      return earth.length >= 3
    },
    null,
    { polling: 50, timeout: 14000 },
  )
  const result = await p.evaluate(() => {
    window.programs = 0
    tvGame.command('return')
    const dragon = []
    if (!tvGame.flight.auto) send('auto')
    for (const t of [0, 22, 34, 61, 102, 113, 121, 143, 160]) {
      while (!tvGame.flight.done && tvGame.flight.time < t - 0.2) tvGame.tick(0.2)
      const frame = step(100)
      dragon.push([tvGame.flight.phase, programs, frame.triangles])
    }
    tvGame.command('home')
    step()
    send('left')
    step()
    const cabin = step()
    if (!tvGame.automatic) send('auto')
    send('ok')
    step()
    const render = {}
    sizes.length = 0
    window.programs = 0
    for (const [label, t] of [
      ['pad', -8],
      ['start', 0.5],
      ['climb', 26],
      ['split', 55],
      ['catch', 148],
      ['orbit', 216],
      ['return', 311],
      ['landing', 357.6],
    ]) {
      while (!tvGame.flight.done && tvGame.flight.time < t - 0.2) tvGame.tick(0.2)
      step(100)
      render[label] = step(100)
    }
    for (let i = 0; i < 28; i++) step(100)
    tvGame.camera('pilot')
    const back = step()
    return { cabin, render, sizes, back, programs, paints, earth, dragon }
  })
  console.log(JSON.stringify(result))
  assert.equal(result.cabin.id, 'starship')
  assert.equal(result.render.start.view, 'chase')
  assert.ok(result.render.landing.calls > 0)
  assert.deepEqual(result.sizes, [], 'Switching scenes or frame rates recreated the drawing buffer')
  assert.ok(result.cabin.triangles < 185000, 'The TV submits too much hidden cabin geometry')
  if (process.env.CHECK_MAPS)
    assert.ok(result.paints < 24000, 'Repainting the entire thermal shield, coast or deck on the TV')
  assert.equal(result.programs, 0, 'A shader compiled during flight')
  assert.equal(result.dragon.at(-1)[0], 'splashdown')
  assert.equal(result.dragon.at(-1)[1], 0, 'A shader compiled while Crew Dragon returned')
  assert.equal(result.earth.length, 3, 'Expected three Earth map uploads')
  assert.ok(
    result.earth.every((m) => m.t < 0),
    'Earth maps first uploaded during ascent',
  )
  if (process.env.CHECK_MAPS)
    assert.ok(result.earth.reduce((n, m) => n + m.w * m.h, 0) < 5000000, 'TV texture budget exceeded')
  assert.ok(result.back.buffer < 2000000, 'Returning to the cockpit reuploads the whole interior')
} finally {
  await b.close()
}
