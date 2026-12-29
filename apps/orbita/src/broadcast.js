import lines from './lines.json'

const banner = document.createElement('div')
banner.id = 'tv-radio'
banner.hidden = true
const role = document.createElement('strong')
const text = document.createElement('span')
banner.append(role, text)
if (window.tvReady) document.body.append(banner)

let playing,
  last,
  introduction = 0
const launchKeys = ['liftoff', ...Array.from({ length: 10 }, (_, i) => 'count' + (10 - i))]
const launchBuffers = new Map()
async function decode(ctx, key) {
  const response = await fetch(import.meta.env.BASE_URL + 'voice/' + key + '.mp3')
  if (!response.ok) throw Error('HTTP ' + response.status)
  return ctx.decodeAudioData(await response.arrayBuffer())
}

function preloadLaunch(ctx) {
  for (const key of launchKeys) {
    const request = decode(ctx, key)
    launchBuffers.set(key, request)
    request.catch(() => launchBuffers.delete(key))
  }
}

function stop() {
  const clip = playing
  if (!clip) return
  playing = null
  banner.hidden = true
  clearTimeout(clip.timer)
  clip.source?.stop()
  clip.source?.disconnect()
  clip.mix.bed.gain.setTargetAtTime(1, clip.mix.ctx.currentTime, 0.18)
}
window.addEventListener('tv-silence', stop)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop()
})

async function say(mix, key, priority) {
  if (!lines[key] || (playing && playing.priority >= priority && priority < 3)) return
  stop()
  const clip = { mix, key, priority }
  playing = clip
  try {
    const [speaker, line] = lines[key]
    if (!window.tvVoice) {
      display(speaker, line, key)
      clip.timer = setTimeout(
        () => {
          if (playing !== clip) return
          stop()
          if (key === 'welcome') introduction = 2
        },
        launchKeys.includes(key) ? 900 : Math.max(1900, line.length * 54),
      )
      return
    }
    const buffer = await (launchBuffers.get(key) || decode(mix.ctx, key))
    if (playing !== clip) return
    const source = mix.ctx.createBufferSource()
    clip.source = source
    source.buffer = buffer
    source.connect(mix.master)
    source.onended = () => {
      if (playing !== clip) return
      clip.source = null
      source.disconnect()
      stop()
      if (key === 'welcome') introduction = 2
      if (key === 'liftoff' && last.phase === 'ascent') say(mix, 'ascent', 2)
    }
    mix.bed.gain.setTargetAtTime(0.32, mix.ctx.currentTime, 0.05)
    source.start(mix.ctx.currentTime + (launchKeys.includes(key) ? 0 : 0.045))
    display(speaker, line, key)
  } catch (error) {
    if (playing === clip) stop()
    console.warn('Orbita radio', key, error)
  }
}

function display(speaker, line, key) {
  role.textContent = speaker
  text.textContent = line
  banner.dataset.channel = speaker
  banner.dataset.cue = key
  banner.hidden = false
}

