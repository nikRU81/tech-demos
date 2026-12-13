import type { Flight } from './flight'

function bus(parent: AudioNode, level = 1) {
  const node = parent.context.createGain()
  node.gain.value = level
  node.connect(parent)
  return node
}

function mix(ctx: AudioContext) {
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 6
  limiter.ratio.value = 8
  limiter.connect(ctx.destination)
  const master = bus(limiter, 0)
  const bed = bus(master)
  const cabin = bus(bed)
  const music = bus(cabin, 0)
  const motor = bus(cabin, 0)
  const wind = bus(cabin, 0)

  const noise = ctx.createBufferSource()
  noise.buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
  const samples = noise.buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  noise.loop = true
  noise.start()

  function air(out: GainNode, hz: number) {
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = hz
    noise.connect(filter).connect(out)
    return filter.frequency
  }
  air(bus(cabin, 0.041), 1250)
  air(bus(motor, 1.4), 108)
  const cutoff = air(motor, 350)
  air(bus(wind, 1.15), 135)
  const windCutoff = air(wind, 360)
  for (const frequency of [52, 54.3, 104.8]) {
    const osc = ctx.createOscillator()
    osc.frequency.value = frequency
    osc.connect(bus(motor, 0.049))
    osc.start()
  }
  return { ctx, master, bed, cabin, music, motor, cutoff, wind, windCutoff, noise: noise.buffer }
}

type Mixer = ReturnType<typeof mix>

function envelope(
  out: GainNode,
  start: number,
  volume: number,
  duration: number,
  attack: number,
  pan: number,
) {
  const ctx = out.context
  const output = bus(out, 0)
  output.gain.setValueAtTime(0, start)
  output.gain.linearRampToValueAtTime(volume, start + attack)
  output.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  if (pan && ctx.createStereoPanner) {
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    stereo.connect(output)
    return stereo
  }
  return output
}

function tone(
  out: GainNode,
  hz: number,
  volume: number,
  duration: number,
  delay = 0,
  endHz = hz,
  attack = 0.008,
  pan = 0,
) {
  const ctx = out.context
  const start = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  osc.type = hz < 400 ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime(hz, start)
  osc.frequency.exponentialRampToValueAtTime(endHz, start + duration)
  osc.connect(envelope(out, start, volume, duration, attack, pan))
  osc.start(start)
  osc.stop(start + duration)
}

function gust(
  { ctx, cabin, noise }: Mixer,
  hz: number,
  volume: number,
  duration: number,
  delay: number,
  endHz: number,
  attack: number,
  pan: number,
) {
  const start = ctx.currentTime + delay
  const source = ctx.createBufferSource()
  source.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.frequency.setValueAtTime(hz, start)
  filter.frequency.exponentialRampToValueAtTime(endHz, start + duration)
  source.connect(filter).connect(envelope(cabin, start, volume, duration, attack, pan))
  // Offset each voice so overlapping canopies don't amplify the same samples.
  source.start(start, (pan + 1) * 0.8)
  source.stop(start + duration)
}

function airflow(s: Flight | null, now: number): [level: number, cutoff: number] {
  const pulse = 1 + 0.1 * Math.sin(4.3 * now) + 0.06 * Math.sin(10.7 * now)
  if (s?.starship) {
    const vehicle = s.focus === 'booster' ? s.booster : s
    const air = Math.exp(-vehicle.altitude / 17) * Math.min(1, vehicle.speed / 180)
    const heat = s.starship.heat
    return [pulse * (0.28 * air + 0.44 * heat), 380 + 970 * air + 1510 * heat]
  }
  if (s?.dragon) {
    if (s.phase === 'deorbit') return [0.44 * s.loadG * pulse, 2380]
    if (s.phase === 'entry') {
      const density = Math.max(0, Math.min(1, (100 - s.altitude) / 58))
      const rush = density * Math.sqrt(Math.min(1, s.speed / 1600))
      return [pulse * (0.23 * rush + 0.26 * s.dragon.heat), 345 + 820 * s.dragon.heat]
    }
    if (s.phase === 'drogue' || s.phase === 'main') {
      const speed = Math.min(1, s.speed / 156)
      return [pulse * (0.064 + 0.21 * speed), 625 + 280 * speed]
    }
    if (s.phase === 'splashdown') {
      const swell = 0.5 + 0.35 * Math.sin(2.1 * now) + 0.15 * Math.sin(3.7 * now)
      return [0.065 + 0.062 * swell, 520 + 920 * swell]
    }
  }
  return [0, 360]
}

