import { tv } from './platform'
import {
  act,
  advance,
  createFlight,
  createReturnFlight,
  guidance,
  succeeded,
  switchFocus,
  toggleAuto,
  type Flight,
  type VehicleId,
} from './flight'
import { catalog, demo, ids, views, type View } from './catalog'
import { GameAudio } from './audio'
import { totalMet } from './starship'
import { profiling } from './frameBudget'
import { edgeSpeed, lookState, relativeView } from './look'

export type Menu =
  | 'pause'
  | 'help'
  | 'history'
  | 'settings'
  | 'mission'
  | 'check'
  | 'systems'
  | 'abort'
  | 'report'
export type Command =
  | 'overhead'
  | 'observe'
  | 'lights'
  | 'head'
  | 'seat'
  | 'start'
  | 'return'
  | 'action'
  | 'auto'
  | 'speed'
  | 'pause'
  | 'focus'
  | 'camera'
  | 'map'
  | 'previous'
  | 'next'
  | 'home'
  | 'retry'
  | 'replay'
  | 'audio'
  | 'resetLook'
  | 'endReplay'
export type Key = 'up' | 'down' | 'left' | 'right'
export type Preferences = { shake: boolean; tips: boolean; quality: boolean; sensitivity: number }
type Report = Pick<
  Flight,
  | 'crew'
  | 'expert'
  | 'maxG'
  | 'accuracy'
  | 'id'
  | 'time'
  | 'phase'
  | 'reason'
  | 'altitude'
  | 'speed'
  | 'stage'
  | 'events'
> & {
  booster: Flight['booster']['status']
  date: number
  standalone?: boolean
  touchdownSpeed?: number
  released?: number
}

function load<T>(key: string, fallback: T): T {
  try {
    const s = localStorage.getItem('orbita-v1-' + key)
    return s ? JSON.parse(s) : fallback
  } catch {
    return fallback
  }
}
function save<T>(key: string, value: T) {
  if (profiling) return
  try {
    localStorage.setItem('orbita-v1-' + key, JSON.stringify(value))
  } catch {
    /* Private browsing. */
  }
}

