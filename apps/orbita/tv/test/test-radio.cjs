const assert = require('node:assert/strict')
const path = require('node:path')
const lines = require('../../src/lines.json')
const { chromium } = require('playwright')

async function test() {
  const b = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.text().includes('Orbita radio')) errors.push(m.text())
    })
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url())
      return u.hostname === 'appassets.androidplatform.net'
        ? r.fulfill({ path: path.resolve(process.env.TV_DIST || '.local/tv-dist', '.' + u.pathname) })
        : r.abort()
    })
    await p.addInitScript(() => {
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (target, ...args) {
        if (this instanceof AudioBufferSourceNode && target === window.tvGame?.audio.mixer?.master) {
          window.probe = this.context.createAnalyser()
          connect.call(this, probe)
        }
        return connect.call(this, target, ...args)
      }
    })
    const key = (k) =>
      p.evaluate((k) => {
        tvKey(k, true)
        tvKey(k, false)
      }, k)
    const wait = (cue) =>
      p.waitForFunction(
        (cue) => {
          const banner = document.querySelector('#tv-radio')
          return cue ? !banner.hidden && banner.dataset.cue === cue : banner.hidden
        },
        cue,
        { timeout: 8500 },
      )
    await p.goto('https://appassets.androidplatform.net/index.html')
    await key('ok')
    await wait('welcome')
    await p.screenshot({ path: 'proof/tv/welcome.png' })
    const peak = await p.evaluate(async () => {
      let high = 0
      for (let i = 0; i < 10; i++) {
        const a = new Float32Array(probe.fftSize)
        probe.getFloatTimeDomainData(a)
        for (const x of a) high = Math.max(high, Math.abs(x))
        await new Promise((resolve) => setTimeout(resolve, 55))
      }
      return high
    })
    assert.ok(peak > 0.02)
    await wait('link')
    assert.ok(await p.evaluate(() => tvGame.audio.mixer.bed.gain.value < 0.7))
    await key('ok')
    await wait('checks')
    await key('circle')
    await wait(null)
    await key('auto')
    await key('ok')
    for (let n = 10; n > 0; n--) {
      await wait('count' + n)
      const current = await p.evaluate(() => [
        Math.ceil(-tvGame.flight.time),
        Number(document.querySelector('.countdown span').textContent),
        probe.context.state,
      ])
      assert.deepEqual(current, [n, n, 'running'])
      if (n === 7) {
        await key('menu')
        await wait(null)
        const time = await p.evaluate(() => tvGame.flight.time)
        await p.waitForTimeout(1100)
        assert.equal(await p.evaluate(() => tvGame.flight.time), time)
        await key('menu')
      }
    }
    await wait('liftoff')
    assert.equal(await p.evaluate(() => tvGame.flight.phase), 'ascent')
    await wait('ascent')
    await p.screenshot({ path: 'proof/tv/liftoff.png' })
    await key('menu')
    await wait(null)
    await key('menu')
    await key('auto')
    await wait('manual')
    await p.evaluate(() => tvGame.command('audio'))
    await wait(null)
    await p.evaluate(() => tvGame.command('audio'))
    const levels = await p.evaluate(async (keys) => {
      const values = []
      for (const key of keys) {
        const ctx = tvGame.audio.mixer.ctx
        const res = await fetch('/voice/' + key + '.mp3')
        const audio = await ctx.decodeAudioData(await res.arrayBuffer())
        const a = audio.getChannelData(0)
        let energy = 0
        for (const x of a) energy += x * x
        values.push(Math.sqrt(energy / a.length))
      }
      return values
    }, Object.keys(lines))
    assert.ok(Math.min(...levels) > 0.01)
    await p.evaluate(() => tvGame.setMenu('settings'))
    await p.locator('label').filter({ hasText: 'ЦУП и комментатор' }).getByRole('switch').click()
    await p.reload()
    await key('ok')
    await p.waitForFunction(() => !!window.tvGame)
    assert.deepEqual(await p.evaluate(() => [tvGame.radio, tvGame.sound]), [false, true])
    await key('auto')
    await key('ok')
    await p.waitForTimeout(350)
    assert.ok(
      await p.evaluate(
        () => tvGame.flight.phase === 'countdown' && document.querySelector('#tv-radio').hidden,
      ),
    )
    await p.evaluate(() => {
      tvGame.command('home')
      tvGame.toggleRadio()
    })
    await p.waitForTimeout(150)
    for (const speed of [2, 4, 8]) {
      await p.evaluate((speed) => {
        window.calls = []
        const banner = document.querySelector('#tv-radio')
        window.listen = new MutationObserver(() => calls.push(banner.dataset.cue))
        listen.observe(banner, { attributes: true, attributeFilter: ['data-cue'] })
        tvGame.automatic = true
        tvGame.command('start')
        tvGame.setSpeed(speed)
      }, speed)
      await wait('liftoff')
      const actual = await p.evaluate(() => {
        listen.disconnect()
        tvGame.command('home')
        return calls
      })
      assert.deepEqual(actual, [
        ...Array.from({ length: 10 }, (_, i) => 10 - i)
          .filter((n) => n % speed === 0)
          .map((n) => 'count' + n),
        'liftoff',
      ])
      await wait(null)
    }
    assert.deepEqual(errors, [])
    console.log('PASS', {
      clips: levels.length,
      peak,
      minRms: Math.min(...levels),
      maxRms: Math.max(...levels),
    })
  } finally {
    await b.close()
  }
}
test().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