function dragonCue(m: Mixer, phase: Flight['phase']) {
  if (phase === 'coast') {
    tone(m.cabin, 170, 0.14, 0.55, 0, 45)
    gust(m, 1550, 0.28, 0.32, 0.02, 110, 0.008, -0.3)
  } else if (phase === 'deorbit') {
    tone(m.cabin, 235, 0.2, 0.53, 0, 41)
    gust(m, 2350, 0.54, 0.25, 0, 280, 0.003, -0.53)
    gust(m, 1250, 0.51, 0.7, 0.075, 105, 0.013, 0.45)
  } else if (phase === 'drogue' || phase === 'main') {
    const main = phase === 'main'
    const sides = main ? [-0.62, 0.43, -0.24, 0.68] : [-0.45, 0.45]
    sides.forEach((side, i) => {
      const delay = 0.13 * i
      gust(m, main ? 920 : 1680, 0.52, main ? 1.1 : 0.7, delay, 115, 0.058, side)
      tone(m.cabin, main ? 114 : 158, 0.12, 0.45, delay + 0.066, 42, 0.006, side)
    })
  } else if (phase === 'splashdown') {
    tone(m.cabin, 127, 0.31, 0.92, 0, 32, 0.015)
    gust(m, 540, 1.24, 1.3, 0, 86, 0.032, 0)
    gust(m, 3200, 0.47, 2.45, 0.045, 560, 0.12, -0.68)
    gust(m, 2780, 0.41, 2.8, 0.1, 425, 0.18, 0.69)
    gust(m, 1810, 0.21, 2.2, 0.54, 740, 0.32, -0.13)
  }
}

const chords = [
  [110, 164.81, 261.63, 329.63, 493.88],
  [87.31, 130.81, 220, 329.63, 392],
  [130.81, 196, 246.94, 329.63, 440],
  [98, 146.83, 220, 293.66, 392],
]

function playBar(out: GainNode) {
  const beat = 0.38
  const offset = (out.context.currentTime / (beat * 8)) % chords.length
  const chord = chords[Math.floor(offset)]
  chord.forEach((hz, i) => {
    const side = i % 2 ? 0.65 : -0.65
    tone(out, hz, 0.055, 5, 0, hz * 1.002, 0.85, side)
    tone(out, hz * 0.997, 0.034, 4.7, 0.03, hz, 0.6, -side)
  })
  const steps = [0, 3, 5, 7]
  steps.forEach((step, i) => {
    const hz = chord[[2, 4, 3, 1][i]] * 2
    tone(out, hz, 0.032, 1.2, step * beat, hz, 0.025, 0.35)
    tone(out, hz, 0.012, 1.2, (step + 1.5) * beat, hz, 0.03, -0.5)
  })
  return out.context.currentTime + beat * 8
}

function snapshot(s: Flight) {
  return {
    tick: Math.floor(s.time),
    stage: s.stage,
    fairing: s.fairing,
    phase: s.phase,
    booster: s.booster.status,
    released: s.starship?.released ?? 0,
  }
}

export class GameAudio {
  private mixer?: Mixer
  private previous?: ReturnType<typeof snapshot>
  private enabled = false
  private paused = false
  private nextBar = 0
  private lastThrust = -1
  private lastWind = 0
  private inMenu?: boolean
  private suspendTimer?: number