export const speeds = [1, 2, 4, 8]
const keys: Record<string, Key> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
}
const commands: Record<string, Command> = {
  Space: 'action',
  KeyP: 'auto',
  KeyC: 'camera',
  KeyM: 'map',
  KeyT: 'speed',
  KeyB: 'focus',
  Escape: 'pause',
  KeyO: 'overhead',
  KeyN: 'lights',
  KeyF: 'head',
  KeyK: 'seat',
  KeyR: 'resetLook',
  KeyV: 'audio',
}
export class Session {
  id: VehicleId = 'falcon'
  flight: Flight | null = null
  view: View = 'pilot'
  previousView: View = 'pilot'
  menu: Menu | null = null
  sound = tv && load('sound', true)
  lights = true
  radio = load('radio', true)
  toggleRadio() {
    this.radio = !this.radio
    save('radio', this.radio)
    this.changed()
  }
  padSteer = 0
  padThrust = 0
  automatic = false
  expert = true
  crewSelected = true
  seated = false
  mouseLook = true
  captured = false
  edgeLook = false
  private pan = { x: 0, y: 0 }
  setEdgeLook(active: boolean) {
    if (this.edgeLook === active) return
    this.edgeLook = active
    this.reset()
    if (active) {
      this.mouseLook = true
      this.toast('Обзор у краёв окна · L или Esc для выхода')
    } else this.changed()
  }
  pointAt(x = 0.5, y = 0.5) {
    this.pan.x = edgeSpeed(x)
    this.pan.y = edgeSpeed(y)
  }
  overhead = false
  get inModule() {
    return this.view === 'pilot' && this.crew && this.seated && this.flight?.focus !== 'booster'
  }
  checks = [false, false, false, false]
  get crew() {
    return this.flight ? this.flight.crew : this.id === 'falcon' && this.crewSelected
  }
  get mission() {
    return this.crew ? demo : catalog[this.id]
  }
  get target() {
    return this.flight?.targetAltitude ?? (this.crew ? 200 : createFlight(this.id).targetAltitude)
  }
  playback = false
  observing = false
  orbitTime = 0
  get missionTime() {
    if (this.flight?.starship) return this.flight.starship.met
    return (this.flight?.time ?? -10) + (this.observing ? this.orbitTime : 0)
  }
  get orbitAngle() {
    const s = this.flight
    if (s?.starship) {
      if (s.focus === 'booster' && this.view !== 'map') return 0
      const u = Math.max(0, (s.starship.met - 489) / (totalMet - 489))
      return u * (14 * Math.PI * 2 - 1.25)
    }
    if (s?.dragon) return ((s.dragon.burnAt ?? s.time) - s.dragon.releasedAt) * ((Math.PI * 2) / 540)
    return this.observing ? this.orbitTime * ((Math.PI * 2) / 540) : 0
  }
  get resultDuration() {
    return this.flight?.phase === 'splashdown' || this.flight?.starship ? 7 : 3.8
  }
  get afterEnd() {
    if (!this.flight?.done) return 0
    if (this.observing) return this.resultDuration + this.orbitTime
    return Math.max(0, this.resultDuration - this.resultTimer)
  }
  held = new Set<Key>()
  audio = new GameAudio()
  prefs = {
    ...{
      shake: typeof matchMedia === 'undefined' || !matchMedia('(prefers-reduced-motion: reduce)').matches,
      tips: true,
      quality: true,
      sensitivity: 100,
    },
    ...load('prefs', {} as Partial<Preferences>),
  }
  history = load<Report[]>('history', [])
  speed = 1
  look = { x: 0, y: 0, zoom: 1 }
  clock = 0
  revision = 0
  lastUi = 0
  frames: Flight[] = []
  replayTime = 0
  resultTimer = 0
  lastEvent = ''
  notice = ''
  noticeEnd = 0
  listeners = new Set<() => void>()
  constructor() {
    if (!Array.isArray(this.history)) this.history = []
    const { sensitivity } = this.prefs
    if (!Number.isFinite(sensitivity) || sensitivity < 50 || sensitivity > 180) this.prefs.sensitivity = 100
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  snapshot = () => this.revision
  changed() {
    this.revision++
    this.lastUi = performance.now()
    this.listeners.forEach((fn) => fn())
  }
  settings<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    this.prefs[key] = value
    save('prefs', this.prefs)
    this.changed()
  }
  toast(message: string) {
    this.notice = message
    this.noticeEnd = this.clock + 2.8
    this.changed()
  }
  setMenu(menu: Menu | null) {
    this.audio.click()
    this.held.clear()
    this.menu = menu
    this.pointAt()
    this.changed()
  }
  select(id: VehicleId) {
    if (this.flight) return
    this.id = id
    if (!this.crew) this.seated = false
    this.checks.fill(false)
    this.reset()
    this.changed()
  }
  mouse(x: number, y: number) {
    if (this.menu || this.view !== 'pilot' || !this.mouseLook) return
    if (this.overhead && !this.captured) return
    if (Math.abs(this.look.x - x) + Math.abs(this.look.y - y) < 0.001) return
    this.lookAt(x, y)
  }
  reset() {
    this.pointAt()
    this.overhead = false
    this.look = { x: 0, y: 0, zoom: 1 }
    this.notice = ''
  }
  lookAt(x: number, y: number, zoom = this.look.zoom) {
    const previous = lookState(this.look)
    const leaning = this.look.zoom > 1.035
    const movedFromOverhead = this.overhead && (Math.abs(x) > 0.01 || Math.abs(y - 1.14) > 0.01)
    if (movedFromOverhead) this.overhead = false
    this.look = { x, y, zoom }
    // The renderer reads the current head pose every frame. Only refresh React
    // when the visible controls change, even on a high-polling-rate mouse.
    if (movedFromOverhead || lookState(this.look) !== previous || leaning !== zoom > 1.035) this.changed()
  }
  camera(view: View) {
    if (view !== 'map') this.previousView = view
    this.view = view
    if (view !== 'pilot') this.edgeLook = false
    this.reset()
    this.changed()
  }
  setSpeed(speed: number) {
    this.speed = speed
    this.changed()
  }
  start(standalone = false) {
    if (this.flight || (standalone && !this.crew)) return
    if (!standalone && this.expert && !this.checks.every(Boolean) && !this.automatic) {
      this.camera('pilot')
      this.setMenu('check')
      return
    }
    this.observing = false
    this.orbitTime = 0
    this.flight = standalone
      ? createReturnFlight(this.automatic, this.expert)
      : createFlight(this.id, this.automatic, { crew: this.crew, expert: this.expert })
    this.menu = null
    this.lastEvent = ''
    this.held.clear()
    this.speed = 1
    this.playback = false
    this.frames = [structuredClone(this.flight)]
    this.resultTimer = 0
    this.camera(standalone || this.flight.starship ? 'chase' : 'pilot')
  }
  finish(s: Flight) {
    const report: Report = {
      id: s.id,
      crew: s.crew,
      expert: s.expert,
      maxG: s.maxG,
      accuracy: s.accuracy,
      time: s.starship?.met ?? s.time,
      phase: s.phase,
      reason: s.reason,
      altitude: s.altitude,
      speed: s.speed,
      stage: s.stage,
      events: s.events,
      booster: s.booster.status,
      standalone: s.dragon?.standalone,
      touchdownSpeed: s.starship?.contactSpeed ?? s.dragon?.touchdownSpeed,
      released: s.starship?.released,
      date: Date.now(),
    }
    this.history = [report, ...this.history].slice(0, 30)
    save('history', this.history)
    this.resultTimer = this.resultDuration
    this.speed = 1
    this.held.clear()
    if (s.phase === 'deployed' || ((s.phase === 'splashdown' || s.starship) && this.view === 'map'))
      this.camera('chase')
    else this.changed()
  }
  get startTime() {
    return this.frames[0]?.time ?? -10
  }
  get duration() {
    return this.frames.at(-1)?.time ?? 0
  }
  seek(time: number) {
    if (!this.playback) return
    this.replayTime = Math.max(this.startTime, Math.min(time, this.duration))
    let l = 0,
      r = this.frames.length - 1
    while (l < r) {
      const m = Math.ceil((l + r) * 0.5)
      if (this.frames[m].time <= this.replayTime) l = m
      else r = m - 1
    }
    const a = this.frames[l],
      b = this.frames[l + 1]
    this.flight = {
      ...a,
      booster: { ...a.booster },
      dragon: a.dragon && { ...a.dragon },
      starship: a.starship && { ...a.starship },
    }
    if (!b) return
    const t = (this.replayTime - a.time) / (b.time - a.time)
    if (this.flight.starship && b.starship) {
      const q = this.flight.starship
      for (const k of [
        'met',
        'elapsed',
        'releaseAge',
        'hatch',
        'heat',
        'bank',
        'targetBank',
        'clearance',
        'approach',
        'drift',
        'offset',
        'grip',
        'boosterGrip',
      ] as const)
        q[k] += t * (b.starship[k] - q[k])
    }
    for (const k of [
      'time',
      'angle',
      'targetAngle',
      'altitude',
      'speed',
      'progress',
      'throttle',
      'fuel',
      'loadG',
    ] as const) {
      this.flight[k] += t * (b[k] - a[k])
    }
    if (this.flight.dragon && b.dragon) {
      for (const k of ['heat', 'progress'] as const)
        this.flight.dragon[k] += t * (b.dragon[k] - this.flight.dragon[k])
    }
    for (const k of ['altitude', 'speed', 'offset', 'throttle', 'fuel', 'progress'] as const) {
      this.flight.booster[k] += t * (b.booster[k] - a.booster[k])
    }
  }
  command(c: Command) {
    const s = this.flight
    if (c !== 'audio') this.audio.click()
    switch (c) {
      case 'overhead':
        if (this.view === 'pilot') {
          const above = this.overhead || ((this.captured || this.edgeLook) && this.look.y > 1.0)
          this.reset()
          if (!above) {
            this.overhead = !this.captured && !this.edgeLook
            this.lookAt(0, 1.14, 1)
          }
        }
        break
      case 'head':
        if (this.view === 'pilot') {
          this.edgeLook = false
          this.mouseLook = !this.mouseLook
          this.reset()
          this.toast(this.mouseLook ? 'Свободный обзор' : 'Взгляд зафиксирован на пульте')
        }
        break
      case 'seat':
        if (this.crew && s?.focus !== 'booster') {
          this.seated = !this.inModule
          this.camera('pilot')
        }
        break
      case 'retry':
        this.command('home')
        this.start(s?.dragon?.standalone)
        break
      case 'return':
        this.start(true)
        break
      case 'start':
        this.start()
        break
      case 'home':
        this.observing = false
        this.orbitTime = 0
        this.flight = null
        this.menu = null
        this.frames = []
        this.held.clear()
        this.playback = false
        this.speed = 1
        this.checks.fill(false)
        this.camera('pilot')
        break
      case 'next':
      case 'previous':
        this.select(ids[(ids.indexOf(this.id) + (c === 'next' ? 1 : ids.length - 1)) % ids.length])
        break
      case 'observe':
        if (s?.done && succeeded(s.phase) && !this.playback) {
          this.observing = true
          this.menu = null
          this.resultTimer = 0
          this.speed = 1
          this.camera(s.phase === 'splashdown' || s.starship ? 'chase' : 'pilot')
        }
        break
      case 'replay':
        if (!this.frames.length) break
        this.observing = false
        this.menu = null
        this.resultTimer = this.resultDuration
        this.playback = true
        this.speed = 4
        this.seek(this.startTime)
        this.camera('chase')
        break
      case 'endReplay':
        this.menu = 'report'
        this.playback = false
        this.flight = this.frames.at(-1) ?? null
        this.speed = 1
        break
      case 'action':
        if (this.playback) this.setSpeed(this.speed === 0 ? 1 : 0)
        else if (!s) this.start()
        else if (s.done) {
          this.observing = false
          this.speed = 1
          this.setMenu('report')
        } else if (!s.auto && guidance(s).action) {
          act(s)
          if (s.done) {
            this.finish(s)
            this.frames.push(structuredClone(s))
          }
        }
        break
      case 'auto':
        if (this.playback || s?.done) return
        if (s) {
          toggleAuto(s)
          if (!s.auto) this.speed = 1
        } else this.automatic = !this.automatic
        break
      case 'speed':
        if (s) this.speed = speeds[(speeds.indexOf(this.speed) + 1) % speeds.length]
        break
      case 'focus':
        if (s && !s.done && !this.playback && s.booster.status === 'returning') {
          switchFocus(s)
          this.reset()
          this.speed = 1
        }
        break
      case 'camera':
        this.camera(views[(views.indexOf(this.view) + 1) % views.length])
        break
      case 'map':
        this.camera(this.view === 'map' ? this.previousView : 'map')
        break
      case 'resetLook':
        this.reset()
        break
      case 'pause':
        this.setMenu(this.menu ? null : 'pause')
        break
      case 'lights':
        this.lights = !this.lights
        break
      case 'audio':
        this.sound = !this.sound
        if (tv) save('sound', this.sound)
        if (this.sound) this.audio.enable()
        else this.audio.disable()
        break
    }
    this.changed()
  }
  hold(k: Key, down: boolean) {
    if (down && !this.menu && !this.playback) this.held.add(k)
    else this.held.delete(k)
    this.changed()
  }
  keyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || this.menu) return
    if (e.target instanceof HTMLElement && e.target.closest('[role="dialog"]')) return
    if (e.code === 'Escape' && (!this.flight || this.captured)) return
    if (e.target instanceof HTMLInputElement && e.target.type === 'range' && e.code.startsWith('Arrow'))
      return

    if (keys[e.code] || commands[e.code] || e.code === 'KeyH') e.preventDefault()
    if (e.repeat) return
    if (keys[e.code]) {
      if (!this.flight && (keys[e.code] === 'left' || keys[e.code] === 'right'))
        this.command(keys[e.code] === 'left' ? 'previous' : 'next')
      else this.hold(keys[e.code], true)
    } else if (e.code === 'KeyH') this.setMenu('help')
    else if (commands[e.code]) this.command(commands[e.code])
  }
  keyUp = (e: KeyboardEvent) => {
    if (keys[e.code]) this.hold(keys[e.code], false)
  }
  blur = () => {
    this.pointAt()
    this.held.clear()
    if (this.flight && !this.menu && (!this.flight.done || this.observing)) this.setMenu('pause')
  }
  tick(delta: number) {
    if (this.menu) {
      this.audio.update(this.flight, true)
      return
    }
    this.clock += delta
    if (this.edgeLook && (this.pan.x || this.pan.y)) {
      const gaze = relativeView(
        this.look,
        this.pan.x * delta * 900,
        this.pan.y * delta * 620,
        this.prefs.sensitivity,
      )
      this.mouse(gaze.x, gaze.y)
    }
    const s = this.flight
    if (this.notice && this.clock > this.noticeEnd) this.notice = ''
    if (s && this.playback) {
      if (this.speed && this.replayTime < this.duration) this.seek(this.replayTime + delta * this.speed)
      if (this.replayTime >= this.duration && this.speed) {
        this.resultTimer -= delta
        if (this.resultTimer <= 0) this.command('endReplay')
      } else if (this.replayTime < this.duration)
        this.resultTimer =
          this.frames.at(-1)?.phase === 'splashdown' || this.frames.at(-1)?.starship ? 7 : 3.8
    } else if (s && !s.done) {
      const prevStatus = s.booster.status
      const steering = Number(this.held.has('right')) - Number(this.held.has('left')) || this.padSteer
      const thrust = Number(this.held.has('up')) - Number(this.held.has('down')) || this.padThrust
      const digit = s.phase === 'countdown' ? Math.ceil(-s.time) : 0
      advance(s, delta * this.speed, { pitch: steering, thrust })
      if (digit && digit !== Math.ceil(-s.time)) this.changed()
      if (prevStatus !== s.booster.status && s.booster.status === 'returning') {
        this.toast('Первая ступень возвращается')
        if (!s.auto) this.speed = 1
      }
      const guide = guidance(s)
      if (!s.auto && this.speed > 1 && (guide.warning || (guide.action && guide.action !== this.lastEvent)))
        this.speed = 1
      this.lastEvent = guide.action ?? ''
      if (s.done) {
        this.finish(s)
        this.frames.push(structuredClone(s))
      } else {
        const previous = this.frames.at(-1)!
        const gap = s.phase === 'coast' && s.time - s.dragon!.releasedAt > 5 ? 2 : 0.1
        if (previous.phase !== s.phase || s.time - previous.time >= gap) this.frames.push(structuredClone(s))
      }
    } else if (s?.done && this.observing) {
      // The completed flight and its recording stay immutable during free view.
      this.orbitTime += delta * this.speed
    } else if (s?.done) {
      this.resultTimer -= delta
      if (this.resultTimer <= 0) this.setMenu('report')
    }
    this.audio.update(this.flight, this.playback && this.speed === 0)
    if ((s || this.notice || this.clock - this.noticeEnd < 0.3) && performance.now() - this.lastUi > 55)
      this.changed()
  }
}
