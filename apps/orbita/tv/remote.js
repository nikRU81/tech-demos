const style = document.createElement('style')
style.textContent = `
#tv-radio:not([hidden]) {
  position: fixed; top: 8.6vh; left: 50%; transform: translateX(-50%); z-index: 8;
  display: flex; align-items: center; gap: .9vw; max-width: 53vw; width: max-content;
  padding: .8vh 1vw; background: #051122eb; border: 1px solid #ffffff36;
  border-radius: .7vw; color: #f9fbff; pointer-events: none;
  font: 550 clamp(13px,1.35vw,25px)/1.28 system-ui;
}
#tv-radio strong {
  color: #65ffec; letter-spacing: .08em; font-size: .85em;
  border-right: 1px solid #ffffff44; padding-right: .9vw; white-space: nowrap;
}
#tv-radio[data-channel="ЭФИР"] strong { color: #ff9a84; }
#tv-radio strong:before { content: '● '; }
body:has(#tv-radio:not([hidden])) .game .notice { top: 18%; }
.dialog :focus { outline: 3px solid #65ffec !important; outline-offset: -3px; }
.dialog dt { min-width: 112px; }
.dialog kbd { white-space: nowrap; }
.dialog .events::before {
  content: 'События полёта    ↑ ↓';
  display: block; padding-bottom: .45em; color: #9cefe5;
  font: 550 13px/1.4 system-ui; white-space: pre;
}
@media (min-width: 900px) {
  .dialog[data-slot]:has(dl) { width: min(94vw, 1060px); gap: 12px; }
  .dialog dl { display: grid; grid-template-columns: 1fr 1fr; column-gap: 28px; }
  .dialog dl > div { font-size: 15px; }
  .dialog kbd { font-size: 14px; }
  .dialog dt { min-width: 125px; }
}
#tv-guide { position: fixed; bottom: 6%; left: 50%; transform: translateX(-50%);
  color: white; font: 500 1.55vw system-ui; background: #080b14dc; padding: 1vh 2vw;
  border-radius: 2rem; white-space: nowrap; z-index: 9999; pointer-events: none; }
#tv-guide[data-loading] { display:flex; align-items:center; gap:1vw; padding:1.6vh 2vw }
#tv-guide[data-loading]::before {
  content: ''; width: 1.3em; height: 1.3em; border-radius: 50%;
  border: 3px solid #56ead932; border-top-color: #65ffec;
  animation: spin-loader .85s linear infinite;
}
@keyframes spin-loader { to { transform: rotate(360deg) } }
`
document.head.append(style)
const guide = document.createElement('div')
guide.id = 'tv-guide'
guide.textContent =
  '× / OK   Играть     •     ← →   Ракета     •     △   Автопилот     •     Create   Управление'
document.body.append(guide)

function openCabin(play) {
  if (guide.hasAttribute('data-loading')) return
  guide.setAttribute('data-loading', '')
  guide.textContent = 'Загрузка кабины…'
  setTimeout(() => play.click(), 40)
}

function inDialog(box, key, game) {
  if (key === 'back' || key === 'menu' || (key === 'help' && game.menu === 'help')) {
    if (game.menu === 'report') game.command('home')
    else if (game.flight?.done && !game.observing && !game.playback) game.setMenu('report')
    else game.setMenu(null)
    return
  }
  if (!['up', 'down', 'left', 'right', 'ok'].includes(key)) return
  if (key === 'up' || key === 'down') {
    let list = document.activeElement?.closest('.events')
    if (game.menu === 'help' || game.menu === 'systems') list = box
    if (
      list &&
      (key === 'up' ? list.scrollTop > 1 : list.scrollTop + list.clientHeight < list.scrollHeight - 1)
    ) {
      if (list !== box) list.scrollIntoView({ block: 'nearest' })
      const step = Math.round(list.clientHeight * 0.65)
      list.scrollBy(0, key === 'up' ? -step : step)
      return
    }
  }
  const items = [...box.querySelectorAll('button:enabled,input:enabled,.events')].filter(
    (el) => el.getClientRects().length && (!el.matches('.events') || el.scrollHeight > el.clientHeight),
  )
  if (!items.length) return
  const index = items.indexOf(document.activeElement)
  const current = items[index]
  if (key === 'ok') {
    const target = current || items[0]
    const rect = target.getBoundingClientRect()
    const bounds = box.getBoundingClientRect()
    if (rect.bottom > bounds.bottom || rect.top < bounds.top) target.scrollIntoView({ block: 'nearest' })
    else target.click()
    return
  }
  if (current?.type === 'range' && ['left', 'right'].includes(key)) {
    if (key === 'left') current.stepDown()
    else current.stepUp()
    current.dispatchEvent(new Event('input', { bubbles: true }))
    return
  }
  const step = key === 'up' || key === 'left' ? -1 : 1
  const next = items[index < 0 ? 0 : (index + step + items.length) % items.length]
  if (next.matches('.events')) {
    next.tabIndex = 0
    next.setAttribute('aria-label', 'События полёта')
    next.setAttribute('role', 'region')
  }
  next.focus({ preventScroll: true })
  next.scrollIntoView({ block: 'nearest' })
}

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const stick = (x) => Math.sign(x) * clamp((Math.abs(x) - 0.16) / 0.84, 0, 1)
let pan = 0,
  tilt = 0,
  latched = false
