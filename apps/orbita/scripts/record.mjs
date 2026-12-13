// Capture the real application at a fixed frame interval even on a slow GPU.
// Browser input drives all scene changes. The Web Audio mixer uses the same
// frame clock to render the game's own sound, with no microphone or desktop use.
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, open } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { enterCockpit } from '../tests/enter-cockpit.mjs'

const sampleRate = 48000,
  fps = 25,
  trial = process.argv.includes('--trial'),
  starship = process.argv.includes('--starship'),
  onlyReturn = process.argv.includes('--return')
const out = starship
  ? 'proof/starship.mp4'
  : trial
    ? 'proof/trial.mp4'
    : onlyReturn
      ? 'proof/dragon.mp4'
      : 'proof/orbita.mp4'
await mkdir('.local', { recursive: true })
await mkdir('proof', { recursive: true })
const browser = await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true })
const cdp = await page.context().newCDPSession(page)
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
page.on('requestfailed', (r) => errors.push(r.url().slice(0, 90)))
const rawVideo = starship ? '.local/starship-frames.mp4' : '.local/frames.mp4'
const rawAudio = starship ? '.local/starship-sound.pcm' : '.local/sound.pcm'
const frames = spawn(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    '-an',
    '-vcodec',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '17',
    '-pix_fmt',
    'yuv420p',
    rawVideo,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
)
const finished = once(frames, 'close')
const sound = await open(rawAudio, 'w')
try {
  await page.addInitScript(
    ({ fps, sampleRate }) => {
      const raf = new Map()
      let next = 1,
        start,
        seconds = 0,
        mixer
      window.requestAnimationFrame = (cb) => {
        raf.set(++next, cb)
        return next
      }
      window.cancelAnimationFrame = (id) => raf.delete(id)
      window.nextVideoFrame = (n) => {
        start ??= performance.now()
        seconds = n / fps
        const callbacks = Array.from(raf.values())
        raf.clear()
        for (const cb of callbacks) cb(start + seconds * 1000)
      }
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, 142 * sampleRate, sampleRate)
          mixer = this
        }
        get currentTime() {
          return seconds
        }
        get state() {
          return 'running'
        }
        resume() {
          return Promise.resolve()
        }
      }
      window.exportSound = async (count) => {
        const buffer = await mixer.startRendering()
        const left = buffer.getChannelData(0),
          right = buffer.getChannelData(1)
        for (let start = 0; start < count; start += 12000) {
          const part = new Int16Array(2 * Math.min(12000, count - start))
          const pcm = (n) => Math.round(32767 * Math.min(1, Math.max(-1, n)))
          for (let i = 0; i < part.length / 2; i++) {
            part[i * 2] = pcm(left[start + i])
            part[i * 2 + 1] = pcm(right[start + i])
          }
          await window.writeSamples(btoa(String.fromCharCode(...new Uint8Array(part.buffer))))
        }
      }
    },
    { fps, sampleRate },
  )
  await page.exposeFunction('writeSamples', async (data) => {
    await sound.write(Buffer.from(data, 'base64'))
  })
  await page.goto(pathToFileURL('dist/Орбита.html').href, { waitUntil: 'networkidle' })
  await enterCockpit(page)
  await page.evaluate(() => window.nextVideoFrame(0))
  const press = async (keys) => {
    for (const key of keys.split(' ')) await page.keyboard.press(key)
  }
  let frame = 0
  const mark = async (title) => {
    console.log(new Date().toISOString(), frame, title, await page.locator('.status').textContent())
    assert.deepEqual(errors, [])
  }
  const hold = async (seconds, move) => {
    const count = Math.round(seconds * fps)
    for (let i = 1; i <= count; i++) {
      if (move) await move(0.5 - 0.5 * Math.cos((Math.PI * i) / count))
      await page.evaluate((n) => window.nextVideoFrame(n), ++frame)
      const capture = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 94,
        fromSurface: true,
      })
      if (!frames.stdin.write(Buffer.from(capture.data, 'base64'))) await once(frames.stdin, 'drain')
      if (frame % (fps * 4) === 0) await mark('полёт')
    }
  }
  let x = 640,
    y = 258
  const turn = async (tx, ty, time) => {
    await hold(time, (t) => page.mouse.move(Math.round(x + (tx - x) * t), Math.round(y + (ty - y) * t)))
    x = tx
    y = ty
  }
  await mark('готово')
  await page.mouse.move(x, y)
  await press('v')
  await hold(0.92)
  if (starship) {
    await press('ArrowLeft p')
    await hold(1.44)
    assert.equal(await page.locator('main').getAttribute('data-vehicle'), 'starship')
    await press('Space t t')
    await hold(5)
    await mark('Старбейз')
    await press('t')
    await hold(5.6)
    await press('t t t')
    await hold(1.4)
    await mark('разделение')
    await press('t')
    await hold(9.52)
    await press('t t t')
    await hold(3.8)
    await mark('захват Super Heavy')
    await press('t')
    await hold(6.8)
    await press('t t t')
    await hold(2.4)
    await page.screenshot({ path: 'proof/starship.png' })
    await press('t')
    await hold(4.12)
    await mark('Starlink V3')
    await hold(7)
    await mark('вход в атмосферу')
    await hold(4.4)
    await press('t t t')
    await hold(2.8)
    await press('t t t')
    await hold(6.6)
    await mark('захват Starship')
    assert.equal(await page.locator('main').getAttribute('data-phase'), 'caught')
    assert.equal(await page.locator('.ss-goals [data-done=true]').count(), 3)
  } else if (onlyReturn) {
    const box = await page.locator('.from-orbit').boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await hold(2.36)
    await mark('с орбиты')
  } else {
    await press('l')
    await page.locator('main[data-captured=true]').waitFor({ state: 'attached', timeout: 3000 })
    await hold(0.28)
    await turn(1148, 252, 1.56)
    await mark('правый борт')
    if (!trial) {
      await hold(0.52)
      await turn(1592, 259, 1.68)
      await hold(0.68)
      await turn(2039, 258, 1.52)
      await hold(0.6)
      await turn(2544, 258, 1.64)
      await mark('360°')
      await hold(0.44)
      await turn(2544, 650, 1.2)
      await hold(1.48)
      await turn(2544, 258, 1.16)
      await turn(2544, -87, 1.12)
      await hold(0.68)
      await press('n')
      await hold(0.84)
      await press('n')
      await hold(0.64)
      await mark('верхний пульт')
      await turn(2544, 258, 1.04)
      await press('l')
      await hold(0.6)
      await press('k')
      await hold(0.8)
      await page.mouse.wheel(0, -125)
      await hold(0.8)
      await press('r p')
      await hold(0.68)
      await press('Space t')
      await mark('отсчёт')
      await hold(2.28)
      await press('k')
      await hold(3.2)
      await press('c')
      await hold(2.8)
      await press('t t')
      await hold(1.56)
      await press('c c c')
      await mark('подъём')
      await hold(3.36)
      await press('k')
      await hold(2)
      await press('k c')
      await hold(1.12)
      await press('t t')
      await mark('разделение')
      await hold(5.52)
      await press('b t t t')
      await mark('возврат')
      await hold(2.4)
      await press('m')
      await hold(2.48)
      await press('m')
      await hold(1.36)
      await press('c c c')
      await hold(3.6)
      await press('t t')
      await mark('площадка')
      await hold(7.8)
      await press('t t')
      await hold(2.36)
      await press('c')
      await hold(1.88)
      await press('t t')
      await mark('отделение')
      await hold(9.08)
      await mark('на орбите')
      assert.ok(await page.getByText('Экипаж на орбите', { exact: true }).isVisible())
      await press('p c c c')
      await page.mouse.move(640, 258)
      await hold(1.4)
      await press('l')
      await page.locator('main[data-captured=true]').waitFor({ state: 'attached', timeout: 3000 })
      await hold(0.24)
      x = 640
      y = 258
      await turn(1165, 254, 1.8)
      await hold(1.72)
      await mark('иллюминатор')
      await turn(640, 258, 1.6)
      await press('l c')
      await hold(2.28)
      await mark('свободный обзор')
      assert.ok(await page.getByText('Экипаж на орбите', { exact: true }).isVisible())
    }
  }
  if (!trial && !starship) {
    await press('Space p')
    await hold(3.64)
    await mark('сброс отсека')
    await press('t t')
    await hold(2.8)
    await press('m')
    await hold(2.24)
    await press('m')
    await hold(4)
    await mark('вход в атмосферу')
    await press('t t t')
    await hold(3.52)
    await press('c c c')
    await hold(2.4)
    await mark('пик нагрева')
    await press('k')
    await hold(2.08)
    await press('k c t')
    await hold(5.92)
    await mark('раскрытие тормозных')
    await press('t t')
    await hold(3.4)
    await press('t t')
    await hold(3.52)
    await press('t t')
    await hold(4.48)
    await mark('основные парашюты')
    await press('t t t')
    await hold(4.24)
    await press('t t')
    await hold(3.2)
    await mark('приводнение')
    await hold(3.12)
    await press('c c c')
    await hold(2.28)
    await mark('на воде')
    assert.equal(await page.locator('main').getAttribute('data-phase'), 'splashdown')
  }
  await page.evaluate((n) => window.exportSound(n), Math.round((frame * sampleRate) / fps))
  await mark('звук')
} finally {
  await sound.close()
  frames.stdin.end()
  await browser.close()
  const [code] = await finished
  assert.equal(code, 0)
}
execFileSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    rawVideo,
    '-f',
    's16le',
    '-ar',
    String(sampleRate),
    '-ac',
    '2',
    '-i',
    rawAudio,
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    '-shortest',
    out,
  ],
  { stdio: 'inherit' },
)
console.log(out)
