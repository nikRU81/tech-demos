export class CorridorAudio {
  private ctx: AudioContext | null = null
  private hum: OscillatorNode | null = null
  private humGain: GainNode | null = null
  private enabled = false
  private stepAt = 0

  setEnabled(on: boolean): void {
    this.enabled = on
    if (on) {
      this.ensure()
      if (this.humGain && this.ctx) {
        this.humGain.gain.setTargetAtTime(0.035, this.ctx.currentTime, 0.08)
      }
    } else if (this.humGain && this.ctx) {
      this.humGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05)
    }
  }

  footstep(now: number, moving: boolean): void {
    if (!this.enabled || !moving) {
      return
    }
    this.ensure()
    if (!this.ctx) {
      return
    }
    if (now - this.stepAt < 0.38) {
      return
    }
    this.stepAt = now
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.08, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) * 0.45
    }
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420
    const gain = this.ctx.createGain()
    gain.gain.value = 0.08
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.ctx.destination)
    src.start()
  }

  dispose(): void {
    this.hum?.stop()
    this.hum?.disconnect()
    this.humGain?.disconnect()
    void this.ctx?.close()
    this.ctx = null
    this.hum = null
    this.humGain = null
  }

  private ensure(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume()
      }
      return
    }
    const ctx = new AudioContext()
    const hum = ctx.createOscillator()
    hum.type = 'sine'
    hum.frequency.value = 60
    const harmonic = ctx.createOscillator()
    harmonic.type = 'sine'
    harmonic.frequency.value = 120
    const humGain = ctx.createGain()
    humGain.gain.value = this.enabled ? 0.035 : 0
    const harmonicGain = ctx.createGain()
    harmonicGain.gain.value = 0.012
    hum.connect(humGain)
    harmonic.connect(harmonicGain)
    harmonicGain.connect(humGain)
    humGain.connect(ctx.destination)
    hum.start()
    harmonic.start()
    this.ctx = ctx
    this.hum = hum
    this.humGain = humGain
  }
}