function neutral(game) {
  pan = tilt = game.padSteer = game.padThrust = 0
}
window.tvAxes = (x, y, rx, ry, l2, r2) => {
  const game = window.tvGame
  if (!game) return
  const strength = Math.max(Math.abs(x), Math.abs(y))
  if (strength < 0.34) latched = false
  if (game.flight && !game.menu && strength > 0.65) latched = true
  if (game.menu || !game.flight) {
    neutral(game)
    if (!latched && strength > 0.65) {
      latched = true
      const direction = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down'
      window.tvKey(direction, true)
      window.tvKey(direction, false)
    }
    if (game.menu) return
  } else if (!game.playback) {
    game.padSteer = stick(x)
    game.padThrust = l2 || r2 ? r2 - l2 : -stick(y) || 0
  }
  pan = stick(rx)
  tilt = -stick(ry)
}
const params = new URLSearchParams(location.search)
let trial = params.get('profile') === '1' && params.get('benchmark') === '1'
let selectedAt = 0
if (trial)
  window.addEventListener('load', () => {
    const start = () => {
      if (!trial) return
      const play = document.querySelector('.title-screen button')
      if (!play) {
        setTimeout(start, 60)
        return
      }
      openCabin(play)
    }
    start()
  })

function trialFrame(game) {
  if (game.menu) {
    trial = false
    return
  }
  const flight = game.flight
  if (!flight) {
    if (game.clock > 1 && !selectedAt) {
      game.command('previous')
      if (!game.automatic) game.command('auto')
      selectedAt = game.clock
    }
    if (selectedAt && game.clock > selectedAt + 3) game.command('start')
    return
  }
  if (flight.done) {
    trial = false
    return
  }
  const t = flight.time
  const speed = t < 11 || (t > 135 && t < 151) || t >= 342 ? 1 : 8
  if (game.speed !== speed) game.setSpeed(speed)
}

window.tvFrame = (game, delta) => {
  if (trial) trialFrame(game)
  if (game.menu) return neutral(game)
  if (!pan && !tilt) return
  const pilot = game.view === 'pilot'
  const gain = (Math.min(delta, 0.1) * 2.4 * game.prefs.sensitivity) / 100
  const yaw = game.look.x + gain * pan * (game.view === 'chase' ? -1 : 1)
  game.lookAt(
    pilot ? Math.atan2(Math.sin(yaw), Math.cos(yaw)) : clamp(yaw, -12, 12),
    clamp(game.look.y + gain * tilt * 0.76, pilot ? -1.35 : -1.25, pilot ? 1.31 : 1.28),
  )
}
window.tvPause = () => {
  window.dispatchEvent(new Event('tv-silence'))
  latched = false
  if (window.tvGame) {
    neutral(window.tvGame)
    window.tvGame.blur()
  }
}
let openHelp = false
window.tvKey = (key, down) => {
  if (down) trial = false
  const game = window.tvGame
  const arrow = ['up', 'down', 'left', 'right'].includes(key)
  if (!down) {
    if (game && arrow) game.hold(key, false)
    return true
  }
  if (!game) {
    if (key === 'back') return false
    if (key === 'ok' || key === 'help') {
      const play = document.querySelector('.title-screen button')
      if (play) {
        openHelp = key === 'help'
        openCabin(play)
      }
    }
    return true
  }
  const dialog = document.querySelector('[role="dialog"]')
  if (key === 'circle') key = game.menu ? 'back' : 'menu'
  if (game.menu) {
    if (key === 'ok' && game.menu === 'pause' && !game.flight && document.activeElement?.id === 'tv-exit')
      return false
    if (dialog) inDialog(dialog, key, game)
  } else if (key === 'menu') game.setMenu('pause')
  else if (key === 'help') game.setMenu('help')
  else if (['auto', 'camera', 'map', 'speed', 'focus', 'resetLook', 'overhead'].includes(key))
    game.command(key)
  else if (key === 'back') {
    if (game.flight) game.setMenu('pause')
    else return false
  } else if (!game.menu) {
    if (key === 'ok') game.command('action')
    else if (game.playback && (key === 'left' || key === 'right')) {
      game.seek(clamp(game.flight.time + (key === 'left' ? -5 : 5), game.startTime, game.duration))
      game.changed()
    } else if (game.flight && arrow) game.hold(key, true)
    else if (key === 'up') game.command('auto')
    else if (key === 'down') game.setMenu('settings')
    else if (arrow) game.command(key === 'left' ? 'previous' : 'next')
  }
  if (game.menu) neutral(game)
  return true
}
window.tvReady = (game) => {
  if (window.tvGame === game) return
  window.tvGame = game
  requestAnimationFrame(() => guide.remove())
  let lastMenu
  const observer = new MutationObserver(() => {
    const box = document.querySelector('[role="dialog"]')
    const changed = lastMenu !== game.menu
    lastMenu = game.menu
    if (
      !box ||
      !game.menu ||
      (!changed &&
        box.contains(document.activeElement) &&
        document.activeElement.matches('button:enabled,input:enabled,.events'))
    )
      return
    const target =
      box.querySelector('.current:enabled,.mission-list button[aria-pressed=true]') ||
      box.querySelector('button.launch:enabled') ||
      box.querySelector('button:enabled,input:enabled')
    target?.focus({ preventScroll: true })
    if (['help', 'systems'].includes(game.menu)) box.scrollTop = 0
    else target?.scrollIntoView({ block: 'nearest' })
  })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled'],
  })
  if (openHelp) game.setMenu('help')
}