  enable() {
    if (this.enabled || typeof window === 'undefined') return
    const Audio =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) return
    try {
      this.mixer ??= mix(new Audio())
      const { ctx, master } = this.mixer
      window.clearTimeout(this.suspendTimer)
      void ctx.resume().catch(() => {})
      master.gain.setTargetAtTime(0.67, ctx.currentTime, 0.032)
      this.enabled = true
    } catch {
      // Some embedded browsers expose Web Audio but deny context creation.
    }
  }

  disable() {
    if (!this.enabled || !this.mixer) return
    this.enabled = false
    this.previous = undefined
    this.inMenu = undefined
    const { ctx, master } = this.mixer
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.025)
    this.suspendTimer = window.setTimeout(() => {
      void ctx.suspend().catch(() => {})
    }, 200)
  }

  click() {
    if (!this.enabled || !this.mixer) return
    const { ctx, master } = this.mixer
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    tone(master, 960, 0.07, 0.065, 0, 580, 0.002)
  }

  update(s: Flight | null, paused: boolean) {
    if (!this.enabled || !this.mixer) return
    const { ctx, cabin, music, motor, cutoff } = this.mixer
    const now = ctx.currentTime
    if (paused !== this.paused) {
      cabin.gain.setTargetAtTime(paused ? 0 : 1, now, 0.04)
      this.paused = paused
    }
    if (paused || ctx.state !== 'running') return
    if (this.inMenu !== !s) {
      this.inMenu = !s
      music.gain.setTargetAtTime(s ? 0 : 1, now, 0.26)
    }
    if (!s && now >= this.nextBar) this.nextBar = playBar(music)

    let thrust = 0
    if (s?.focus === 'booster') thrust = s.booster.status === 'returning' ? s.booster.throttle : 0
    else if (s?.phase === 'ascent' || s?.starship) thrust = s.throttle
    else if (s?.phase === 'countdown') thrust = Math.max(0, 1 + s.time / 3) * 0.55
    if (Math.abs(thrust - this.lastThrust) > 0.002 || (thrust === 0 && this.lastThrust !== 0)) {
      this.lastThrust = thrust
      motor.gain.setTargetAtTime(thrust * 0.65, now, 0.14)
      cutoff.setTargetAtTime(160 + thrust * 690, now, 0.13)
    }

    if (s?.dragon || s?.starship || this.lastWind) {
      const [level, hz] = airflow(s, now)
      if (level !== this.lastWind) {
        this.mixer.wind.gain.setTargetAtTime(level, now, 0.095)
        this.mixer.windCutoff.setTargetAtTime(hz, now, 0.12)
        this.lastWind = level
      }
    }

    const prev = this.previous
    this.previous = s ? snapshot(s) : undefined
    if (!this.previous) return
    const { tick, stage, fairing, phase, booster } = this.previous
    if (tick < 0 && prev?.tick !== tick) tone(cabin, tick >= -3 ? 880 : 660, 0.1, 0.27)
    if (!prev || prev.tick > tick) return
    if (prev.tick < 0 && tick >= 0) {
      tone(cabin, 1320, 0.1, 0.64)
      tone(cabin, 125, 0.23, 1.3, 0, 32)
    }
    if (stage !== prev.stage || (prev.fairing && !fairing)) {
      tone(cabin, 255, 0.22, 0.36, 0, 35)
      tone(cabin, 158, 0.14, 0.49, 0.11, 45)
    }
    if (prev.booster !== booster && booster === 'landed') tone(cabin, 392, 0.1, 0.5, 0, 784)
    if (s?.starship && tick - prev.tick <= 2) {
      if (this.previous.released > prev.released) {
        gust(this.mixer, 1780, 0.13, 0.29, 0, 430, 0.015, 0.35)
        tone(cabin, 970, 0.044, 0.145, 0.08, 1320)
      }
      if (
        (prev.booster !== booster && booster === 'landed') ||
        (prev.phase !== phase && s.starship.shipCaught)
      ) {
        for (const side of [-1, 1]) {
          gust(this.mixer, 950, 0.38, 0.62, 0.07 + side * 0.05, 90, 0.014, side * 0.65)
          tone(cabin, 190, 0.22, 0.6, 0.08 + side * 0.06, 43)
        }
      }
    }
    if (prev.phase === phase) return
    // At 8× a frame can span two whole-second ticks. Larger jumps are replay seeks.
    if (s?.dragon && tick - prev.tick <= 2) dragonCue(this.mixer, phase)
    if (phase === 'failed') tone(cabin, 294, 0.13, 1.6, 0, 110)
    if (phase === 'orbit' || phase === 'deployed' || phase === 'caught') {
      const notes = phase === 'orbit' ? [440, 660] : [392, 493.88, 587.33, 783.99]
      notes.forEach((hz, i) => tone(cabin, hz, 0.12, 1.4, i * 0.16))
    }
  }

  dispose() {
    if (!this.mixer) return
    window.clearTimeout(this.suspendTimer)
    void this.mixer.ctx.close().catch(() => {})
    this.mixer = this.previous = undefined
    this.enabled = this.paused = false
    this.nextBar = 0
    this.lastThrust = -1
    this.lastWind = 0
    this.inMenu = undefined
  }
}