function cue(s, p, speed) {
  if (s.phase === 'countdown') {
    const n = Math.ceil(-s.time)
    if (p?.flight === s && Math.ceil(-p.time) === n) return []
    return n % speed === 0 ? ['count' + n, 3] : []
  }
  if (p?.flight === s && p.phase === 'countdown' && s.phase === 'ascent') return ['liftoff', 3]
  if (!p || p.flight !== s) return [s.phase, 3]
  if (s.phase !== p.phase) return [s.phase, 3]
  if (s.phase === 'failed' || s.done) return []
  if (s.starship) {
    const q = s.starship
    if (s.booster.status !== p.booster && s.booster.status === 'landed') return ['starLocks', 3]
    if (s.booster.status !== p.booster && s.booster.status === 'lost') return ['starLost', 3]
    if (s.stage !== p.stage) return ['starSplit', 3]
    if (p.released < 13 && q.released >= 13) return ['starTrain', 2]
    if (p.met < 58 && q.met >= 58) return ['starMaxQ', 2]
    if (p.met < 370 && q.met >= 370 && s.booster.status === 'returning') return ['starReturn', 2]
    if (s.focus !== p.focus && s.focus === 'booster') return ['starBoost', 2]
    if (s.focus !== p.focus && s.focus === 'ship' && p.booster === 'landed') return []
    if (q.splitAt > 0 && s.phase === 'ascent' && s.auto === p.auto) return []
  }
  if (s.booster.status !== p.booster && ['landed', 'lost'].includes(s.booster.status))
    return [s.booster.status, 2]
  if (s.stage !== p.stage) return [p.side ? 'side' : 'stage', 3]
  if (p.side && !s.sideBoosters) return ['side', 2]
  if (p.fairing && !s.fairing) return ['fairing', 2]
  if (!p.ready && s.stageReady && !s.auto && s.focus === 'ship') return ['separate', 3]
  if (s.focus !== p.focus) return [s.focus, 2]
  if (s.auto !== p.auto) return [s.auto ? 'auto' : 'manual', 3]
  if (speed > 2) return []
  if (s.phase === 'ascent') {
    if (s.altitude >= 100 && p.altitude < 100) return ['space', 2]
    if (s.speed >= 1000 && p.velocity < 1000) return ['fast', 1]
    if (p.time < 8 && s.time >= 8 && !s.auto) return ['course', 1]
    if (p.time < 17 && s.time >= 17) return ['sky', 1]
    if (p.altitude < 12 && s.altitude >= 12 && s.stage === 1 && !s.stageReady) return ['clouds', 1]
    if (s.booster.status === 'returning' && p.fuel > 0.92 && s.fuel <= 0.92) return ['returning', 1]
    if (p.progress < 0.7 && s.progress >= 0.7) return ['horizon', 1]
    if (p.progress < 0.92 && s.progress >= 0.92) return ['final', 1]
  }
  if (s.phase === 'entry' && !s.auto && p.altitude > 70 && s.altitude <= 70) return ['roll', 1]
  if (s.phase === 'main' && p.altitude > 0.15 && s.altitude <= 0.15) return ['water', 1]
  return []
}

export function broadcast(game) {
  const s = game.flight
  const p = last
  const mix = game.audio.mixer
  const checks = game.checks.every(Boolean)
  const menu = game.menu
  last = {
    flight: s,
    phase: s?.phase,
    time: s?.time,
    auto: s?.auto,
    focus: s?.focus,
    booster: s?.booster.status,
    altitude: s?.altitude,
    velocity: s?.speed,
    stage: s?.stage,
    side: s?.sideBoosters,
    ready: s?.stageReady,
    fairing: s?.fairing,
    progress: s?.progress,
    fuel: s?.fuel,
    menu,
    checks,
    playback: game.playback,
    id: game.id,
    met: s?.starship?.met,
    released: s?.starship?.released,
  }
  if (
    !game.sound ||
    !game.radio ||
    !mix ||
    mix.ctx.state !== 'running' ||
    document.hidden ||
    game.playback ||
    (menu && menu !== 'check')
  ) {
    stop()
    return
  }
  if (window.tvVoice && !launchBuffers.size) preloadLaunch(mix.ctx)
  if (menu === 'check') {
    introduction = 3
    if (p?.menu !== 'check') say(mix, game.id === 'starship' ? 'starCheck' : 'checks', 3)
    else if (checks && !p.checks) say(mix, 'ready', 3)
    return
  }
  if (!s) {
    if (p?.flight || p?.menu === 'check') stop()
    if (game.id === 'starship' && p?.id !== game.id) {
      introduction = 3
      say(mix, 'starLaunch', 3)
      return
    }
    if (playing?.key === 'starLaunch' && game.id !== 'starship') stop()
    if (!introduction || introduction === 2) {
      say(mix, introduction ? 'link' : 'welcome', 1)
      introduction++
    }
    return
  }
  introduction = 3
  const [key, priority] = cue(s, p, game.speed)
  if (key) say(mix, key, priority)
}
